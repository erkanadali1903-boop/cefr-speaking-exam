from __future__ import annotations

import pytest
from services.scoring_engine import ScoringEngine


@pytest.fixture
def engine() -> ScoringEngine:
    return ScoringEngine()


class TestComputeRoundLevel:
    def test_a1_low(self, engine: ScoringEngine) -> None:
        assert engine.compute_round_level(0) == "A1"
        assert engine.compute_round_level(8) == "A1"
        assert engine.compute_round_level(16) == "A1"

    def test_a2(self, engine: ScoringEngine) -> None:
        assert engine.compute_round_level(17) == "A2"
        assert engine.compute_round_level(25) == "A2"
        assert engine.compute_round_level(35) == "A2"

    def test_b1(self, engine: ScoringEngine) -> None:
        assert engine.compute_round_level(36) == "B1"
        assert engine.compute_round_level(45) == "B1"
        assert engine.compute_round_level(55) == "B1"

    def test_b2(self, engine: ScoringEngine) -> None:
        assert engine.compute_round_level(56) == "B2"
        assert engine.compute_round_level(67) == "B2"
        assert engine.compute_round_level(75) == "B2"

    def test_c1(self, engine: ScoringEngine) -> None:
        assert engine.compute_round_level(76) == "C1"
        assert engine.compute_round_level(83) == "C1"
        assert engine.compute_round_level(90) == "C1"

    def test_c2(self, engine: ScoringEngine) -> None:
        assert engine.compute_round_level(91) == "C2"
        assert engine.compute_round_level(100) == "C2"

    def test_clamp_negative(self, engine: ScoringEngine) -> None:
        assert engine.compute_round_level(-5) == "A1"

    def test_clamp_over_100(self, engine: ScoringEngine) -> None:
        assert engine.compute_round_level(105) == "C2"


class TestComputeSublevel:
    def test_a1_sublevels(self, engine: ScoringEngine) -> None:
        assert engine.compute_sublevel(0) == "A1.1"
        assert engine.compute_sublevel(8) == "A1.1"
        assert engine.compute_sublevel(9) == "A1.2"
        assert engine.compute_sublevel(16) == "A1.2"

    def test_b2_sublevels(self, engine: ScoringEngine) -> None:
        assert engine.compute_sublevel(56) == "B2.1"
        assert engine.compute_sublevel(65) == "B2.1"
        assert engine.compute_sublevel(66) == "B2.2"
        assert engine.compute_sublevel(75) == "B2.2"

    def test_c2_sublevels(self, engine: ScoringEngine) -> None:
        assert engine.compute_sublevel(91) == "C2.1"
        assert engine.compute_sublevel(96) == "C2.2"
        assert engine.compute_sublevel(100) == "C2.2"


class TestComputeFinalScore:
    def test_empty_rounds(self, engine: ScoringEngine) -> None:
        result = engine.compute_final_score([])
        assert result["total"] == 0.0
        assert result["cefr_level"] == "A1"

    def test_single_round(self, engine: ScoringEngine) -> None:
        rounds = [{
            "grammar_accuracy": 18,
            "vocabulary_range": 16,
            "fluency": 15,
            "pronunciation": 11,
            "coherence_cohesion": 7,
            "total": 67,
            "cefr_level": "B2",
        }]
        result = engine.compute_final_score(rounds)
        # Single round, weight renormalized to 1.0
        assert result["grammar_accuracy"]["score"] == 18.0
        assert result["total"] == 67.0
        assert result["cefr_level"] == "B2"

    def test_five_rounds_weighted(self, engine: ScoringEngine) -> None:
        rounds = [
            {"grammar_accuracy": 10, "vocabulary_range": 10, "fluency": 10, "pronunciation": 6, "coherence_cohesion": 4, "total": 40, "cefr_level": "B1"},
            {"grammar_accuracy": 12, "vocabulary_range": 12, "fluency": 12, "pronunciation": 7, "coherence_cohesion": 5, "total": 48, "cefr_level": "B1"},
            {"grammar_accuracy": 14, "vocabulary_range": 14, "fluency": 14, "pronunciation": 8, "coherence_cohesion": 6, "total": 56, "cefr_level": "B2"},
            {"grammar_accuracy": 16, "vocabulary_range": 16, "fluency": 16, "pronunciation": 10, "coherence_cohesion": 7, "total": 65, "cefr_level": "B2"},
            {"grammar_accuracy": 18, "vocabulary_range": 18, "fluency": 18, "pronunciation": 11, "coherence_cohesion": 8, "total": 73, "cefr_level": "B2"},
        ]
        result = engine.compute_final_score(rounds)

        # Weights: [0.15, 0.18, 0.20, 0.22, 0.25]
        # Grammar: 10*0.15 + 12*0.18 + 14*0.20 + 16*0.22 + 18*0.25
        #        = 1.5 + 2.16 + 2.8 + 3.52 + 4.5 = 14.48
        assert abs(result["grammar_accuracy"]["score"] - 14.5) < 0.1

        assert result["cefr_level"] in ("B1", "B2")
        assert result["total"] > 0

    def test_weights_sum_to_one(self, engine: ScoringEngine) -> None:
        assert abs(sum(engine.ROUND_WEIGHTS) - 1.0) < 0.001

    def test_metric_percentages(self, engine: ScoringEngine) -> None:
        rounds = [{
            "grammar_accuracy": 25,
            "vocabulary_range": 25,
            "fluency": 25,
            "pronunciation": 15,
            "coherence_cohesion": 10,
            "total": 100,
            "cefr_level": "C2",
        }]
        result = engine.compute_final_score(rounds)
        assert result["grammar_accuracy"]["percent"] == 100.0
        assert result["pronunciation"]["percent"] == 100.0
        assert result["coherence_cohesion"]["percent"] == 100.0
        assert result["total"] == 100.0
        assert result["cefr_level"] == "C2"
