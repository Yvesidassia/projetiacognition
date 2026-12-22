import json
import os
from typing import Any, Dict, List, Tuple
from sqlalchemy.orm import Session

from app.config import settings
from app.db.models import AICognitiveAlert, CognitiveMetric, RemediationPlan
from app.services.analytics_service import compute_radar_profile

try:
    from google.antigravity import Agent, LocalAgentConfig
    ANTIGRAVITY_AVAILABLE = True
except ImportError:
    ANTIGRAVITY_AVAILABLE = False


def _deterministic_classification(
    phonology: float,
    memory: float,
    attention: float,
    inhibition: float,
    avg_rt_ms: float,
) -> Tuple[str, str, float, str]:
    """
    Moteur neuropsychologique déterministe (baseline & fallback hors-ligne).
    Croise les scores par domaine et les latences pour détecter les profils.
    """
    dys_signal = (phonology < 60.0) or (phonology < 68.0 and avg_rt_ms > 1500.0)
    att_signal = (attention < 60.0) or (inhibition < 60.0)

    if dys_signal and att_signal:
        profile = "mixed_risk"
        severity = "high" if (phonology < 45.0 or attention < 45.0) else "moderate"
        confidence = 0.86
        rationale = (
            f"Profil mixte détecté : fragilité phonologique ({phonology}/100, latence moy. {avg_rt_ms} ms) "
            f"combinée à un déficit d'attention/inhibition ({attention}/100, {inhibition}/100)."
        )
    elif dys_signal:
        profile = "dyslexic_risk"
        severity = "high" if phonology < 45.0 else "moderate"
        confidence = 0.84
        rationale = (
            f"Profil à dominante phonologique/dyslexique : score phonologique à {phonology}/100 "
            f"avec latence moyenne de {avg_rt_ms} ms."
        )
    elif att_signal:
        profile = "attentional_risk"
        severity = "high" if (attention < 45.0 or inhibition < 45.0) else "moderate"
        confidence = 0.82
        rationale = (
            f"Profil à dominante attentionnelle/exécutive : attention soutenue {attention}/100, "
            f"inhibition {inhibition}/100."
        )
    else:
        profile = "typical"
        severity = "low"
        confidence = 0.88
        rationale = (
            f"Profil cognitif équilibré : phonologie ({phonology}), mémoire ({memory}), "
            f"attention ({attention}), inhibition ({inhibition})."
        )

    return profile, severity, confidence, rationale


def _deterministic_remediation(profile: str, severity: str) -> Tuple[int, List[int], str]:
    """Génère un plan pédagogique structuré selon le profil cognitif."""
    if profile == "dyslexic_risk":
        return (
            15,
            [8, 11, 12],
            "Privilégier des séances de 15 minutes. Renforcer la discrimination auditive et la fusion "
            "syllabique multisensorielle (Module 8) ainsi que la graphomotricité guidée (Module 11) "
            "avant d'introduire le décodage alphabétique formel.",
        )
    if profile == "attentional_risk":
        return (
            10,
            [10, 13, 14],
            "Fractionner l'apprentissage en blocs courts de 10 minutes avec le minuteur visuel "
            "(Module 10). Travailler le filtrage des distracteurs en milieu bruyant (Module 13) "
            "et découper les consignes en micro-étapes (Module 14).",
        )
    if profile == "mixed_risk":
        return (
            10,
            [10, 8, 14, 13],
            "Alerte prioritaire (profil mixte) : séances courtes de 10 minutes avec pauses fréquentes. "
            "Combiner la fusion syllabique multisensorielle (Module 8) et le compagnon de reformulation "
            "de consignes (Module 14) sous minuteur visuel (Module 10).",
        )
    return (
        20,
        [9, 12],
        "Progression régulière. Poursuivre l'enrichissement lexical personnalisé (Module 12) "
        "et la structuration narrative séquentielle (Module 9) par blocs de 20 minutes.",
    )


async def _run_antigravity_agent(system_prompt: str, user_prompt: str) -> str:
    """Appelle le SDK Python Antigravity si disponible et configuré."""
    if not ANTIGRAVITY_AVAILABLE or not (settings.GEMINI_API_KEY or os.environ.get("GEMINI_API_KEY")):
        return ""

    if settings.GEMINI_API_KEY and not os.environ.get("GEMINI_API_KEY"):
        os.environ["GEMINI_API_KEY"] = settings.GEMINI_API_KEY

    config = LocalAgentConfig(system_instructions=system_prompt)
    chunks: List[str] = []
    async with Agent(config) as agent:
        response = await agent.chat(user_prompt)
        async for token in response:
            chunks.append(token)
    return "".join(chunks).strip()


