from __future__ import annotations

import asyncio
import os
import sys
from typing import AsyncGenerator, Generator
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient

# Ensure backend is on the path
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

# Set test env vars before importing app
os.environ.setdefault("ANTHROPIC_API_KEY", "test-anthropic-key")
os.environ.setdefault("OPENAI_API_KEY", "test-openai-key")
os.environ.setdefault("ELEVENLABS_API_KEY", "")
os.environ.setdefault("DATABASE_URL", "sqlite+aiosqlite:///./test_exam.db")


MOCK_QUESTION_RESPONSE = {
    "text": "Povesteste-mi despre o zi obisnuita din viata ta.",
    "text_en": "Tell me about a typical day in your life.",
    "topic": "daily_routine",
    "expected_structures": ["present tense conjugation", "daily vocabulary"],
    "follow_up_hint": "Can you tell me more about your morning routine?",
}

MOCK_EVALUATION_RESPONSE = {
    "scores": {
        "grammar_accuracy": 18,
        "vocabulary_range": 16,
        "fluency": 15,
        "pronunciation": 11,
        "coherence_cohesion": 7,
        "total": 67,
        "cefr_level": "B2",
    },
    "feedback": {
        "summary": "Buna utilizare a timpurilor verbale.",
        "summary_en": "Good use of verb tenses.",
        "strengths": ["Correct present tense conjugation", "Good topic vocabulary"],
        "improvements": ["Use more complex connectors", "Practice conditional tense"],
    },
    "detected_errors": [
        {
            "type": "grammar",
            "original": "eu merg la scoala",
            "correction": "eu merg la scoala",
            "explanation": "Minor accent mark missing",
        }
    ],
}

MOCK_ADJUSTMENT_RESPONSE = {
    "adjusted_level": "B2",
    "reason": "Candidate performing above B1",
    "confidence": 0.8,
}

MOCK_SUMMARY_RESPONSE = {
    "text": "The candidate demonstrates solid B2-level proficiency in Romanian.",
    "recommended_level": "B2",
    "next_steps": [
        "Focus on complex grammatical structures",
        "Expand academic vocabulary",
        "Practice extended monologues",
    ],
}

MOCK_TRANSCRIPTION = {
    "text": "Dimineata ma trezesc la ora sapte. Apoi iau micul dejun si plec la serviciu.",
    "language_detected": "ro",
    "confidence": 0.94,
    "duration": 8.5,
}


@pytest.fixture(scope="session")
def event_loop() -> Generator[asyncio.AbstractEventLoop, None, None]:
    loop = asyncio.new_event_loop()
    yield loop
    loop.close()


def _make_mock_claude() -> MagicMock:
    mock = MagicMock()
    mock.generate_question = AsyncMock(return_value=MOCK_QUESTION_RESPONSE)
    mock.evaluate_answer = AsyncMock(return_value=MOCK_EVALUATION_RESPONSE)
    mock.adjust_difficulty = AsyncMock(return_value=MOCK_ADJUSTMENT_RESPONSE)
    mock.generate_summary = AsyncMock(return_value=MOCK_SUMMARY_RESPONSE)
    return mock


def _make_mock_whisper() -> MagicMock:
    mock = MagicMock()
    mock.transcribe = AsyncMock(return_value=MOCK_TRANSCRIPTION)
    return mock


def _make_mock_tts() -> MagicMock:
    mock = MagicMock()
    mock.available = False
    mock.synthesize = AsyncMock(return_value=b"\xff\xfb\x90\x00" * 100)
    return mock


@pytest_asyncio.fixture
async def test_client() -> AsyncGenerator[AsyncClient, None]:
    """Create a test client with mocked external services."""
    # Import here to avoid circular issues
    from main import app
    from store.database import Database
    from store.session_store import SessionStore
    from services.exam_engine import ExamEngine
    from services.scoring_engine import ScoringEngine
    from routers.session import set_engine as set_session_engine
    from routers.tts import set_tts_service
    from routers.ws import set_engine as set_ws_engine

    # Setup test database
    db = Database("sqlite+aiosqlite:///./test_exam.db")
    await db.connect()

    # Setup mocked services
    mock_claude = _make_mock_claude()
    mock_whisper = _make_mock_whisper()
    mock_tts = _make_mock_tts()
    scoring = ScoringEngine()

    store = SessionStore(db)
    engine = ExamEngine(
        store=store,
        claude=mock_claude,
        whisper=mock_whisper,
        scoring=scoring,
    )

    set_session_engine(engine)
    set_ws_engine(engine)
    set_tts_service(mock_tts)

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        yield client

    await db.disconnect()

    # Cleanup test DB
    import os
    try:
        os.remove("./test_exam.db")
    except OSError:
        pass


@pytest.fixture
def mock_claude() -> MagicMock:
    return _make_mock_claude()


@pytest.fixture
def mock_whisper() -> MagicMock:
    return _make_mock_whisper()


@pytest.fixture
def scoring_engine() -> ScoringEngine:
    from services.scoring_engine import ScoringEngine
    return ScoringEngine()
