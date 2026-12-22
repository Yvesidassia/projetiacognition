import csv
import io
from typing import Optional
from sqlalchemy.orm import Session

from app.db.models import CognitiveMetric


def export_anonymized_csv(
    db: Session,
    learner_uuid: Optional[str] = None,
    module_id: Optional[int] = None,
) -> str:
    """
    Module 19 : Export CSV strictement anonymisé (aucune donnée nominative).
    Prêt pour l'analyse psycholinguistique / neurolinguistique (R, Python, SPSS).
    """
    query = db.query(CognitiveMetric)
    if learner_uuid:
        query = query.filter(CognitiveMetric.learner_uuid == learner_uuid)
    if module_id is not None:
        query = query.filter(CognitiveMetric.module_id == module_id)

    rows = query.order_by(CognitiveMetric.recorded_at.asc()).all()

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "learner_uuid",
        "session_uuid",
        "module_id",
        "trial_index",
        "stimulus_code",
        "condition_type",
        "is_correct",
        "error_type",
        "reaction_time_ms",
        "recorded_at",
    ])

    for r in rows:
        writer.writerow([
            r.learner_uuid,
            r.session_uuid,
            r.module_id,
            r.trial_index,
            r.stimulus_code,
            r.condition_type,
            int(bool(r.is_correct)),
            r.error_type or "none",
            round(r.reaction_time_ms, 2),
            r.recorded_at.isoformat() if r.recorded_at else "",
        ])

    return output.getvalue()
