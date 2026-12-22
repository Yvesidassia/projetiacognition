import json
import uuid
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.db.models import AssessmentSession, CognitiveMetric, utc_now
from app.schemas.cognitive import (
    AdaptiveDecisionOut,
    AdaptiveFeedbackIn,
    BatchSyncIn,
    SessionIngestIn,
)
from app.services.adaptive_engine import evaluate_adaptive_step

router = APIRouter(prefix="/api/metrics", tags=["Metrics & Offline Sync"])


def _persist_session(db: Session, payload: SessionIngestIn) -> str:
    sess_uuid = payload.session_uuid or str(uuid.uuid4())
    existing = (
        db.query(AssessmentSession)
        .filter(AssessmentSession.session_uuid == sess_uuid)
        .first()
    )
    if existing:
        return sess_uuid

    session_row = AssessmentSession(
        session_uuid=sess_uuid,
        learner_uuid=payload.learner_uuid,
        module_id=payload.module_id,
        pillar=payload.pillar,
        difficulty_level=payload.difficulty_level,
        started_at=payload.started_at,
        ended_at=payload.ended_at or utc_now(),
        offline_recorded=payload.offline_recorded,
    )
    db.add(session_row)

    for trial in payload.trials:
        db.add(
            CognitiveMetric(
                session_uuid=sess_uuid,
                learner_uuid=payload.learner_uuid,
                module_id=payload.module_id,
                trial_index=trial.trial_index,
                stimulus_code=trial.stimulus_code,
                condition_type=trial.condition_type,
                is_correct=trial.is_correct,
                error_type=trial.error_type,
                reaction_time_ms=trial.reaction_time_ms,
                extra_payload_json=json.dumps(trial.extra_payload) if trial.extra_payload else None,
                recorded_at=trial.recorded_at or utc_now(),
            )
        )
    return sess_uuid


@router.post("/sessions", status_code=201)
def ingest_session(payload: SessionIngestIn, db: Session = Depends(get_db)):
    """Ingestion directe d'une session d'évaluation ou de remédiation."""
    sess_uuid = _persist_session(db, payload)
    db.commit()
    return {"status": "ingested", "session_uuid": sess_uuid, "trials_count": len(payload.trials)}


@router.post("/sync-batch", status_code=201)
def sync_offline_batch(payload: BatchSyncIn, db: Session = Depends(get_db)):
    """Synchronisation différée idempotente des sessions enregistrées hors-ligne."""
    synced_uuids = [_persist_session(db, s) for s in payload.sessions]
    db.commit()
    return {"status": "synced", "sessions_count": len(synced_uuids), "session_uuids": synced_uuids}


@router.post("/adaptive-step", response_model=AdaptiveDecisionOut)
def adaptive_step(payload: AdaptiveFeedbackIn, db: Session = Depends(get_db)):
    """Module 20 : Calcule en temps réel la difficulté et le rythme adaptés."""
    return evaluate_adaptive_step(db, payload)
