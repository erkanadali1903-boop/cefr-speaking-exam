from __future__ import annotations

import os
import sys
from unittest.mock import AsyncMock, MagicMock

import pytest
import pytest_asyncio

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from services.exam_engine import ExamEngine, TOPIC_SEQUENCE
from services.scoring_engine import ScoringEngine
from store.database import Database
from store.session_store import SessionStore
from tests.conftest import (
    MOCK_ADJUSTMENT_RESPONSE,
    MOCK_EVALUATION_RESPONSE,
    MOCK_QUESTION_RESPONSE,
    MOCK_SUMMARY_RESPONSE,
    MOCK_TRANSCRIPTION,
)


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


@pytest_asyncio.fixture
async def exam_engine():
    db = Database("sqlite+aiosqlite:///./test_engine.db")
    await db.connect()
    store = SessionStore(db)
    claude = _make_mock_claude()
    whisper = _make_mock_whisper()
    scoring = ScoringEngine()
    engine = ExamEngine(store=store, claude=claude, whisper=whisper, scoring=scoring)
    yield engine
    await db.disconnect()
    try:
        os.remove("./test_engine.db")
    except OSError:
        pass


@pytest.mark.asyncio
async def test_start_session(exam_engine: ExamEngine) -> None:
    result = await exam_engine.start_session(
        language="ro", target_level="B1", auto_detect=False
    )
    assert result["session_id"].startswith("ses_")
    assert result["language"] == "ro"
    assert result["target_level"] == "B1"
    assert result["current_round"] == 1
    assert result["question"]["round"] == 1
    assert result["question"]["topic"] == "daily_routine"


@pytest.mark.asyncio
async def test_start_session_auto_detect(exam_engine: ExamEngine) -> None:
    result = await exam_engine.start_session(
        language="pl", target_level=None, auto_detect=True
    )
    assert result["target_level"] == "B1"  # default for auto-detect
    assert result["auto_detect"] is True


@pytest.mark.asyncio
async def test_process_answer(exam_engine: ExamEngine) -> None:
    session = await exam_engine.start_session(
        language="ro", target_level="B1", auto_detect=False
    )
    session_id = session["session_id"]

    result = await exam_engine.process_answer(
        session_id=session_id,
        audio_bytes=b"\xff\xfb\x90\x00" * 100,
        round_num=1,
        duration_ms=8500,
    )
    assert result["round"] == 1
    assert result["transcription"]["text"] != ""
    assert result["scores"]["total"] == 67
    assert result["next_question"] is not None
    assert result["next_question"]["round"] == 2


@pytest.mark.asyncio
async def test_process_answer_last_round(exam_engine: ExamEngine) -> None:
    session = await exam_engine.start_session(
        language="ro", target_level="B1", auto_detect=False
    )
    session_id = session["session_id"]
    audio = b"\xff\xfb\x90\x00" * 100

    # Complete all 5 rounds
    for r in range(1, 6):
        result = await exam_engine.process_answer(
            session_id=session_id, audio_bytes=audio, round_num=r
        )
        if r < 5:
            assert result["next_question"] is not None
        else:
            assert result["next_question"] is None


@pytest.mark.asyncio
async def test_process_answer_session_not_found(exam_engine: ExamEngine) -> None:
    with pytest.raises(ValueError, match="Session not found"):
        await exam_engine.process_answer(
            session_id="ses_nonexistent",
            audio_bytes=b"\xff\xfb\x90\x00",
            round_num=1,
        )


@pytest.mark.asyncio
async def test_process_answer_duplicate_round(exam_engine: ExamEngine) -> None:
    session = await exam_engine.start_session(
        language="ro", target_level="B1", auto_detect=False
    )
    session_id = session["session_id"]
    audio = b"\xff\xfb\x90\x00" * 100

    await exam_engine.process_answer(
        session_id=session_id, audio_bytes=audio, round_num=1
    )

    with pytest.raises(ValueError, match="already submitted"):
        await exam_engine.process_answer(
            session_id=session_id, audio_bytes=audio, round_num=1
        )


@pytest.mark.asyncio
async def test_get_results_not_complete(exam_engine: ExamEngine) -> None:
    session = await exam_engine.start_session(
        language="ro", target_level="B1", auto_detect=False
    )
    with pytest.raises(ValueError, match="not yet completed"):
        await exam_engine.get_results(session["session_id"])


@pytest.mark.asyncio
async def test_get_results_complete(exam_engine: ExamEngine) -> None:
    session = await exam_engine.start_session(
        language="ro", target_level="B1", auto_detect=False
    )
    session_id = session["session_id"]
    audio = b"\xff\xfb\x90\x00" * 100

    for r in range(1, 6):
        await exam_engine.process_answer(
            session_id=session_id, audio_bytes=audio, round_num=r
        )

    result = await exam_engine.get_results(session_id)
    assert result["session_id"] == session_id
    assert result["final_score"] is not None
    assert len(result["per_round"]) == 5
    assert result["examiner_summary"]["recommended_level"] == "B2"


@pytest.mark.asyncio
async def test_get_status(exam_engine: ExamEngine) -> None:
    session = await exam_engine.start_session(
        language="it", target_level="A2", auto_detect=False
    )
    status = await exam_engine.get_status(session["session_id"])
    assert status["state"] == "IN_PROGRESS"
    assert status["language"] == "it"
    assert status["current_round"] == 1


@pytest.mark.asyncio
async def test_topic_sequence() -> None:
    assert TOPIC_SEQUENCE == [
        "daily_routine", "hypothetical", "opinion", "narrative", "abstract"
    ]
