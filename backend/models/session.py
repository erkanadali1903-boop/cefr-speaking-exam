from __future__ import annotations

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field

from .enums import CEFRLevel, ExamState, Language
from .question import Question


class SessionCreate(BaseModel):
    language: Language
    target_level: Optional[CEFRLevel] = None
    auto_detect: bool = False


class RoundSummary(BaseModel):
    round: int
    total_score: int
    cefr_level: str


class ExamSession(BaseModel):
    id: str
    language: Language
    target_level: Optional[CEFRLevel] = None
    auto_detect: bool = False
    state: ExamState = ExamState.CREATED
    current_round: int = 1
    created_at: datetime = Field(default_factory=datetime.utcnow)
    completed_at: Optional[datetime] = None


class SessionResponse(BaseModel):
    session_id: str
    language: Language
    target_level: Optional[str] = None
    auto_detect: bool = False
    total_rounds: int = 5
    current_round: int = 1
    question: Optional[Question] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)


class SessionStatusResponse(BaseModel):
    session_id: str
    state: ExamState
    language: Language
    target_level: Optional[str] = None
    current_round: int
    total_rounds: int = 5
    rounds_completed: list[RoundSummary] = []
    created_at: datetime
    updated_at: Optional[datetime] = None
