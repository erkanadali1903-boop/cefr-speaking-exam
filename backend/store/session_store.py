from __future__ import annotations

import json
import logging
import uuid
from datetime import datetime
from typing import Any, Optional

from .database import Database

logger = logging.getLogger(__name__)


def _generate_session_id() -> str:
    return f"ses_{uuid.uuid4().hex[:12]}"


def _generate_round_id() -> str:
    return f"rnd_{uuid.uuid4().hex[:12]}"


def _generate_question_id(round_num: int) -> str:
    return f"q_{round_num:03d}_{uuid.uuid4().hex[:6]}"


class SessionStore:
    def __init__(self, db: Database) -> None:
        self._db = db

    async def create_session(
        self,
        language: str,
        target_level: Optional[str],
        auto_detect: bool,
    ) -> dict[str, Any]:
        session_id = _generate_session_id()
        now = datetime.utcnow().isoformat()
        await self._db.conn.execute(
            """INSERT INTO sessions (id, language, target_level, auto_detect, state, current_round, created_at)
               VALUES (?, ?, ?, ?, 'CREATED', 1, ?)""",
            (session_id, language, target_level, int(auto_detect), now),
        )
        await self._db.conn.commit()
        return {
            "id": session_id,
            "language": language,
            "target_level": target_level,
            "auto_detect": auto_detect,
            "state": "CREATED",
            "current_round": 1,
            "created_at": now,
            "completed_at": None,
        }

    async def get_session(self, session_id: str) -> Optional[dict[str, Any]]:
        cursor = await self._db.conn.execute(
            "SELECT * FROM sessions WHERE id = ?", (session_id,)
        )
        row = await cursor.fetchone()
        if row is None:
            return None
        return dict(row)

    async def update_session_state(
        self, session_id: str, state: str, current_round: Optional[int] = None
    ) -> None:
        if current_round is not None:
            await self._db.conn.execute(
                "UPDATE sessions SET state = ?, current_round = ? WHERE id = ?",
                (state, current_round, session_id),
            )
        else:
            await self._db.conn.execute(
                "UPDATE sessions SET state = ? WHERE id = ?",
                (state, session_id),
            )
        await self._db.conn.commit()

    async def complete_session(self, session_id: str) -> None:
        now = datetime.utcnow().isoformat()
        await self._db.conn.execute(
            "UPDATE sessions SET state = 'COMPLETED', completed_at = ? WHERE id = ?",
            (now, session_id),
        )
        await self._db.conn.commit()

    async def save_round(
        self,
        session_id: str,
        round_number: int,
        question_id: str,
        question_text: str,
        question_text_en: str,
        question_topic: str,
        expected_level: str,
        transcription: Optional[str] = None,
        transcription_confidence: Optional[float] = None,
        grammar_score: Optional[int] = None,
        vocabulary_score: Optional[int] = None,
        fluency_score: Optional[int] = None,
        pronunciation_score: Optional[int] = None,
        coherence_score: Optional[int] = None,
        total_score: Optional[int] = None,
        cefr_level: Optional[str] = None,
        feedback: Optional[dict] = None,
        detected_errors: Optional[list] = None,
        audio_duration_ms: Optional[int] = None,
    ) -> str:
        round_id = _generate_round_id()
        feedback_json = json.dumps(feedback) if feedback else None
        errors_json = json.dumps(detected_errors) if detected_errors else None

        await self._db.conn.execute(
            """INSERT INTO rounds
               (id, session_id, round_number, question_id, question_text, question_text_en,
                question_topic, expected_level, transcription, transcription_confidence,
                grammar_score, vocabulary_score, fluency_score, pronunciation_score,
                coherence_score, total_score, cefr_level, feedback_json, detected_errors_json,
                audio_duration_ms)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                round_id, session_id, round_number, question_id,
                question_text, question_text_en, question_topic, expected_level,
                transcription, transcription_confidence,
                grammar_score, vocabulary_score, fluency_score,
                pronunciation_score, coherence_score, total_score, cefr_level,
                feedback_json, errors_json, audio_duration_ms,
            ),
        )
        await self._db.conn.commit()
        return round_id

    async def update_round_answer(
        self,
        session_id: str,
        round_number: int,
        transcription: str,
        transcription_confidence: float,
        grammar_score: int,
        vocabulary_score: int,
        fluency_score: int,
        pronunciation_score: int,
        coherence_score: int,
        total_score: int,
        cefr_level: str,
        feedback: dict,
        detected_errors: list,
        audio_duration_ms: Optional[int] = None,
    ) -> None:
        feedback_json = json.dumps(feedback)
        errors_json = json.dumps(detected_errors)

        await self._db.conn.execute(
            """UPDATE rounds SET
                transcription = ?, transcription_confidence = ?,
                grammar_score = ?, vocabulary_score = ?, fluency_score = ?,
                pronunciation_score = ?, coherence_score = ?,
                total_score = ?, cefr_level = ?,
                feedback_json = ?, detected_errors_json = ?,
                audio_duration_ms = ?
               WHERE session_id = ? AND round_number = ?""",
            (
                transcription, transcription_confidence,
                grammar_score, vocabulary_score, fluency_score,
                pronunciation_score, coherence_score,
                total_score, cefr_level,
                feedback_json, errors_json, audio_duration_ms,
                session_id, round_number,
            ),
        )
        await self._db.conn.commit()

    async def get_rounds(self, session_id: str) -> list[dict[str, Any]]:
        cursor = await self._db.conn.execute(
            "SELECT * FROM rounds WHERE session_id = ? ORDER BY round_number",
            (session_id,),
        )
        rows = await cursor.fetchall()
        result = []
        for row in rows:
            d = dict(row)
            if d.get("feedback_json"):
                d["feedback"] = json.loads(d["feedback_json"])
            else:
                d["feedback"] = {}
            if d.get("detected_errors_json"):
                d["detected_errors"] = json.loads(d["detected_errors_json"])
            else:
                d["detected_errors"] = []
            result.append(d)
        return result

    async def get_round(
        self, session_id: str, round_number: int
    ) -> Optional[dict[str, Any]]:
        cursor = await self._db.conn.execute(
            "SELECT * FROM rounds WHERE session_id = ? AND round_number = ?",
            (session_id, round_number),
        )
        row = await cursor.fetchone()
        if row is None:
            return None
        d = dict(row)
        if d.get("feedback_json"):
            d["feedback"] = json.loads(d["feedback_json"])
        else:
            d["feedback"] = {}
        if d.get("detected_errors_json"):
            d["detected_errors"] = json.loads(d["detected_errors_json"])
        else:
            d["detected_errors"] = []
        return d

    async def get_completed_round_count(self, session_id: str) -> int:
        cursor = await self._db.conn.execute(
            "SELECT COUNT(*) FROM rounds WHERE session_id = ? AND transcription IS NOT NULL",
            (session_id,),
        )
        row = await cursor.fetchone()
        return row[0] if row else 0
