from __future__ import annotations

import logging
from typing import Any

import httpx

logger = logging.getLogger(__name__)

WHISPER_API_URL = "https://api.openai.com/v1/audio/transcriptions"

# Map our language codes to ISO 639-1 for Whisper
_LANGUAGE_HINTS = {
    "ro": "ro",
    "pl": "pl",
    "it": "it",
}


class WhisperService:
    def __init__(self, api_key: str, model: str = "whisper-1") -> None:
        self._api_key = api_key
        self._model = model

    async def transcribe(
        self, audio_bytes: bytes, language: str, filename: str = "audio.webm"
    ) -> dict[str, Any]:
        """Send audio to OpenAI Whisper API, return transcription and confidence."""
        lang_hint = _LANGUAGE_HINTS.get(language, language)

        headers = {"Authorization": f"Bearer {self._api_key}"}

        # Determine content type from filename
        content_type = "audio/webm"
        if filename.endswith(".wav"):
            content_type = "audio/wav"
        elif filename.endswith(".mp4") or filename.endswith(".m4a"):
            content_type = "audio/mp4"
        elif filename.endswith(".mp3"):
            content_type = "audio/mpeg"

        files = {
            "file": (filename, audio_bytes, content_type),
        }
        data = {
            "model": self._model,
            "language": lang_hint,
            "response_format": "verbose_json",
        }

        try:
            async with httpx.AsyncClient(timeout=60.0) as client:
                response = await client.post(
                    WHISPER_API_URL,
                    headers=headers,
                    files=files,
                    data=data,
                )
                response.raise_for_status()
                result = response.json()

                text = result.get("text", "").strip()
                # Whisper verbose_json returns segments with avg_logprob
                segments = result.get("segments", [])
                if segments:
                    avg_logprobs = [s.get("avg_logprob", -1.0) for s in segments]
                    avg_logprob = sum(avg_logprobs) / len(avg_logprobs)
                    # Convert log probability to a 0-1 confidence score
                    # avg_logprob is typically -0.1 (good) to -1.0 (bad)
                    confidence = max(0.0, min(1.0, 1.0 + avg_logprob))
                else:
                    confidence = 0.85  # default if no segment info

                detected_language = result.get("language", language)

                logger.info(
                    "Whisper transcription: %d chars, confidence=%.2f, lang=%s",
                    len(text), confidence, detected_language,
                )
                return {
                    "text": text,
                    "language_detected": detected_language,
                    "confidence": round(confidence, 3),
                    "duration": result.get("duration", 0.0),
                }
        except httpx.HTTPStatusError as exc:
            logger.error(
                "Whisper API HTTP error %d: %s",
                exc.response.status_code,
                exc.response.text[:500],
            )
            raise ValueError(
                f"Whisper API returned status {exc.response.status_code}"
            ) from exc
        except httpx.RequestError as exc:
            logger.error("Whisper API request error: %s", exc)
            raise ValueError("Failed to connect to Whisper API") from exc
