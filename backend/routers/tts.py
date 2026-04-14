from __future__ import annotations

import logging
from typing import Any, Optional

from fastapi import APIRouter, HTTPException, status
from fastapi.responses import Response
from pydantic import BaseModel, Field

from models.enums import Language

router = APIRouter(prefix="/api/tts", tags=["tts"])
logger = logging.getLogger(__name__)

_tts_service = None


def set_tts_service(service: Any) -> None:
    global _tts_service
    _tts_service = service


class SpeakRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=5000)
    language: Language
    voice_id: Optional[str] = None
    speed: float = Field(default=1.0, ge=0.5, le=2.0)


@router.post("/speak")
async def speak(body: SpeakRequest) -> Response:
    """Generate speech audio from text via ElevenLabs."""
    if _tts_service is None or not _tts_service.available:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={
                "success": False,
                "error": "ElevenLabs API unavailable. Use client-side Web Speech API as fallback.",
                "fallback": "web_speech_api",
            },
        )

    try:
        audio_bytes = await _tts_service.synthesize(
            text=body.text,
            language=body.language.value,
            voice_id=body.voice_id,
            speed=body.speed,
        )

        # Estimate duration roughly: ~150 words per minute for speech
        word_count = len(body.text.split())
        estimated_duration_ms = int((word_count / 150) * 60 * 1000) if word_count > 0 else 0

        return Response(
            content=audio_bytes,
            media_type="audio/mpeg",
            headers={
                "Content-Length": str(len(audio_bytes)),
                "X-Duration-Ms": str(estimated_duration_ms),
                "X-Provider": "elevenlabs",
            },
        )
    except ValueError as exc:
        logger.error("TTS synthesis failed: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={
                "success": False,
                "error": "ElevenLabs API unavailable. Use client-side Web Speech API as fallback.",
                "fallback": "web_speech_api",
            },
        )
    except Exception as exc:
        logger.error("Unexpected TTS error: %s", exc, exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail={"success": False, "error": "Text-to-speech generation failed"},
        )
