from __future__ import annotations

import json
import os
import sys
from unittest.mock import MagicMock, patch

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from services.claude_service import ClaudeService, _parse_json_response


class TestParseJsonResponse:
    def test_plain_json(self) -> None:
        raw = '{"text": "hello", "value": 42}'
        result = _parse_json_response(raw)
        assert result["text"] == "hello"
        assert result["value"] == 42

    def test_json_with_markdown_fences(self) -> None:
        raw = '```json\n{"text": "hello"}\n```'
        result = _parse_json_response(raw)
        assert result["text"] == "hello"

    def test_json_with_plain_fences(self) -> None:
        raw = '```\n{"key": "value"}\n```'
        result = _parse_json_response(raw)
        assert result["key"] == "value"

    def test_json_with_whitespace(self) -> None:
        raw = '  \n  {"text": "hello"}  \n  '
        result = _parse_json_response(raw)
        assert result["text"] == "hello"

    def test_invalid_json_raises(self) -> None:
        with pytest.raises(json.JSONDecodeError):
            _parse_json_response("not json at all")


class TestClaudeServiceWithMock:
    def _make_service(self) -> tuple[ClaudeService, MagicMock]:
        with patch("services.claude_service.anthropic.Anthropic") as mock_cls:
            mock_client = MagicMock()
            mock_cls.return_value = mock_client
            service = ClaudeService(api_key="test-key", model="claude-test")
            return service, mock_client

    def _mock_response(self, client: MagicMock, text: str) -> None:
        mock_message = MagicMock()
        mock_content = MagicMock()
        mock_content.text = text
        mock_message.content = [mock_content]
        client.messages.create.return_value = mock_message

    @pytest.mark.asyncio
    async def test_generate_question(self) -> None:
        service, client = self._make_service()
        response_json = json.dumps({
            "text": "Come ti chiami?",
            "text_en": "What is your name?",
            "topic": "daily_routine",
            "expected_structures": ["present tense"],
            "follow_up_hint": None,
        })
        self._mock_response(client, response_json)

        result = await service.generate_question(
            language_code="it",
            language_name="Italian",
            target_level="A1",
            round_num=1,
            topic="daily_routine",
            previous_topics=[],
            previous_scores=[],
        )
        assert result["text"] == "Come ti chiami?"
        assert result["topic"] == "daily_routine"
        client.messages.create.assert_called_once()

    @pytest.mark.asyncio
    async def test_evaluate_answer(self) -> None:
        service, client = self._make_service()
        response_json = json.dumps({
            "scores": {
                "grammar_accuracy": 15,
                "vocabulary_range": 12,
                "fluency": 10,
                "pronunciation": 8,
                "coherence_cohesion": 5,
                "total": 50,
                "cefr_level": "B1",
            },
            "feedback": {
                "summary": "Buon livello.",
                "summary_en": "Good level.",
                "strengths": ["Good grammar"],
                "improvements": ["Work on vocabulary"],
            },
            "detected_errors": [],
        })
        self._mock_response(client, response_json)

        result = await service.evaluate_answer(
            language_code="it",
            language_name="Italian",
            target_level="B1",
            round_num=1,
            question_text="Come ti chiami?",
            transcription="Mi chiamo Marco.",
            duration_seconds=5.0,
            whisper_confidence=0.92,
        )
        # Total should be recalculated: 15+12+10+8+5 = 50
        assert result["scores"]["total"] == 50
        assert result["scores"]["cefr_level"] == "B1"

    @pytest.mark.asyncio
    async def test_evaluate_answer_recalculates_total(self) -> None:
        service, client = self._make_service()
        # Claude might return wrong total, service should fix it
        response_json = json.dumps({
            "scores": {
                "grammar_accuracy": 10,
                "vocabulary_range": 10,
                "fluency": 10,
                "pronunciation": 10,
                "coherence_cohesion": 5,
                "total": 999,  # Wrong!
                "cefr_level": "B1",
            },
            "feedback": {"summary": "", "summary_en": "", "strengths": [], "improvements": []},
            "detected_errors": [],
        })
        self._mock_response(client, response_json)

        result = await service.evaluate_answer(
            language_code="ro", language_name="Romanian",
            target_level="B1", round_num=1,
            question_text="Q?", transcription="A.",
            duration_seconds=5.0, whisper_confidence=0.9,
        )
        assert result["scores"]["total"] == 45  # 10+10+10+10+5

    @pytest.mark.asyncio
    async def test_adjust_difficulty(self) -> None:
        service, client = self._make_service()
        response_json = json.dumps({
            "adjusted_level": "B2",
            "reason": "Performing above target",
            "confidence": 0.85,
        })
        self._mock_response(client, response_json)

        result = await service.adjust_difficulty(
            language_code="ro", language_name="Romanian",
            target_level="B1", auto_detect=False,
            round_scores=[{"round": 1, "total": 67, "cefr_level": "B2"}],
        )
        assert result["adjusted_level"] == "B2"

    @pytest.mark.asyncio
    async def test_adjust_difficulty_fallback_on_error(self) -> None:
        service, client = self._make_service()
        self._mock_response(client, "not valid json")

        result = await service.adjust_difficulty(
            language_code="ro", language_name="Romanian",
            target_level="B1", auto_detect=False,
            round_scores=[],
        )
        # Should fallback gracefully
        assert result["adjusted_level"] == "B1"

    @pytest.mark.asyncio
    async def test_generate_summary(self) -> None:
        service, client = self._make_service()
        response_json = json.dumps({
            "text": "The candidate shows solid B2 proficiency.",
            "recommended_level": "B2",
            "next_steps": ["Practice complex grammar", "Expand vocabulary"],
        })
        self._mock_response(client, response_json)

        result = await service.generate_summary(
            language_code="ro", language_name="Romanian",
            target_level="B1", final_score=67.0,
            final_level="B2", round_scores=[],
        )
        assert result["recommended_level"] == "B2"
        assert len(result["next_steps"]) == 2

    @pytest.mark.asyncio
    async def test_generate_summary_fallback_on_error(self) -> None:
        service, client = self._make_service()
        self._mock_response(client, "broken json")

        result = await service.generate_summary(
            language_code="ro", language_name="Romanian",
            target_level="B1", final_score=50.0,
            final_level="B1", round_scores=[],
        )
        assert result["recommended_level"] == "B1"
        assert "could not be generated" in result["text"].lower()
