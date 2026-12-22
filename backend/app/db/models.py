import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    Integer,
    String,
    Text,
)
from app.db.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class LearnerIdentity(Base):
    """
    Table isolée contenant les données nominatives (PII).
    Aucune relation directe vers les exports recherche ; seul `learner_uuid`
    sert de pseudonyme dans les tables cognitives.
    """
    __tablename__ = "learner_identities"

    id = Column(Integer, primary_key=True, index=True)
    learner_uuid = Column(String(36), unique=True, nullable=False, index=True, default=lambda: str(uuid.uuid4()))
    full_name = Column(String(150), nullable=False)
    center_code = Column(String(50), nullable=False, default="CENTER-01")
    preferred_language = Column(String(10), nullable=False, default="fr")
    age_band = Column(String(20), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utc_now)


class AssessmentSession(Base):
    """Session d'évaluation (Pilier 1) ou de remédiation (Pilier 2), pseudonymisée."""
    __tablename__ = "assessment_sessions"

    id = Column(Integer, primary_key=True, index=True)
    session_uuid = Column(String(36), unique=True, nullable=False, index=True, default=lambda: str(uuid.uuid4()))
    learner_uuid = Column(String(36), nullable=False, index=True)
    module_id = Column(Integer, nullable=False, index=True)
    pillar = Column(Integer, nullable=False)
    difficulty_level = Column(Integer, nullable=False, default=1)
    started_at = Column(DateTime(timezone=True), nullable=False, default=utc_now)
    ended_at = Column(DateTime(timezone=True), nullable=True)
    offline_recorded = Column(Boolean, nullable=False, default=False)
    synced_at = Column(DateTime(timezone=True), nullable=False, default=utc_now)


class CognitiveMetric(Base):
    """Métrique fine par essai (latence en ms, type d'erreur), strictement anonymisée."""
    __tablename__ = "cognitive_metrics"

    id = Column(Integer, primary_key=True, index=True)
    session_uuid = Column(String(36), nullable=False, index=True)
    learner_uuid = Column(String(36), nullable=False, index=True)
    module_id = Column(Integer, nullable=False, index=True)
    trial_index = Column(Integer, nullable=False)
    stimulus_code = Column(String(100), nullable=False)
    condition_type = Column(String(50), nullable=False)
    is_correct = Column(Boolean, nullable=False)
    error_type = Column(String(50), nullable=True)
    reaction_time_ms = Column(Float, nullable=False)
    extra_payload_json = Column(Text, nullable=True)
    recorded_at = Column(DateTime(timezone=True), nullable=False, default=utc_now, index=True)


class AICognitiveAlert(Base):
    """Résultat de classification et alerte précoce (Module 16)."""
    __tablename__ = "ai_cognitive_alerts"

    id = Column(Integer, primary_key=True, index=True)
    learner_uuid = Column(String(36), nullable=False, index=True)
    dominant_profile = Column(String(50), nullable=False)
    severity_level = Column(String(20), nullable=False)
    confidence_score = Column(Float, nullable=False)
    phonology_score = Column(Float, nullable=False)
    working_memory_score = Column(Float, nullable=False)
    sustained_attention_score = Column(Float, nullable=False)
    inhibition_score = Column(Float, nullable=False)
    rationale_summary = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utc_now)


class RemediationPlan(Base):
    """Plan de remédiation personnalisé généré via SDK Antigravity (Module 17)."""
    __tablename__ = "remediation_plans"

    id = Column(Integer, primary_key=True, index=True)
    learner_uuid = Column(String(36), nullable=False, index=True)
    recommended_session_minutes = Column(Integer, nullable=False, default=15)
    priority_modules_json = Column(Text, nullable=False)
    trainer_recommendations = Column(Text, nullable=False)
    ai_generated_by = Column(String(50), nullable=False, default="antigravity-sdk")
    created_at = Column(DateTime(timezone=True), nullable=False, default=utc_now)


class AdaptiveState(Base):
    """État adaptatif dynamique par apprenant (Module 20)."""
    __tablename__ = "adaptive_states"

    learner_uuid = Column(String(36), primary_key=True)
    current_difficulty = Column(Integer, nullable=False, default=1)
    fatigue_index = Column(Float, nullable=False, default=0.0)
    recommended_block_minutes = Column(Integer, nullable=False, default=10)
    last_accuracy = Column(Float, nullable=False, default=1.0)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utc_now)
