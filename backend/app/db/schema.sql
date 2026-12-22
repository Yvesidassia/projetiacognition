-- ============================================================================
-- Schéma de base de données CogniAlpha (PostgreSQL / SQLite compatible)
-- Principe de confidentialité : Séparation stricte entre l'identité (PII)
-- et les métriques cognitives pseudonymisées par UUID v4.
-- ============================================================================

-- 1. TABLE D'IDENTITÉ (Accès restreint formateur uniquement, jamais exportée)
CREATE TABLE IF NOT EXISTS learner_identities (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    learner_uuid VARCHAR(36) NOT NULL UNIQUE,
    full_name VARCHAR(150) NOT NULL,
    center_code VARCHAR(50) NOT NULL,
    preferred_language VARCHAR(10) NOT NULL DEFAULT 'fr',
    age_band VARCHAR(20),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_learner_identities_uuid ON learner_identities(learner_uuid);

-- 2. SESSIONS D'ÉVALUATION OU DE REMÉDIATION (Pseudonymisées)
CREATE TABLE IF NOT EXISTS assessment_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_uuid VARCHAR(36) NOT NULL UNIQUE,
    learner_uuid VARCHAR(36) NOT NULL,
    module_id INTEGER NOT NULL,                -- 1 à 14
    pillar INTEGER NOT NULL,                   -- 1 (Évaluation) ou 2 (Remédiation)
    difficulty_level INTEGER NOT NULL DEFAULT 1,
    started_at TIMESTAMP NOT NULL,
    ended_at TIMESTAMP,
    offline_recorded BOOLEAN NOT NULL DEFAULT 0,
    synced_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_sessions_learner_uuid ON assessment_sessions(learner_uuid);
CREATE INDEX IF NOT EXISTS idx_sessions_module ON assessment_sessions(module_id);

-- 3. MÉTRIQUES COGNITIVES FINES (Essai par essai, latences en ms)
CREATE TABLE IF NOT EXISTS cognitive_metrics (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_uuid VARCHAR(36) NOT NULL,
    learner_uuid VARCHAR(36) NOT NULL,
    module_id INTEGER NOT NULL,
    trial_index INTEGER NOT NULL,
    stimulus_code VARCHAR(100) NOT NULL,       -- ex: "poule_boule", "arrow_left_congruent"
    condition_type VARCHAR(50) NOT NULL,       -- ex: "congruent", "incongruent", "target", "nontarget"
    is_correct BOOLEAN NOT NULL,
    error_type VARCHAR(50),                    -- "omission", "commission", "mirror", "voicing", "none"
    reaction_time_ms REAL NOT NULL,            -- Capture haute précision en ms
    extra_payload_json TEXT,                   -- Détails ASR, angle de rotation, SNR, etc.
    recorded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_metrics_learner_module ON cognitive_metrics(learner_uuid, module_id);
CREATE INDEX IF NOT EXISTS idx_metrics_recorded_at ON cognitive_metrics(recorded_at);

-- 4. ALERTES PRÉCOCES & CLASSIFICATION IA (Module 16)
CREATE TABLE IF NOT EXISTS ai_cognitive_alerts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    learner_uuid VARCHAR(36) NOT NULL,
    dominant_profile VARCHAR(50) NOT NULL,     -- "typical", "dyslexic_risk", "attentional_risk", "mixed_risk"
    severity_level VARCHAR(20) NOT NULL,       -- "low", "moderate", "high"
    confidence_score REAL NOT NULL,
    phonology_score REAL NOT NULL,
    working_memory_score REAL NOT NULL,
    sustained_attention_score REAL NOT NULL,
    inhibition_score REAL NOT NULL,
    rationale_summary TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_alerts_learner ON ai_cognitive_alerts(learner_uuid);

-- 5. PLANS DE REMÉDIATION GÉNÉRÉS PAR L'IA (Module 17)
CREATE TABLE IF NOT EXISTS remediation_plans (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    learner_uuid VARCHAR(36) NOT NULL,
    recommended_session_minutes INTEGER NOT NULL DEFAULT 15,
    priority_modules_json TEXT NOT NULL,       -- Liste JSON des modules prioritaires [8, 13, ...]
    trainer_recommendations TEXT NOT NULL,
    ai_generated_by VARCHAR(50) NOT NULL DEFAULT 'antigravity-sdk',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 6. ÉTAT ADAPTATIF TEMPS RÉEL (Module 20)
CREATE TABLE IF NOT EXISTS adaptive_states (
    learner_uuid VARCHAR(36) PRIMARY KEY,
    current_difficulty INTEGER NOT NULL DEFAULT 1,
    fatigue_index REAL NOT NULL DEFAULT 0.0,   -- 0.0 à 1.0
    recommended_block_minutes INTEGER NOT NULL DEFAULT 10,
    last_accuracy REAL NOT NULL DEFAULT 1.0,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
