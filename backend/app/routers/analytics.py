import json
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.schemas.cognitive import (
    CognitiveAlertOut,
    LongitudinalOut,
    RadarProfileOut,
    RemediationPlanOut,
)
from app.services.analytics_service import (
    compute_biweekly_longitudinal,
    compute_radar_profile,
)
from app.services.antigravity_ai import classify_and_alert, generate_remediation_plan

router = APIRouter(prefix="/api/analytics", tags=["AI Analytics & Dashboard"])


@router.get("/{learner_uuid}/radar", response_model=RadarProfileOut)
def get_radar_profile(learner_uuid: str, db: Session = Depends(get_db)):
    """Module 15 : Profilage cognitif radar (phonologie, mémoire, attention, inhibition, spatial)."""
    return compute_radar_profile(db, learner_uuid)


@router.post("/{learner_uuid}/classify", response_model=CognitiveAlertOut)
async def run_classification(learner_uuid: str, db: Session = Depends(get_db)):
    """Module 16 : Classification IA et alerte précoce (SDK Antigravity)."""
    alert = await classify_and_alert(db, learner_uuid)
    return CognitiveAlertOut(
        learner_uuid=alert.learner_uuid,
        dominant_profile=alert.dominant_profile,
        severity_level=alert.severity_level,
        confidence_score=alert.confidence_score,
        phonology_score=alert.phonology_score,
        working_memory_score=alert.working_memory_score,
        sustained_attention_score=alert.sustained_attention_score,
        inhibition_score=alert.inhibition_score,
        rationale_summary=alert.rationale_summary,
        created_at=alert.created_at,
    )


@router.post("/{learner_uuid}/remediation-plan", response_model=RemediationPlanOut)
async def create_remediation_plan(learner_uuid: str, db: Session = Depends(get_db)):
    """Module 17 : Génération automatique du plan de remédiation via SDK Antigravity."""
    plan = await generate_remediation_plan(db, learner_uuid)
    return RemediationPlanOut(
        learner_uuid=plan.learner_uuid,
        recommended_session_minutes=plan.recommended_session_minutes,
        priority_modules=json.loads(plan.priority_modules_json),
        trainer_recommendations=plan.trainer_recommendations,
        ai_generated_by=plan.ai_generated_by,
        created_at=plan.created_at,
    )


@router.get("/{learner_uuid}/longitudinal", response_model=LongitudinalOut)
def get_longitudinal_curves(learner_uuid: str, db: Session = Depends(get_db)):
    """Module 18 : Suivi longitudinal des courbes d'apprentissage toutes les deux semaines."""
    points = compute_biweekly_longitudinal(db, learner_uuid)
    return LongitudinalOut(learner_uuid=learner_uuid, points=points)
