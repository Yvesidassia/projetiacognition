import uuid
from datetime import datetime, timedelta, timezone
from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.db.models import AdaptiveState, AssessmentSession, CognitiveMetric, LearnerIdentity
from app.schemas.cognitive import LearnerCreate, LearnerOut

router = APIRouter(prefix="/api/learners", tags=["Learners (PII Isolated)"])


@router.post("/", response_model=LearnerOut, status_code=201)
def create_learner(payload: LearnerCreate, db: Session = Depends(get_db)):
    """Enregistre un apprenant et lui attribue un UUID anonyme irréversible pour les métriques."""
    learner = LearnerIdentity(
        learner_uuid=str(uuid.uuid4()),
        full_name=payload.full_name,
        center_code=payload.center_code,
        preferred_language=payload.preferred_language,
        age_band=payload.age_band,
    )
    db.add(learner)
    db.add(AdaptiveState(learner_uuid=learner.learner_uuid))
    db.commit()
    db.refresh(learner)
    return learner


@router.get("/", response_model=List[LearnerOut])
def list_learners(db: Session = Depends(get_db)):
    """Liste les apprenants pour le tableau de bord formateur."""
    return db.query(LearnerIdentity).order_by(LearnerIdentity.created_at.desc()).all()


@router.get("/{learner_uuid}", response_model=LearnerOut)
def get_learner(learner_uuid: str, db: Session = Depends(get_db)):
    learner = (
        db.query(LearnerIdentity)
        .filter(LearnerIdentity.learner_uuid == learner_uuid)
        .first()
    )
    if not learner:
        raise HTTPException(status_code=404, detail="Apprenant introuvable")
    return learner


@router.post("/demo-seed", response_model=LearnerOut, status_code=201)
def seed_demo_learner(db: Session = Depends(get_db)):
    """Crée un apprenant de démonstration avec 4 semaines de métriques cognitives."""
    l_uuid = str(uuid.uuid4())
    learner = LearnerIdentity(
        learner_uuid=l_uuid,
        full_name="Moussa Traoré (Démo)",
        center_code="CENTRE-01",
        preferred_language="fr",
        age_band="25-34",
    )
    db.add(learner)
    db.add(AdaptiveState(learner_uuid=l_uuid))

    now = datetime.now(timezone.utc)
    # 3 périodes bi-hebdomadaires (S1-S2, S3-S4, S5-S6)
    periods = [
        (28, 0.55, 1680.0),
        (14, 0.68, 1420.0),
        (1, 0.78, 1180.0),
    ]
    for p_idx, (days_ago, acc, base_rt) in enumerate(periods):
        dt = now - timedelta(days=days_ago)
        for mod_id in (1, 4, 5, 6, 7):
            s_uuid = str(uuid.uuid4())
            db.add(
                AssessmentSession(
                    session_uuid=s_uuid,
                    learner_uuid=l_uuid,
                    module_id=mod_id,
                    pillar=1,
                    difficulty_level=1 + (p_idx // 2),
                    started_at=dt,
                    ended_at=dt + timedelta(minutes=6),
                    offline_recorded=False,
                )
            )
            for t in range(4):
                is_ok = (t / 4.0) < acc
                db.add(
                    CognitiveMetric(
                        session_uuid=s_uuid,
                        learner_uuid=l_uuid,
                        module_id=mod_id,
                        trial_index=t,
                        stimulus_code=f"demo_m{mod_id}_t{t}",
                        condition_type="incongruent" if mod_id == 4 and t % 2 == 1 else "standard",
                        is_correct=is_ok,
                        error_type="none" if is_ok else ("voicing" if mod_id == 1 else "commission"),
                        reaction_time_ms=base_rt + (t * 95),
                        recorded_at=dt,
                    )
                )

    db.commit()
    db.refresh(learner)
    return learner
