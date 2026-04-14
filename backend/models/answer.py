from __future__ import annotations

from typing import Optional

from pydantic import BaseModel


class Transcription(BaseModel):
    text: str
    language_detected: Optional[str] = None
    confidence: float = 0.0


class Answer(BaseModel):
    session_id: str
    round: int
    transcription: Transcription
    audio_duration_ms: Optional[int] = None


class AnswerSubmit(BaseModel):
    round: int
    duration_ms: Optional[int] = None
