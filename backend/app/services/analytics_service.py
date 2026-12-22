from collections import defaultdict
from datetime import datetime, timedelta, timezone
from typing import Dict, List
from sqlalchemy.orm import Session

from app.db.models import CognitiveMetric
from app.schemas.cognitive import BiweeklyPoint, RadarProfileOut


PHONOLOGY_MODULES = {1, 2, 3}
INHIBITION_MODULES = {4}
ATTENTION_MODULES = {5, 13}
MEMORY_MODULES = {6, 9}
VISUOSPATIAL_MODULES = {7}


def _score_from_metrics(metrics: List[CognitiveMetric], default: float = 50.0) -> float:
    """Calcule un score normalisé 0-100 combinant précision (75%) et rapidité (25%)."""
    if not metrics:
        return default
    accuracy = sum(1 for m in metrics if m.is_correct) / len(metrics)
    avg_rt = sum(m.reaction_time_ms for m in metrics) / len(metrics)
    # Pénalité douce au-delà de 800 ms, plancher à 0
    speed_factor = max(0.0, min(1.0, 1.0 - (avg_rt - 600.0) / 3000.0))
    return round((accuracy * 75.0) + (speed_factor * 25.0), 1)


def compute_radar_profile(db: Session, learner_uuid: str) -> RadarProfileOut:
    """Module 15 : Agrège les métriques par domaine cognitif pour le graphique radar."""
    rows = (
        db.query(CognitiveMetric)
        .filter(CognitiveMetric.learner_uuid == learner_uuid)
        .all()
    )

    by_domain: Dict[str, List[CognitiveMetric]] = defaultdict(list)
    for row in rows:
        if row.module_id in PHONOLOGY_MODULES:
            by_domain["phonology"].append(row)
        elif row.module_id in INHIBITION_MODULES:
            by_domain["inhibition"].append(row)
        elif row.module_id in ATTENTION_MODULES:
            by_domain["attention"].append(row)
        elif row.module_id in MEMORY_MODULES:
            by_domain["memory"].append(row)
        elif row.module_id in VISUOSPATIAL_MODULES:
            by_domain["visuospatial"].append(row)

    avg_rt = round(sum(r.reaction_time_ms for r in rows) / len(rows), 1) if rows else 0.0
    ran_rows = [r for r in rows if r.module_id == 3]
    speed_source = ran_rows if ran_rows else rows
    total_correct = sum(1 for r in speed_source if r.is_correct)
    total_time_min = sum(max(200.0, r.reaction_time_ms) for r in speed_source) / 60000.0
    mclm = round(total_correct / total_time_min, 1) if total_time_min > 0 else 0.0
    bd_mirror_errors = sum(1 for r in rows if r.error_type == "mirror")

    return RadarProfileOut(
        learner_uuid=learner_uuid,
        phonology_score=_score_from_metrics(by_domain["phonology"]),
        working_memory_score=_score_from_metrics(by_domain["memory"]),
        sustained_attention_score=_score_from_metrics(by_domain["attention"]),
        inhibition_score=_score_from_metrics(by_domain["inhibition"]),
        visuospatial_score=_score_from_metrics(by_domain["visuospatial"]),
        avg_reaction_time_ms=avg_rt,
        total_trials=len(rows),
        mclm=mclm,
        bd_mirror_errors=bd_mirror_errors,
    )


def compute_biweekly_longitudinal(db: Session, learner_uuid: str) -> List[BiweeklyPoint]:
    """Module 18 : Regroupe les performances par tranches de 14 jours."""
    rows = (
        db.query(CognitiveMetric)
        .filter(CognitiveMetric.learner_uuid == learner_uuid)
        .order_by(CognitiveMetric.recorded_at.asc())
        .all()
    )
    if not rows:
        return []

    first_dt = rows[0].recorded_at
    if first_dt.tzinfo is None:
        first_dt = first_dt.replace(tzinfo=timezone.utc)

    buckets: Dict[int, List[CognitiveMetric]] = defaultdict(list)
    for r in rows:
        dt = r.recorded_at if r.recorded_at.tzinfo else r.recorded_at.replace(tzinfo=timezone.utc)
        biweek_idx = max(0, (dt - first_dt).days // 14)
        buckets[biweek_idx].append(r)

    points: List[BiweeklyPoint] = []
    for idx in sorted(buckets.keys()):
        items = buckets[idx]
        period_start = (first_dt + timedelta(days=idx * 14)).date().isoformat()
        phon = [m for m in items if m.module_id in PHONOLOGY_MODULES]
        att = [m for m in items if m.module_id in ATTENTION_MODULES]
        inh = [m for m in items if m.module_id in INHIBITION_MODULES]
        avg_rt = round(sum(m.reaction_time_ms for m in items) / len(items), 1)
        points.append(
            BiweeklyPoint(
                period_label=f"S{idx * 2 + 1}-S{idx * 2 + 2}",
                period_start=period_start,
                phonology_score=_score_from_metrics(phon),
                attention_score=_score_from_metrics(att),
                inhibition_score=_score_from_metrics(inh),
                avg_rt_ms=avg_rt,
                trial_count=len(items),
            )
        )
    return points