async def classify_and_alert(db: Session, learner_uuid: str) -> AICognitiveAlert:
    """
    Module 16 : Croise latences et taux d'erreur pour identifier un profil
    (dyslexic_risk, attentional_risk, mixed_risk, typical) et lever une alerte.
    """
    radar = compute_radar_profile(db, learner_uuid)
    metrics = (
        db.query(CognitiveMetric)
        .filter(CognitiveMetric.learner_uuid == learner_uuid)
        .all()
    )

    omissions = sum(1 for m in metrics if m.error_type == "omission")
    commissions = sum(1 for m in metrics if m.error_type == "commission")
    mirror_errors = sum(1 for m in metrics if m.error_type == "mirror")

    profile, severity, confidence, rationale = _deterministic_classification(
        radar.phonology_score,
        radar.working_memory_score,
        radar.sustained_attention_score,
        radar.inhibition_score,
        radar.avg_reaction_time_ms,
    )

    # Enrichissement optionnel via SDK Python Antigravity
    ai_prompt = (
        "Analyse ces métriques cognitives anonymisées d'un adulte non-lecteur et retourne "
        "uniquement un JSON valide avec les clés: dominant_profile (typical|dyslexic_risk|"
        "attentional_risk|mixed_risk), severity_level (low|moderate|high), confidence_score (0-1), "
        "rationale_summary (2 phrases max en français).\n"
        f"Données: {json.dumps({'radar': radar.model_dump(), 'omissions': omissions, 'commissions': commissions, 'mirror_errors': mirror_errors})}"
    )
    try:
        raw_ai = await _run_antigravity_agent(
            "Tu es un neuropsychologue clinicien et orthophoniste expert en dépistage pré-lecteur.",
            ai_prompt,
        )
        if raw_ai:
            cleaned = raw_ai.strip().removeprefix("```json").removesuffix("```").strip()
            parsed: Dict[str, Any] = json.loads(cleaned)
            profile = parsed.get("dominant_profile", profile)
            severity = parsed.get("severity_level", severity)
            confidence = float(parsed.get("confidence_score", confidence))
            rationale = parsed.get("rationale_summary", rationale)
    except Exception:
        # Fallback transparent vers le modèle déterministe
        pass

    alert = AICognitiveAlert(
        learner_uuid=learner_uuid,
        dominant_profile=profile,
        severity_level=severity,
        confidence_score=round(confidence, 2),
        phonology_score=radar.phonology_score,
        working_memory_score=radar.working_memory_score,
        sustained_attention_score=radar.sustained_attention_score,
        inhibition_score=radar.inhibition_score,
        rationale_summary=rationale,
    )
    db.add(alert)
    db.commit()
    db.refresh(alert)
    return alert


async def generate_remediation_plan(db: Session, learner_uuid: str) -> RemediationPlan:
    """
    Module 17 : Agent IA traduisant le bilan cognitif en recommandations concrètes
    pour le formateur (durée de séance, modules prioritaires).
    """
    latest_alert = (
        db.query(AICognitiveAlert)
        .filter(AICognitiveAlert.learner_uuid == learner_uuid)
        .order_by(AICognitiveAlert.created_at.desc())
        .first()
    )
    if not latest_alert:
        latest_alert = await classify_and_alert(db, learner_uuid)

    session_min, priority_mods, recs = _deterministic_remediation(
        latest_alert.dominant_profile, latest_alert.severity_level
    )
    engine_label = "neuro-rules-fallback"

    ai_prompt = (
        "À partir de ce bilan cognitif anonymisé, génère un plan de remédiation concret pour "
        "un formateur d'adultes non-lecteurs. Réponds uniquement en JSON avec les clés: "
        "recommended_session_minutes (int: 10, 15 ou 20), priority_modules (liste d'entiers parmi 8..14), "
        "trainer_recommendations (texte clair et actionnable en français).\n"
        f"Bilan: profile={latest_alert.dominant_profile}, severity={latest_alert.severity_level}, "
        f"phonology={latest_alert.phonology_score}, memory={latest_alert.working_memory_score}, "
        f"attention={latest_alert.sustained_attention_score}, inhibition={latest_alert.inhibition_score}."
    )
    try:
        raw_ai = await _run_antigravity_agent(
            "Tu es un ingénieur pédagogique expert en alphabétisation multisensorielle.",
            ai_prompt,
        )
        if raw_ai:
            cleaned = raw_ai.strip().removeprefix("```json").removesuffix("```").strip()
            parsed = json.loads(cleaned)
            session_min = int(parsed.get("recommended_session_minutes", session_min))
            priority_mods = [int(x) for x in parsed.get("priority_modules", priority_mods)]
            recs = str(parsed.get("trainer_recommendations", recs))
            engine_label = "antigravity-sdk"
    except Exception:
        pass

    plan = RemediationPlan(
        learner_uuid=learner_uuid,
        recommended_session_minutes=session_min,
        priority_modules_json=json.dumps(priority_mods),
        trainer_recommendations=recs,
        ai_generated_by=engine_label,
    )
    db.add(plan)
    db.commit()
    db.refresh(plan)
    return plan
