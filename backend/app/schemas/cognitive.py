from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class LearnerCreate(BaseModel):
    full_name: str = Field(..., min_length=1, max_length=150)
    center_code: str = Field(default="CENTER-01", max_length=50)
    preferred_language: str = Field(default="fr", max_length=10)
    age_band: Optional[str] = None


class LearnerOut(BaseModel):
    learner_uuid: str
    full_name: str
    center_code: str
    preferred_language: str
    age_band: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class TrialMetricIn(BaseModel):
    trial_index: int = Field(..., ge=0)
    stimulus_code: str
    condition_type: str
    is_correct: bool
    error_type: Optional[str] = None
    reaction_time_ms: float = Field(..., ge=0.0)
    extra_payload: Optional[Dict[str, Any]] = None
    recorded_at: Optional[datetime] = None


class SessionIngestIn(BaseModel):
    session_uuid: Optional[str] = None
    learner_uuid: str
    module_id: int = Field(..., ge=1, le=14)
    pillar: int = Field(..., ge=1, le=2)
    difficulty_level: int = Field(default=1, ge=1, le=5)
    started_at: datetime
    ended_at: Optional[datetime] = None
    offline_recorded: bool = False
    trials: List[TrialMetricIn] = Field(default_factory=list)


class BatchSyncIn(BaseModel):
    sessions: List[SessionIngestIn]


class RadarProfileOut(BaseModel):
    learner_uuid: str
    phonology_score: float
    working_memory_score: float
    sustained_attention_score: float
    inhibition_score: float
    visuospatial_score: float
    avg_reaction_time_ms: float
    total_trials: int
    mclm: float = 0.0
    bd_mirror_errors: int = 0


class CognitiveAlertOut(BaseModel):
    learner_uuid: str
    dominant_profile: str
    severity_level: str
    confidence_score: float
    phonology_score: float
    working_memory_score: float
    sustained_attention_score: float
    inhibition_score: float
    rationale_summary: str
    created_at: datetime


class RemediationPlanOut(BaseModel):
    learner_uuid: str
    recommended_session_minutes: int
    priority_modules: List[int]
    trainer_recommendations: str
    ai_generated_by: str
    created_at: datetime


class BiweeklyPoint(BaseModel):
    period_label: str
    period_start: str
    phonology_score: float
    attention_score: float
    inhibition_score: float
    avg_rt_ms: float
    trial_count: int


class LongitudinalOut(BaseModel):
    learner_uuid: str
    points: List[BiweeklyPoint]


class AdaptiveFeedbackIn(BaseModel):
    learner_uuid: str
    recent_accuracy: float = Field(..., ge=0.0, le=1.0)
    recent_avg_rt_ms: float = Field(..., ge=0.0)
    rt_variability_ms: float = Field(default=0.0, ge=0.0)
    session_elapsed_minutes: float = Field(default=0.0, ge=0.0)


class AdaptiveDecisionOut(BaseModel):
    learner_uuid: str
    next_difficulty: int
    fatigue_index: float
    recommended_block_minutes: int
    should_take_break: bool
    pacing_multiplier: float
    reason_code: str
