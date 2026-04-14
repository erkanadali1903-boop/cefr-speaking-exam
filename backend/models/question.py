from __future__ import annotations

from typing import Optional

from pydantic import BaseModel


class Question(BaseModel):
    id: str
    round: int
    text: str
    text_en: str
    topic: str
    expected_level: str
    time_limit_seconds: int = 90
    expected_structures: list[str] = []
    follow_up_hint: Optional[str] = None


class QuestionResponse(BaseModel):
    question: Question
