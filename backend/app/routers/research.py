from typing import Optional
from fastapi import APIRouter, Depends, Query
from fastapi.responses import Response
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.db.models import CognitiveMetric
from app.services.export_service import export_anonymized_csv

router = APIRouter(prefix="/api/research", tags=["Research Exports (Zero PII)"])


@router.get("/export.csv")
def export_csv(
    learner_uuid: Optional[str] = Query(default=None),
    module_id: Optional[int] = Query(default=None, ge=1, le=14),
    db: Session = Depends(get_db),
):
    """Module 19 : Export CSV anonymisé par UUID pour l'analyse psycholinguistique."""
    csv_content = export_anonymized_csv(db, learner_uuid=learner_uuid, module_id=module_id)
    return Response(
        content=csv_content,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="cognialpha_research_anonymized.csv"'},
    )


@router.get("/export.json")
def export_json(
    learner_uuid: Optional[str] = Query(default=None),
    module_id: Optional[int] = Query(default=None, ge=1, le=14),
    db: Session = Depends(get_db),
):
    """Module 19 : Export JSON anonymisé des essais et latences en ms."""
    query = db.query(CognitiveMetric)
    if learner_uuid:
        query = query.filter(CognitiveMetric.learner_uuid == learner_uuid)
    if module_id is not None:
        query = query.filter(CognitiveMetric.module_id == module_id)
    rows = query.order_by(CognitiveMetric.recorded_at.asc()).all()

    return {
        "anonymized": True,
        "count": len(rows),
        "records": [
            {
                "learner_uuid": r.learner_uuid,
                "session_uuid": r.session_uuid,
                "module_id": r.module_id,
                "trial_index": r.trial_index,
                "stimulus_code": r.stimulus_code,
                "condition_type": r.condition_type,
                "is_correct": r.is_correct,
                "error_type": r.error_type or "none",
                "reaction_time_ms": round(r.reaction_time_ms, 2),
                "recorded_at": r.recorded_at.isoformat() if r.recorded_at else None,
            }
            for r in rows
        ],
    }
