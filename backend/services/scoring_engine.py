from __future__ import annotations

import logging
from typing import Any

logger = logging.getLogger(__name__)


class ScoringEngine:
    ROUND_WEIGHTS = [0.15, 0.18, 0.20, 0.22, 0.25]

    # (min_score, max_score) inclusive ranges
    LEVEL_THRESHOLDS: list[tuple[str, int, int]] = [
        ("A1", 0, 16),
        ("A2", 17, 35),
        ("B1", 36, 55),
        ("B2", 56, 75),
        ("C1", 76, 90),
        ("C2", 91, 100),
    ]

    # Sub-level thresholds
    SUBLEVEL_THRESHOLDS: list[tuple[str, int, int]] = [
        ("A1.1", 0, 8),
        ("A1.2", 9, 16),
        ("A2.1", 17, 25),
        ("A2.2", 26, 35),
        ("B1.1", 36, 45),
        ("B1.2", 46, 55),
        ("B2.1", 56, 65),
        ("B2.2", 66, 75),
        ("C1.1", 76, 82),
        ("C1.2", 83, 90),
        ("C2.1", 91, 95),
        ("C2.2", 96, 100),
    ]

    METRIC_KEYS = [
        "grammar_accuracy",
        "vocabulary_range",
        "fluency",
        "pronunciation",
        "coherence_cohesion",
    ]

    METRIC_MAX = {
        "grammar_accuracy": 25,
        "vocabulary_range": 25,
        "fluency": 25,
        "pronunciation": 15,
        "coherence_cohesion": 10,
    }

    def compute_round_level(self, total_score: int) -> str:
        """Map total score (0-100) to CEFR level."""
        clamped = max(0, min(100, total_score))
        for level, low, high in self.LEVEL_THRESHOLDS:
            if low <= clamped <= high:
                return level
        return "C2"

    def compute_sublevel(self, score: float) -> str:
        """Map score to sublevel like B2.1 or B2.2."""
        rounded = round(score)
        clamped = max(0, min(100, rounded))
        for sublevel, low, high in self.SUBLEVEL_THRESHOLDS:
            if low <= clamped <= high:
                return sublevel
        return "C2.2"

    def compute_final_score(self, round_scores: list[dict[str, Any]]) -> dict[str, Any]:
        """Compute weighted final score across all rounds.

        Each element in round_scores should have keys matching METRIC_KEYS
        plus 'total' and 'cefr_level'.
        """
        num_rounds = len(round_scores)
        if num_rounds == 0:
            return self._empty_final_score()

        # Use the appropriate weights for the number of rounds completed.
        # If fewer than 5 rounds, re-normalize the weights.
        if num_rounds >= 5:
            weights = self.ROUND_WEIGHTS[:5]
        else:
            raw_weights = self.ROUND_WEIGHTS[:num_rounds]
            total_weight = sum(raw_weights)
            weights = [w / total_weight for w in raw_weights]

        # Compute weighted average per metric
        final_metrics: dict[str, float] = {}
        for key in self.METRIC_KEYS:
            weighted_sum = 0.0
            for i, rs in enumerate(round_scores[:len(weights)]):
                weighted_sum += rs.get(key, 0) * weights[i]
            final_metrics[key] = round(weighted_sum, 1)

        # Compute total
        total = sum(final_metrics.values())
        total = round(total, 1)

        cefr_level = self.compute_round_level(round(total))
        cefr_sublevel = self.compute_sublevel(total)

        # Build metric detail objects
        metric_details = {}
        for key in self.METRIC_KEYS:
            max_val = self.METRIC_MAX[key]
            score_val = final_metrics[key]
            metric_details[key] = {
                "score": score_val,
                "max": max_val,
                "percent": round((score_val / max_val) * 100, 1) if max_val > 0 else 0.0,
            }

        metric_details["total"] = total
        metric_details["cefr_level"] = cefr_level
        metric_details["cefr_sublevel"] = cefr_sublevel

        logger.info(
            "Final score computed: total=%.1f, level=%s, sublevel=%s",
            total, cefr_level, cefr_sublevel,
        )
        return metric_details

    def _empty_final_score(self) -> dict[str, Any]:
        metric_details = {}
        for key in self.METRIC_KEYS:
            max_val = self.METRIC_MAX[key]
            metric_details[key] = {"score": 0.0, "max": max_val, "percent": 0.0}
        metric_details["total"] = 0.0
        metric_details["cefr_level"] = "A1"
        metric_details["cefr_sublevel"] = "A1.1"
        return metric_details
