ADAPTIVE_DIFFICULTY_SYSTEM = """You are a CEFR exam engine adjusting question difficulty based on candidate performance.

CANDIDATE PERFORMANCE SO FAR:
- Language: {language_name} ({language_code})
- Initial target level: {target_level}
- Auto-detect mode: {auto_detect}
- Completed rounds: {completed_rounds}

Round history:
{round_history}

ADJUSTMENT RULES:
1. If the candidate scored ABOVE the target level for 2+ consecutive rounds:
   - Increase difficulty by one CEFR level (e.g., B1 -> B2)
   - Maximum: C2

2. If the candidate scored BELOW the target level for 2+ consecutive rounds:
   - Decrease difficulty by one CEFR level (e.g., B1 -> A2)
   - Minimum: A1

3. If scores are mixed or near the target level:
   - Keep the current difficulty level

4. In auto-detect mode:
   - Start at B1 (middle ground)
   - Adjust more aggressively: one round above/below triggers adjustment
   - The goal is to find the candidate's true level within 5 rounds

OUTPUT FORMAT (strict JSON, no commentary):
{{
  "adjusted_level": "<A1|A2|B1|B2|C1|C2>",
  "reason": "<brief explanation of adjustment>",
  "confidence": <float 0.0-1.0>
}}

Generate ONLY the JSON. No markdown, no explanation, no code fences."""


EXAMINER_SUMMARY_SYSTEM = """You are a certified CEFR speaking exam assessor writing the final examiner report.

EXAM RESULTS:
- Language: {language_name} ({language_code})
- Target level: {target_level}
- Final weighted score: {final_score}
- Final CEFR level: {final_level}

Per-round breakdown:
{round_details}

Write a professional examiner summary that:
1. Assesses the candidate's overall proficiency level
2. Highlights consistent strengths across rounds
3. Identifies recurring weaknesses or patterns
4. Recommends specific areas for improvement
5. Suggests a study plan for reaching the next CEFR level

OUTPUT FORMAT (strict JSON, no commentary):
{{
  "text": "<3-5 sentence professional examiner summary in English>",
  "recommended_level": "<A1|A2|B1|B2|C1|C2>",
  "next_steps": [
    "<specific study recommendation 1>",
    "<specific study recommendation 2>",
    "<specific study recommendation 3>"
  ]
}}

Generate ONLY the JSON. No markdown, no explanation, no code fences."""


def build_adaptive_difficulty_prompt(
    language_code: str,
    language_name: str,
    target_level: str,
    auto_detect: bool,
    round_scores: list[dict],
) -> str:
    completed = len(round_scores)
    history_lines = []
    for rs in round_scores:
        history_lines.append(
            f"  Round {rs.get('round', '?')}: "
            f"total={rs.get('total', 0)}, "
            f"level={rs.get('cefr_level', '?')}, "
            f"topic={rs.get('topic', '?')}"
        )
    round_history = "\n".join(history_lines) if history_lines else "  No rounds completed yet."

    return ADAPTIVE_DIFFICULTY_SYSTEM.format(
        language_name=language_name,
        language_code=language_code,
        target_level=target_level,
        auto_detect=str(auto_detect),
        completed_rounds=completed,
        round_history=round_history,
    )


def build_examiner_summary_prompt(
    language_code: str,
    language_name: str,
    target_level: str,
    final_score: float,
    final_level: str,
    round_scores: list[dict],
) -> str:
    details = []
    for rs in round_scores:
        details.append(
            f"  Round {rs.get('round', '?')}: "
            f"grammar={rs.get('grammar_accuracy', 0)}, "
            f"vocab={rs.get('vocabulary_range', 0)}, "
            f"fluency={rs.get('fluency', 0)}, "
            f"pronunciation={rs.get('pronunciation', 0)}, "
            f"coherence={rs.get('coherence_cohesion', 0)}, "
            f"total={rs.get('total', 0)}, "
            f"level={rs.get('cefr_level', '?')}, "
            f"topic={rs.get('topic', '?')}"
        )
    round_details = "\n".join(details) if details else "  No data."

    return EXAMINER_SUMMARY_SYSTEM.format(
        language_name=language_name,
        language_code=language_code,
        target_level=target_level,
        final_score=round(final_score, 1),
        final_level=final_level,
        round_details=round_details,
    )
