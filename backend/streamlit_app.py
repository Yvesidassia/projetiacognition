"""
Tableau de bord Python Streamlit (Liaison Détection -> Tableau de bord IA -> Fiches).
Lancement : streamlit run backend/streamlit_app.py
"""
import asyncio
import json
import streamlit as st
from app.db.database import SessionLocal
from app.db.models import LearnerIdentity
from app.services.analytics_service import compute_radar_profile
from app.services.antigravity_ai import classify_and_alert, generate_remediation_plan
from app.services.export_service import export_anonymized_csv

st.set_page_config(page_title="CogniAlpha — Pilotage IA Streamlit", layout="wide")
st.title("CogniAlpha — Liaison Détection → Tableau de bord IA → Fiches")

db = SessionLocal()
try:
    learners = db.query(LearnerIdentity).order_by(LearnerIdentity.created_at.desc()).all()
    if not learners:
        st.info("Aucun apprenant enregistré dans la base SQLite.")
    else:
        selected = st.selectbox(
            "Apprenant (pseudonymisé par UUID)",
            options=learners,
            format_func=lambda x: f"{x.full_name} ({x.learner_uuid[:8]}...)",
        )
        radar = compute_radar_profile(db, selected.learner_uuid)

        c1, c2, c3, c4 = st.columns(4)
        c1.metric("Phonologie", f"{radar.phonology_score}/100")
        c2.metric("Attention soutenue", f"{radar.sustained_attention_score}/100")
        c3.metric("MCLM", f"{radar.mclm} items/min")
        c4.metric("Confusions b/d & miroir", radar.bd_mirror_errors)

        if st.button("Générer Classification & Fiche de Remédiation IA"):
            alert = asyncio.run(classify_and_alert(db, selected.learner_uuid))
            plan = asyncio.run(generate_remediation_plan(db, selected.learner_uuid))
            st.warning(f"Profil détecté : {alert.dominant_profile} (Sévérité : {alert.severity_level}) — {alert.rationale_summary}")
            st.success(f"Fiche IA ({plan.recommended_session_minutes} min) — Modules {json.loads(plan.priority_modules_json)} : {plan.trainer_recommendations}")

        csv_data = export_anonymized_csv(db, learner_uuid=selected.learner_uuid)
        st.download_button("Exporter CSV Anonymisé", data=csv_data, file_name="cognialpha_streamlit_export.csv", mime="text/csv")
finally:
    db.close()
