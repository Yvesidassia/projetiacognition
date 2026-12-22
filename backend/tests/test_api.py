from datetime import datetime, timedelta, timezone
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.db.database import Base, get_db
from app.main import app

SQLALCHEMY_DATABASE_URL = "sqlite:///./test_cognialpha.db"
engine = create_engine(SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db
client = TestClient(app)


def setup_module(module):
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)


def test_end_to_end_cognitive_pipeline():
    # 1. Enregistrement apprenant avec pseudonymisation UUID
    resp = client.post(
        "/api/learners/",
        json={"full_name": "Aminata Koné", "center_code": "ABJ-01", "preferred_language": "fr"},
    )
    assert resp.status_code == 201
    learner_uuid = resp.json()["learner_uuid"]
    assert len(learner_uuid) == 36

    # 2. Synchronisation hors-ligne batch (Modules 1, 4, 5)
    now = datetime.now(timezone.utc)
    batch_payload = {
        "sessions": [
            {
                "learner_uuid": learner_uuid,
                "module_id": 1,
                "pillar": 1,
                "difficulty_level": 1,
                "started_at": (now - timedelta(minutes=10)).isoformat(),
                "offline_recorded": True,
                "trials": [
                    {
                        "trial_index": 0,
                        "stimulus_code": "poule_boule",
                        "condition_type": "minimal_pair",
                        "is_correct": False,
                        "error_type": "voicing",
                        "reaction_time_ms": 1850.0,
                    },
                    {
                        "trial_index": 1,
                        "stimulus_code": "pain_bain",
                        "condition_type": "minimal_pair",
                        "is_correct": True,
                        "error_type": "none",
                        "reaction_time_ms": 1220.0,
                    },
                ],
            },
            {
                "learner_uuid": learner_uuid,
                "module_id": 4,
                "pillar": 1,
                "difficulty_level": 1,
                "started_at": (now - timedelta(minutes=5)).isoformat(),
                "offline_recorded": True,
                "trials": [
                    {
                        "trial_index": 0,
                        "stimulus_code": "left_audio_right_arrow",
                        "condition_type": "incongruent",
                        "is_correct": False,
                        "error_type": "commission",
                        "reaction_time_ms": 1450.0,
                    }
                ],
            },
        ]
    }
    sync_resp = client.post("/api/metrics/sync-batch", json=batch_payload)
    assert sync_resp.status_code == 201
    assert sync_resp.json()["sessions_count"] == 2

    # 3. Profil radar (Module 15)
    radar_resp = client.get(f"/api/analytics/{learner_uuid}/radar")
    assert radar_resp.status_code == 200
    assert radar_resp.json()["total_trials"] == 3

    # 4. Classification & Alerte (Module 16)
    alert_resp = client.post(f"/api/analytics/{learner_uuid}/classify")
    assert alert_resp.status_code == 200
    assert alert_resp.json()["dominant_profile"] in {
        "typical",
        "dyslexic_risk",
        "attentional_risk",
        "mixed_risk",
    }

    # 5. Plan de remédiation (Module 17)
    plan_resp = client.post(f"/api/analytics/{learner_uuid}/remediation-plan")
    assert plan_resp.status_code == 200
    assert len(plan_resp.json()["priority_modules"]) >= 1

    # 6. Moteur adaptatif (Module 20)
    adapt_resp = client.post(
        "/api/metrics/adaptive-step",
        json={
            "learner_uuid": learner_uuid,
            "recent_accuracy": 0.5,
            "recent_avg_rt_ms": 1700.0,
            "rt_variability_ms": 650.0,
            "session_elapsed_minutes": 16.0,
        },
    )
    assert adapt_resp.status_code == 200
    assert "next_difficulty" in adapt_resp.json()

    # 7. Export CSV anonymisé (Module 19) - Vérifier absence du nom réel
    csv_resp = client.get("/api/research/export.csv")
    assert csv_resp.status_code == 200
    assert learner_uuid in csv_resp.text
    assert "Aminata" not in csv_resp.text
