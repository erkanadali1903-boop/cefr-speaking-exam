from __future__ import annotations

import logging
import uuid
from datetime import datetime
from typing import Any, Optional

from config import settings
from models.enums import ExamState, Language
from store.session_store import SessionStore
from .claude_service import ClaudeService
from .whisper_service import WhisperService
from .scoring_engine import ScoringEngine

logger = logging.getLogger(__name__)

TOPIC_SEQUENCE = [
    "daily_routine",
    "hypothetical",
    "opinion",
    "narrative",
    "abstract",
]


class ExamEngine:
    """Orchestrates the full exam flow: session management, question generation, answer evaluation."""

    def __init__(
        self,
        store: SessionStore,
        claude: ClaudeService,
        whisper: WhisperService,
        scoring: ScoringEngine,
    ) -> None:
        self._store = store
        self._claude = claude
        self._whisper = whisper
        self._scoring = scoring
        self._max_rounds = settings.max_rounds

    async def start_session(
        self,
        language: str,
        target_level: Optional[str],
        auto_detect: bool,
    ) -> dict[str, Any]:
        """Create session, generate first question, return session data."""
        effective_level = target_level if not auto_detect else "B1"

        session = await self._store.create_session(
            language=language,
            target_level=effective_level,
            auto_detect=auto_detect,
        )
        session_id = session["id"]

        lang_enum = Language(language)
        topic = TOPIC_SEQUENCE[0]

        # Generate first question via Claude
        question_data = await self._claude.generate_question(
            language_code=language,
            language_name=lang_enum.full_name,
            target_level=effective_level,
            round_num=1,
            topic=topic,
            previous_topics=[],
            previous_scores=[],
        )

        question_id = f"q_001_{uuid.uuid4().hex[:6]}"

        # Save the round with the question (answer fields will be filled later)
        await self._store.save_round(
            session_id=session_id,
            round_number=1,
            question_id=question_id,
            question_text=question_data.get("text", ""),
            question_text_en=question_data.get("text_en", ""),
            question_topic=topic,
            expected_level=effective_level,
        )

        # Update session state
        await self._store.update_session_state(session_id, ExamState.IN_PROGRESS.value)

        question = {
            "id": question_id,
            "round": 1,
            "text": question_data.get("text", ""),
            "text_en": question_data.get("text_en", ""),
            "topic": topic,
            "expected_level": effective_level,
            "time_limit_seconds": settings.round_time_limit,
            "expected_structures": question_data.get("expected_structures", []),
            "follow_up_hint": question_data.get("follow_up_hint"),
        }

        return {
            "session_id": session_id,
            "language": language,
            "target_level": effective_level,
            "auto_detect": auto_detect,
            "total_rounds": self._max_rounds,
            "current_round": 1,
            "question": question,
            "created_at": session["created_at"],
        }

    async def process_answer(
        self,
        session_id: str,
        audio_bytes: bytes,
        round_num: int,
        duration_ms: Optional[int] = None,
        audio_filename: str = "audio.webm",
    ) -> dict[str, Any]:
        """Transcribe audio, evaluate answer, compute scores, generate next question if needed."""
        session = await self._store.get_session(session_id)
        if session is None:
            raise ValueError("Session not found")

        if session["state"] == ExamState.COMPLETED.value:
            raise ValueError("Exam already completed")

        # Check round hasn't been answered already
        existing_round = await self._store.get_round(session_id, round_num)
        if existing_round and existing_round.get("transcription"):
            raise ValueError(
                f"Round {round_num} already submitted. "
                f"Current round is {session['current_round']}."
            )

        language = session["language"]
        target_level = session["target_level"] or "B1"
        auto_detect = bool(session["auto_detect"])
        lang_enum = Language(language)

        # 1. Transcribe audio via Whisper
        transcription_result = await self._whisper.transcribe(
            audio_bytes=audio_bytes,
            language=language,
            filename=audio_filename,
        )

        transcription_text = transcription_result["text"]
        whisper_confidence = transcription_result["confidence"]
        audio_duration = transcription_result.get("duration", 0.0)

        if duration_ms:
            duration_seconds = duration_ms / 1000.0
        else:
            duration_seconds = audio_duration

        # 2. Get the question for this round
        round_data = await self._store.get_round(session_id, round_num)
        question_text = round_data["question_text"] if round_data else ""

        # 3. Evaluate answer via Claude
        evaluation = await self._claude.evaluate_answer(
            language_code=language,
            language_name=lang_enum.full_name,
            target_level=target_level,
            round_num=round_num,
            question_text=question_text,
            transcription=transcription_text,
            duration_seconds=duration_seconds,
            whisper_confidence=whisper_confidence,
        )

        scores = evaluation.get("scores", {})
        feedback = evaluation.get("feedback", {})
        detected_errors = evaluation.get("detected_errors", [])

        # 4. Save round answer
        await self._store.update_round_answer(
            session_id=session_id,
            round_number=round_num,
            transcription=transcription_text,
            transcription_confidence=whisper_confidence,
            grammar_score=scores.get("grammar_accuracy", 0),
            vocabulary_score=scores.get("vocabulary_range", 0),
            fluency_score=scores.get("fluency", 0),
            pronunciation_score=scores.get("pronunciation", 0),
            coherence_score=scores.get("coherence_cohesion", 0),
            total_score=scores.get("total", 0),
            cefr_level=scores.get("cefr_level", "A1"),
            feedback=feedback,
            detected_errors=detected_errors,
            audio_duration_ms=duration_ms or int(audio_duration * 1000),
        )

        # 5. Determine if more rounds or exam complete
        next_round = round_num + 1
        next_question = None

        if next_round <= self._max_rounds:
            # Adaptive difficulty adjustment
            all_rounds = await self._store.get_rounds(session_id)
            completed_scores = [
                {
                    "round": r["round_number"],
                    "total": r.get("total_score", 0),
                    "cefr_level": r.get("cefr_level", "A1"),
                    "topic": r.get("question_topic", ""),
                    "grammar_accuracy": r.get("grammar_score", 0),
                    "vocabulary_range": r.get("vocabulary_score", 0),
                    "fluency": r.get("fluency_score", 0),
                    "pronunciation": r.get("pronunciation_score", 0),
                    "coherence_cohesion": r.get("coherence_score", 0),
                }
                for r in all_rounds
                if r.get("transcription")
            ]

            # Adjust difficulty
            adjustment = await self._claude.adjust_difficulty(
                language_code=language,
                language_name=lang_enum.full_name,
                target_level=target_level,
                auto_detect=auto_detect,
                round_scores=completed_scores,
            )
            adjusted_level = adjustment.get("adjusted_level", target_level)

            # Generate next question
            topic_idx = min(next_round - 1, len(TOPIC_SEQUENCE) - 1)
            next_topic = TOPIC_SEQUENCE[topic_idx]
            previous_topics = [r.get("question_topic", "") for r in all_rounds]

            question_data = await self._claude.generate_question(
                language_code=language,
                language_name=lang_enum.full_name,
                target_level=adjusted_level,
                round_num=next_round,
                topic=next_topic,
                previous_topics=previous_topics,
                previous_scores=completed_scores,
            )

            question_id = f"q_{next_round:03d}_{uuid.uuid4().hex[:6]}"

            await self._store.save_round(
                session_id=session_id,
                round_number=next_round,
                question_id=question_id,
                question_text=question_data.get("text", ""),
                question_text_en=question_data.get("text_en", ""),
                question_topic=next_topic,
                expected_level=adjusted_level,
            )

            await self._store.update_session_state(
                session_id, ExamState.IN_PROGRESS.value, current_round=next_round
            )

            next_question = {
                "id": question_id,
                "round": next_round,
                "text": question_data.get("text", ""),
                "text_en": question_data.get("text_en", ""),
                "topic": next_topic,
                "expected_level": adjusted_level,
                "time_limit_seconds": settings.round_time_limit,
                "expected_structures": question_data.get("expected_structures", []),
                "follow_up_hint": question_data.get("follow_up_hint"),
            }
        else:
            # Exam complete
            await self._store.complete_session(session_id)

        return {
            "session_id": session_id,
            "round": round_num,
            "transcription": {
                "text": transcription_text,
                "language_detected": transcription_result.get("language_detected", language),
                "confidence": whisper_confidence,
            },
            "scores": scores,
            "feedback": feedback,
            "detected_errors": detected_errors,
            "next_question": next_question,
        }

    async def get_results(self, session_id: str) -> dict[str, Any]:
        """Compute final weighted scores, get examiner summary."""
        session = await self._store.get_session(session_id)
        if session is None:
            raise ValueError("Session not found")

        all_rounds = await self._store.get_rounds(session_id)
        completed = [r for r in all_rounds if r.get("transcription")]

        if len(completed) < self._max_rounds:
            raise ValueError(
                f"Exam not yet completed. {len(completed)} of {self._max_rounds} rounds finished."
            )

        language = session["language"]
        target_level = session["target_level"] or "B1"
        lang_enum = Language(language)

        # Build per-round score dicts for the scoring engine
        round_score_dicts = []
        per_round_output = []
        adaptive_log = []

        for r in completed:
            score_dict = {
                "grammar_accuracy": r.get("grammar_score", 0),
                "vocabulary_range": r.get("vocabulary_score", 0),
                "fluency": r.get("fluency_score", 0),
                "pronunciation": r.get("pronunciation_score", 0),
                "coherence_cohesion": r.get("coherence_score", 0),
                "total": r.get("total_score", 0),
                "cefr_level": r.get("cefr_level", "A1"),
                "topic": r.get("question_topic", ""),
                "round": r["round_number"],
            }
            round_score_dicts.append(score_dict)

            per_round_output.append({
                "round": r["round_number"],
                "question_topic": r.get("question_topic", ""),
                "scores": {
                    "grammar_accuracy": r.get("grammar_score", 0),
                    "vocabulary_range": r.get("vocabulary_score", 0),
                    "fluency": r.get("fluency_score", 0),
                    "pronunciation": r.get("pronunciation_score", 0),
                    "coherence_cohesion": r.get("coherence_score", 0),
                    "total": r.get("total_score", 0),
                },
                "cefr_level": r.get("cefr_level", "A1"),
            })

            adaptive_log.append({
                "round": r["round_number"],
                "level": r.get("expected_level", target_level),
            })

        # Compute final weighted score
        final_metrics = self._scoring.compute_final_score(round_score_dicts)

        final_total = final_metrics.get("total", 0.0)
        final_level = final_metrics.get("cefr_level", "A1")

        # Generate examiner summary
        summary = await self._claude.generate_summary(
            language_code=language,
            language_name=lang_enum.full_name,
            target_level=target_level,
            final_score=final_total,
            final_level=final_level,
            round_scores=round_score_dicts,
        )

        return {
            "session_id": session_id,
            "language": language,
            "target_level": target_level,
            "final_score": final_metrics,
            "per_round": per_round_output,
            "adaptive_difficulty_log": adaptive_log,
            "examiner_summary": summary,
            "completed_at": session.get("completed_at"),
        }

    async def get_status(self, session_id: str) -> dict[str, Any]:
        """Return current exam status."""
        session = await self._store.get_session(session_id)
        if session is None:
            raise ValueError("Session not found")

        all_rounds = await self._store.get_rounds(session_id)
        completed = [
            {
                "round": r["round_number"],
                "total_score": r.get("total_score", 0),
                "cefr_level": r.get("cefr_level", "A1"),
            }
            for r in all_rounds
            if r.get("transcription")
        ]

        return {
            "session_id": session_id,
            "state": session["state"],
            "language": session["language"],
            "target_level": session.get("target_level"),
            "current_round": session["current_round"],
            "total_rounds": self._max_rounds,
            "rounds_completed": completed,
            "created_at": session["created_at"],
            "updated_at": session.get("completed_at"),
        }
