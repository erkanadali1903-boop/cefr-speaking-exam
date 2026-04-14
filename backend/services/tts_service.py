from __future__ import annotations

import logging
from typing import Optional

import httpx

logger = logging.getLogger(__name__)

ELEVENLABS_API_URL = "https://api.elevenlabs.io/v1/text-to-speech"

# Default voice IDs per language (ElevenLabs multilingual voices)
_DEFAULT_VOICES = {
    "ro": "21m00Tcm4TlvDq8ikWAM",  # Rachel - good for European languages
    "pl": "EXAVITQu4vr4xnSDxMaL",  # Bella
    "it": "MF3mGyEYCl7XYWbV9V6O",  # Elli
}


class TTSService:
    def __init__(self, api_key: str, model: str = "eleven_multilingual_v2") -> None:
        self._api_key = api_key
        self._model = model

    @property
    def available(self) -> bool:
        return bool(self._api_key)

    async def synthesize(
        self,
        text: str,
        language: str,
        voice_id: Optional[str] = None,
        speed: float = 1.0,
    ) -> bytes:
        """Generate speech via ElevenLabs API, return audio bytes (mp3)."""
        if not self._api_key:
            raise ValueError("ElevenLabs API key not configured")

        resolved_voice = voice_id or _DEFAULT_VOICES.get(language, _DEFAULT_VOICES["ro"])
        url = f"{ELEVENLABS_API_URL}/{resolved_voice}"

        headers = {
            "xi-api-key": self._api_key,
            "Content-Type": "application/json",
            "Accept": "audio/mpeg",
        }

        payload = {
            "text": text,
            "model_id": self._model,
            "voice_settings": {
                "stability": 0.5,
                "similarity_boost": 0.75,
                "style": 0.0,
                "use_speaker_boost": True,
            },
        }

        # ElevenLabs doesn't have a direct speed param in all models,
        # but some endpoints support it. We include it in voice_settings if not 1.0.
        if speed != 1.0:
            payload["voice_settings"]["speed"] = max(0.5, min(2.0, speed))

        try:
            async with httpx.AsyncClient(timeout=30.0) as client:
                response = await client.post(url, headers=headers, json=payload)
                response.raise_for_status()
                audio_bytes = response.content
                logger.info(
                    "TTS synthesized %d bytes for %d chars, lang=%s",
                    len(audio_bytes), len(text), language,
                )
                return audio_bytes
        except httpx.HTTPStatusError as exc:
            logger.error(
                "ElevenLabs API HTTP error %d: %s",
                exc.response.status_code,
                exc.response.text[:500],
            )
            raise ValueError(
                f"ElevenLabs API returned status {exc.response.status_code}"
            ) from exc
        except httpx.RequestError as exc:
            logger.error("ElevenLabs API request error: %s", exc)
            raise ValueError("Failed to connect to ElevenLabs API") from exc
