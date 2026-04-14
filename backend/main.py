from __future__ import annotations

import logging
import sys
from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from config import settings
from routers import session_router, tts_router, ws_router
from routers.session import set_engine as set_session_engine
from routers.tts import set_tts_service
from routers.ws import set_engine as set_ws_engine
from services.claude_service import ClaudeService
from services.exam_engine import ExamEngine
from services.scoring_engine import ScoringEngine
from services.tts_service import TTSService
from services.whisper_service import WhisperService
from store.database import Database
from store.session_store import SessionStore

# Structured logging
logging.basicConfig(
    level=logging.INFO,
    format='{"time":"%(asctime)s","level":"%(levelname)s","logger":"%(name)s","message":"%(message)s"}',
    stream=sys.stdout,
)
logger = logging.getLogger(__name__)

# Global references for health check
_db: Database | None = None
_claude: ClaudeService | None = None
_whisper: WhisperService | None = None
_tts: TTSService | None = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    global _db, _claude, _whisper, _tts

    logger.info("Starting CEFR Speaking Exam backend v%s", settings.app_version)

    # Initialize database
    _db = Database(settings.database_url)
    await _db.connect()

    # Initialize services
    _claude = ClaudeService(
        api_key=settings.anthropic_api_key,
        model=settings.claude_model,
    )
    _whisper = WhisperService(
        api_key=settings.openai_api_key,
        model=settings.whisper_model,
    )
    _tts = TTSService(
        api_key=settings.elevenlabs_api_key,
        model=settings.elevenlabs_model,
    )
    scoring = ScoringEngine()

    # Initialize store and engine
    store = SessionStore(_db)
    engine = ExamEngine(
        store=store,
        claude=_claude,
        whisper=_whisper,
        scoring=scoring,
    )

    # Inject into routers
    set_session_engine(engine)
    set_ws_engine(engine)
    set_tts_service(_tts)

    logger.info("All services initialized successfully")

    yield

    # Shutdown
    logger.info("Shutting down...")
    await _db.disconnect()
    logger.info("Shutdown complete")


app = FastAPI(
    title="CEFR Speaking Proficiency Exam",
    description="AI-powered speaking proficiency exam for Romanian, Polish, and Italian",
    version=settings.app_version,
    lifespan=lifespan,
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(session_router)
app.include_router(tts_router)
app.include_router(ws_router)


@app.get("/api/health")
async def health_check() -> dict[str, Any]:
    """Health check endpoint with service status."""
    services: dict[str, str] = {}

    # Database
    if _db is not None:
        try:
            await _db.conn.execute("SELECT 1")
            services["database"] = "ok"
        except Exception:
            services["database"] = "error"
    else:
        services["database"] = "not_initialized"

    # Claude - check API key present
    services["claude"] = "ok" if settings.anthropic_api_key else "not_configured"

    # Whisper - check API key present
    services["whisper"] = "ok" if settings.openai_api_key else "not_configured"

    # ElevenLabs
    services["elevenlabs"] = "ok" if settings.elevenlabs_api_key else "not_configured"

    # HeyGen
    services["heygen"] = "ok" if settings.heygen_api_key else "not_configured"

    all_ok = all(v == "ok" for v in services.values())
    # Core services are claude, whisper, database
    core_ok = all(
        services.get(k) == "ok" for k in ("claude", "whisper", "database")
    )

    return {
        "status": "healthy" if core_ok else "degraded",
        "version": settings.app_version,
        "services": services,
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
