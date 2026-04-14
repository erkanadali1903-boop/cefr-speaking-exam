from __future__ import annotations

import json
import logging
from typing import Any

import anthropic

from prompts.question_generation import build_question_generation_prompt
from prompts.answer_evaluation import build_answer_evaluation_prompt
from prompts.adaptive_difficulty import (
    build_adaptive_difficulty_prompt,
    build_examiner_summary_prompt,
)

logger = logging.getLogger(__name__)


def _parse_json_response(text: str) -> dict[str, Any]:
    """Parse JSON from Claude response, handling potential markdown fences."""
    cleaned = text.strip()
    if cleaned.startswith("```"):
        lines = cleaned.split("\n")
        # Remove first and last lines (fences)
        lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        cleaned = "\n".join(lines).strip()
    return json.loads(cleaned)


class ClaudeService:
    def __init__(self, api_key: str, model: str = "claude-sonnet-4-20250514") -> None:
        self._client = anthropic.Anthropic(api_key=api_key)
        self._model = model

    async def generate_question(
        self,
        language_code: str,
        language_name: str,
        target_level: str,
        round_num: int,
        topic: str,
        previous_topics: list[str],
        previous_scores: list[dict],
    ) -> dict[str, Any]:
        prompt = build_question_generation_prompt(
            language_code=language_code,
            language_name=language_name,
            target_level=target_level,
            topic=topic,
            round_num=round_num,
            previous_topics=previous_topics,
            previous_scores=previous_scores,
        )
        try:
            message = self._client.messages.create(
                model=self._model,
                max_tokens=1024,
                messages=[{"role": "user", "content": prompt}],
            )
            raw_text = message.content[0].text
            result = _parse_json_response(raw_text)
            logger.info(
                "Generated question for round %d, topic=%s, level=%s",
                round_num, topic, target_level,
            )
            return result
        except json.JSONDecodeError as exc:
            logger.error("Failed to parse Claude question response: %s", exc)
            raise ValueError("Claude returned invalid JSON for question generation") from exc
        except anthropic.APIError as exc:
            logger.error("Claude API error during question generation: %s", exc)
            raise

    async def evaluate_answer(
        self,
        language_code: str,
        language_name: str,
        target_level: str,
        round_num: int,
        question_text: str,
        transcription: str,
        duration_seconds: float,
        whisper_confidence: float,
    ) -> dict[str, Any]:
        prompt = build_answer_evaluation_prompt(
            language_code=language_code,
            language_name=language_name,
            target_level=target_level,
            round_num=round_num,
            question_text=question_text,
            transcription=transcription,
            duration_seconds=duration_seconds,
            whisper_confidence=whisper_confidence,
        )
        try:
            message = self._client.messages.create(
                model=self._model,
                max_tokens=2048,
                messages=[{"role": "user", "content": prompt}],
            )
            raw_text = message.content[0].text
            result = _parse_json_response(raw_text)
            # Validate score totals
            scores = result.get("scores", {})
            expected_total = (
                scores.get("grammar_accuracy", 0)
                + scores.get("vocabulary_range", 0)
                + scores.get("fluency", 0)
                + scores.get("pronunciation", 0)
                + scores.get("coherence_cohesion", 0)
            )
            scores["total"] = expected_total
            logger.info(
                "Evaluated answer for round %d: total=%d, level=%s",
                round_num, expected_total, scores.get("cefr_level", "?"),
            )
            return result
        except json.JSONDecodeError as exc:
            logger.error("Failed to parse Claude evaluation response: %s", exc)
            raise ValueError("Claude returned invalid JSON for answer evaluation") from exc
        except anthropic.APIError as exc:
            logger.error("Claude API error during answer evaluation: %s", exc)
            raise

    async def adjust_difficulty(
        self,
        language_code: str,
        language_name: str,
        target_level: str,
        auto_detect: bool,
        round_scores: list[dict],
    ) -> dict[str, Any]:
        prompt = build_adaptive_difficulty_prompt(
            language_code=language_code,
            language_name=language_name,
            target_level=target_level,
            auto_detect=auto_detect,
            round_scores=round_scores,
        )
        try:
            message = self._client.messages.create(
                model=self._model,
                max_tokens=512,
                messages=[{"role": "user", "content": prompt}],
            )
            raw_text = message.content[0].text
            result = _parse_json_response(raw_text)
            logger.info("Difficulty adjusted to %s", result.get("adjusted_level", "?"))
            return result
        except (json.JSONDecodeError, anthropic.APIError) as exc:
            logger.warning("Difficulty adjustment failed, keeping current level: %s", exc)
            return {"adjusted_level": target_level, "reason": "Fallback: adjustment failed", "confidence": 0.5}

    async def generate_summary(
        self,
        language_code: str,
        language_name: str,
        target_level: str,
        final_score: float,
        final_level: str,
        round_scores: list[dict],
    ) -> dict[str, Any]:
        prompt = build_examiner_summary_prompt(
            language_code=language_code,
            language_name=language_name,
            target_level=target_level,
            final_score=final_score,
            final_level=final_level,
            round_scores=round_scores,
        )
        try:
            message = self._client.messages.create(
                model=self._model,
                max_tokens=1024,
                messages=[{"role": "user", "content": prompt}],
            )
            raw_text = message.content[0].text
            result = _parse_json_response(raw_text)
            logger.info("Generated examiner summary, recommended level: %s", result.get("recommended_level", "?"))
            return result
        except (json.JSONDecodeError, anthropic.APIError) as exc:
            logger.error("Summary generation failed: %s", exc)
            return {
                "text": "Examiner summary could not be generated.",
                "recommended_level": final_level,
                "next_steps": ["Review your per-round feedback for detailed guidance."],
            }
