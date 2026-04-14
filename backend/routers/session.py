from __future__ import annotations

import logging
from typing import Any

from fastapi import APIRouter, File, Form, HTTPException, UploadFile, status

from models.enums import Language
from models.session import SessionCreate

router = APIRouter(prefix="/api/session", tags=["session"])
logger = logging.getLogger(__name__)

# The exam engine is injected at startup via app.state
# We access it through a helper that reads from the router's app reference.
_engine = None


def set_engine(engine: Any) -> None:
    global _engine
    _engine = engine


def _get_engine() -> Any:
    if _engine is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={"success": False, "error": "Exam engine not initialized"},
        )
    return _engine


@router.post("/start", status_code=status.HTTP_201_CREATED)
async def start_session(body: SessionCreate) -> dict[str, Any]:
    """Create a new exam session and generate the first question."""
    engine = _get_engine()

    # Validate language
    try:
        Language(body.language)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={"success": False, "error": "Invalid language code. Must be one of: ro, pl, it"},
        )

    target_level = body.target_level.value if body.target_level else None

    try:
        result = await engine.start_session(
            language=body.language.value,
            target_level=target_level,
            auto_detect=body.auto_detect,
        )
        return {"success": True, "data": result}
    except Exception as exc:
        logger.error("Failed to start session: %s", exc, exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail={"success": False, "error": "Failed to start exam session"},
        )


@router.post("/{session_id}/answer")
async def submit_answer(
    session_id: str,
    audio: UploadFile = File(...),
    round: int = Form(...),
    duration_ms: int | None = Form(None),
) -> dict[str, Any]:
    """Submit an audio answer for the current round."""
    engine = _get_engine()

    # Validate round number
    if round < 1 or round > 5:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={"success": False, "error": "Round must be between 1 and 5"},
        )

    # Validate audio file
    if audio.content_type and audio.content_type not in (
        "audio/webm", "audio/wav", "audio/mp4", "audio/mpeg",
        "audio/ogg", "audio/x-m4a", "video/webm",
    ):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={"success": False, "error": f"Unsupported audio format: {audio.content_type}"},
        )

    audio_bytes = await audio.read()
    if len(audio_bytes) == 0:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={"success": False, "error": "Audio file is empty"},
        )

    try:
        result = await engine.process_answer(
            session_id=session_id,
            audio_bytes=audio_bytes,
            round_num=round,
            duration_ms=duration_ms,
            audio_filename=audio.filename or "audio.webm",
        )
        return {"success": True, "data": result}
    except ValueError as exc:
        error_msg = str(exc)
        if "not found" in error_msg.lower():
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"success": False, "error": "Session not found or expired"},
            )
        if "already submitted" in error_msg.lower():
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail={"success": False, "error": error_msg},
            )
        if "already completed" in error_msg.lower():
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail={"success": False, "error": "Exam already completed"},
            )
        logger.error("Answer processing error: %s", exc, exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail={"success": False, "error": "Failed to process answer"},
        )
    except Exception as exc:
        logger.error("Unexpected error processing answer: %s", exc, exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail={"success": False, "error": "Internal server error"},
        )


@router.get("/{session_id}/status")
async def get_status(session_id: str) -> dict[str, Any]:
    """Get current exam state."""
    engine = _get_engine()

    try:
        result = await engine.get_status(session_id)
        return {"success": True, "data": result}
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"success": False, "error": "Session not found"},
        )


@router.get("/{session_id}/results")
async def get_results(session_id: str) -> dict[str, Any]:
    """Get final CEFR results (only after all rounds)."""
    engine = _get_engine()

    try:
        result = await engine.get_results(session_id)
        return {"success": True, "data": result}
    except ValueError as exc:
        error_msg = str(exc)
        if "not found" in error_msg.lower():
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"success": False, "error": "Session not found"},
            )
        if "not yet completed" in error_msg.lower():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"success": False, "error": error_msg},
            )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail={"success": False, "error": "Failed to compute results"},
        )
