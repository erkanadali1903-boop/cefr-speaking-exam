from __future__ import annotations

from typing import Optional

from pydantic import BaseModel


class ScoreMetric(BaseModel):
    score: float
    max: int
    percent: float


class Scores(BaseModel):
    grammar_accuracy: int = 0
    vocabulary_range: int = 0
    fluency: int = 0
    pronunciation: int = 0
    coherence_cohesion: int = 0
    total: int = 0
    cefr_level: str = "A1"


class DetectedError(BaseModel):
    type: str
    original: str
    correction: str
    explanation: str


class Feedback(BaseModel):
    summary: str = ""
    summary_en: str = ""
    strengths: list[str] = []
    improvements: list[str] = []


class RoundScore(BaseModel):
    round: int
    question_topic: str
    scores: Scores
    cefr_level: str
    feedback: Feedback = Feedback()
    detected_errors: list[DetectedError] = []


class FinalScoreMetrics(BaseModel):
    grammar_accuracy: ScoreMetric
    vocabulary_range: ScoreMetric
    fluency: ScoreMetric
    pronunciation: ScoreMetric
    coherence_cohesion: ScoreMetric
    total: float
    cefr_level: str
    cefr_sublevel: str


class AdaptiveDifficultyEntry(BaseModel):
    round: int
    level: str


class ExaminerSummary(BaseModel):
    text: str
    recommended_level: str
    next_steps: list[str] = []


class FinalScore(BaseModel):
    session_id: str
    language: str
    target_level: Optional[str] = None
    final_score: FinalScoreMetrics
    per_round: list[RoundScore] = []
    adaptive_difficulty_log: list[AdaptiveDifficultyEntry] = []
    examiner_summary: Optional[ExaminerSummary] = None
    completed_at: Optional[str] = None
