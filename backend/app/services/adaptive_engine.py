from sqlalchemy.orm import Session

from app.db.models import AdaptiveState, utc_now
from app.schemas.cognitive import AdaptiveDecisionOut, AdaptiveFeedbackIn


def evaluate_adaptive_step(db: Session, payload: AdaptiveFeedbackIn) -> AdaptiveDecisionOut:
    """
    Module 20 : Moteur de règles dynamique ajustant en temps réel la difficulté
    et le rythme selon la fatigue (variabilité du TR + durée) et le taux de réussite.
    """
    state = (
        db.query(AdaptiveState)
        .filter(AdaptiveState.learner_uuid == payload.learner_uuid)
        .first()
    )
    if not state:
        state = AdaptiveState(learner_uuid=payload.learner_uuid)
        db.add(state)

    # Calcul de l'indice de fatigue (0.0 à 1.0)
    time_fatigue = min(1.0, payload.session_elapsed_minutes / 20.0)
    rt_fatigue = min(1.0, payload.rt_variability_ms / 800.0)
    error_fatigue = max(0.0, 1.0 - payload.recent_accuracy)
    fatigue_index = round(min(1.0, 0.4 * time_fatigue + 0.35 * rt_fatigue + 0.25 * error_fatigue), 2)

    next_diff = state.current_difficulty
    reason_code = "maintain_pace"
    should_take_break = False
    pacing_multiplier = 1.0
    block_minutes = 10

    if fatigue_index >= 0.72:
        should_take_break = True
        next_diff = max(1, state.current_difficulty - 1)
        pacing_multiplier = 1.25  # Ralentit la présentation des stimuli
        block_minutes = 5
        reason_code = "high_fatigue_break_recommended"
    elif payload.recent_accuracy >= 0.85 and payload.recent_avg_rt_ms < 1400.0 and fatigue_index < 0.5:
        next_diff = min(5, state.current_difficulty + 1)
        pacing_multiplier = 0.90
        block_minutes = 15
        reason_code = "mastery_level_up"
    elif payload.recent_accuracy < 0.55:
        next_diff = max(1, state.current_difficulty - 1)
        pacing_multiplier = 1.20
        block_minutes = 10
        reason_code = "support_level_down"

    state.current_difficulty = next_diff
    state.fatigue_index = fatigue_index
    state.recommended_block_minutes = block_minutes
    state.last_accuracy = payload.recent_accuracy
    state.updated_at = utc_now()
    db.commit()

    return AdaptiveDecisionOut(
        learner_uuid=payload.learner_uuid,
        next_difficulty=next_diff,
        fatigue_index=fatigue_index,
        recommended_block_minutes=block_minutes,
        should_take_break=should_take_break,
        pacing_multiplier=pacing_multiplier,
        reason_code=reason_code,
    )
