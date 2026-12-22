# CogniAlpha — Écosystème d'Évaluation Cognitive, Remédiation Multisensorielle & Pilotage IA

Écosystème numérique **100 % « Zéro Texte » côté apprenant** conçu pour le dépistage cognitif et phonologique des adultes non-lecteurs, la remédiation multisensorielle et l'analyse prédictive par IA (FastAPI + SDK Python Antigravity).

## Arborescence complète du projet

```text
OUTIL IA/
├── README.md
├── backend/
│   ├── requirements.txt
│   ├── .env.example
│   └── app/
│       ├── __init__.py
│       ├── main.py                      # Point d'entrée FastAPI + CORS + Lifespan
│       ├── config.py                    # Configuration (DB, Antigravity SDK, seuils)
│       ├── db/
│       │   ├── __init__.py
│       │   ├── schema.sql               # Schéma SQL pur (PostgreSQL / SQLite)
│       │   ├── database.py              # Moteur SQLAlchemy & SessionLocal
│       │   └── models.py                # Modèles ORM (séparation PII / UUID)
│       ├── schemas/
│       │   ├── __init__.py
│       │   └── cognitive.py             # Schémas Pydantic (ingestion, radar, export)
│       ├── services/
│       │   ├── __init__.py
│       │   ├── antigravity_ai.py        # Modules 16 & 17 via SDK Python Antigravity
│       │   ├── adaptive_engine.py       # Module 20 : Moteur adaptatif temps réel
│       │   ├── analytics_service.py     # Modules 15, 18 : Radar & courbes bi-hebdo
│       │   └── export_service.py        # Module 19 : Export CSV/JSON anonymisé
│       └── routers/
│           ├── __init__.py
│           ├── learners.py              # Enregistrement & pseudonymisation UUID
│           ├── metrics.py               # Ingestion temps réel & sync hors-ligne
│           ├── analytics.py             # Profilage radar, alertes, plans, courbes
│           └── research.py              # Exports anonymisés psycholinguistiques
└── frontend/
    ├── package.json
    ├── index.html
    ├── vite.config.js
    ├── public/
    │   ├── manifest.json                # Manifeste PWA installable hors-ligne
    │   └── sw.js                        # Service Worker (cache & offline-first)
    └── src/
        ├── main.jsx
        ├── App.jsx                      # Routeur Apprenant (Zéro Texte) / Formateur
        ├── index.css                    # Styles tactiles (>= 48dp), animations
        ├── services/
        │   ├── speechEngine.js          # Web Speech API (TTS/ASR) & Web Audio API
        │   ├── haptics.js               # Vibration API (patterns succès/erreur/rythme)
        │   └── offlineStore.js          # IndexedDB + File d'attente de sync différée
        ├── components/
        │   ├── learner/
        │   │   ├── LearnerHome.jsx      # Hub iconographique pur (0 texte)
        │   │   ├── Module01Phonology.jsx    # Module 1 : Conscience phonologique
        │   │   ├── Module04Stroop.jsx       # Module 4 : Stroop pictural (inhibition)
        │   │   ├── Module05CPT.jsx          # Module 5 : CPT visuel & sonore (5 min)
        │   │   └── PillarModulesStub.jsx    # Modules 2,3,6,7 & 8-14 (architecture prête)
        │   └── dashboard/
        │       ├── TrainerDashboard.jsx     # Hub Formateur & Chercheur
        │       ├── CognitiveRadarChart.jsx  # Module 15 : Graphique Radar SVG
        │       ├── LongitudinalChart.jsx    # Module 18 : Courbes bi-hebdomadaires
        │       └── RemediationPanel.jsx     # Modules 16, 17, 19 : Alertes, IA, CSV
```

## Démarrage rapide

### Backend (FastAPI + Antigravity SDK)
```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### Frontend (React + Vite + PWA)
```bash
cd frontend
npm install
npm run dev
```
