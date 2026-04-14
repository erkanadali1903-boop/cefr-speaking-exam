from __future__ import annotations

from enum import Enum


class Language(str, Enum):
    ROMANIAN = "ro"
    POLISH = "pl"
    ITALIAN = "it"

    @property
    def full_name(self) -> str:
        _names = {"ro": "Romanian", "pl": "Polish", "it": "Italian"}
        return _names[self.value]


class CEFRLevel(str, Enum):
    A1 = "A1"
    A2 = "A2"
    B1 = "B1"
    B2 = "B2"
    C1 = "C1"
    C2 = "C2"


class ExamState(str, Enum):
    CREATED = "CREATED"
    IN_PROGRESS = "IN_PROGRESS"
    FEEDBACK = "FEEDBACK"
    COMPLETED = "COMPLETED"
    CANCELLED = "CANCELLED"
