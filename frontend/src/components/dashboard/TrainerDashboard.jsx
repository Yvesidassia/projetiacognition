import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BrainCircuit,
  Clock,
  Database,
  Download,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Users,
} from 'lucide-react';
import CognitiveRadarChart from './CognitiveRadarChart';
import LongitudinalChart from './LongitudinalChart';
import PreProfilingGrid from './PreProfilingGrid';
import FieldToolsPanel from './FieldToolsPanel';
import UsabilityTestPanel from './UsabilityTestPanel';
import { localTrainerStore } from '../../services/localTrainerStore';

async function fetchJsonSafe(url, options) {
  const res = await fetch(url, options);
  const ct = res.headers.get('content-type') || '';
  if (!res.ok || !ct.includes('application/json')) {
    throw new Error(`HTTP_${res.status}`);
  }
  return res.json();
}

const MODULE_LABELS = {
  8: 'Mod. 8 — Fusion syllabique',
  9: 'Mod. 9 — Histoires audio',
  10: 'Mod. 10 — Minuteur visuel',
  11: 'Mod. 11 — Graphomotricité',
  12: 'Mod. 12 — Imagier parlant',
  13: 'Mod. 13 — Attention en bruit',
  14: 'Mod. 14 — Compagnon vocal',
};

const PROFILE_LABELS = {
  typical: 'Profil équilibré',
  dyslexic_risk: 'Risque dyslexique / phonologique',
  attentional_risk: 'Risque attentionnel / exécutif',
  mixed_risk: 'Profil mixte prioritaire',
};

const SEVERITY_COLORS = {
  low: { bg: 'rgba(34, 197, 94, 0.16)', border: '#22c55e', text: '#86efac', label: 'Faible' },
  moderate: { bg: 'rgba(245, 158, 11, 0.16)', border: '#f59e0b', text: '#fcd34d', label: 'Modéré' },
  high: { bg: 'rgba(239, 68, 68, 0.16)', border: '#ef4444', text: '#fca5a5', label: 'Élevé' },
};

export default function TrainerDashboard({ activeLearnerUuid, onSelectLearner }) {
  const [learners, setLearners] = useState([]);
  const [newName, setNewName] = useState('');
  const [centerCode, setCenterCode] = useState('CENTRE-01');
  const [radar, setRadar] = useState(null);
  const [longitudinal, setLongitudinal] = useState([]);
  const [alert, setAlert] = useState(null);
  const [plan, setPlan] = useState(null);
  const [loadingAI, setLoadingAI] = useState(false);
  const [creating, setCreating] = useState(false);
  const [apiError, setApiError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [localMode, setLocalMode] = useState(false);

  const fetchLearners = async () => {
    try {
      const list = await fetchJsonSafe('/api/learners/');
      const localList = localTrainerStore.listLearners();
      const merged = [...list];
      localList.forEach((loc) => {
        if (!merged.some((m) => m.learner_uuid === loc.learner_uuid)) {
          merged.push(loc);
        }
      });
      setLearners(merged);
      setLocalMode(false);
      setApiError('');
      if (merged.length > 0 && !merged.some((l) => l.learner_uuid === activeLearnerUuid)) {
        onSelectLearner(merged[0].learner_uuid);
      }
    } catch {
      const localList = localTrainerStore.listLearners();
      setLearners(localList);
      setLocalMode(true);
      setApiError('');
      if (localList.length > 0 && !localList.some((l) => l.learner_uuid === activeLearnerUuid)) {
        onSelectLearner(localList[0].learner_uuid);
      }
    }
  };

  const fetchAnalytics = async (uuid) => {
    if (!uuid) return;
    const localRadar = localTrainerStore.computeRadar(uuid);
    const localLong = localTrainerStore.computeLongitudinal(uuid);
    try {
      const [rData, lData] = await Promise.all([
        fetchJsonSafe(`/api/analytics/${uuid}/radar`),
        fetchJsonSafe(`/api/analytics/${uuid}/longitudinal`),
      ]);
      if (rData.total_trials === 0 && localRadar.total_trials > 0) {
        setRadar(localRadar);
        setLongitudinal(localLong);
      } else {
        setRadar(rData);
        setLongitudinal(lData.points || []);
      }
    } catch {
      setRadar(localRadar);
      setLongitudinal(localLong);
    }
  };

  useEffect(() => {
    fetchLearners();
  }, []);

  useEffect(() => {
    setAlert(null);
    setPlan(null);
    fetchAnalytics(activeLearnerUuid);
  }, [activeLearnerUuid]);

  const handleCreateLearner = async (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    setApiError('');
    setStatusMsg('');
    const payload = {
      full_name: newName.trim(),
      center_code: centerCode.trim() || 'CENTRE-01',
      preferred_language: 'fr',
    };
    try {
      const created = await fetchJsonSafe('/api/learners/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      setNewName('');
      setStatusMsg(`Apprenant « ${created.full_name} » ajouté avec UUID ${created.learner_uuid.slice(0, 8)}…`);
      await fetchLearners();
      onSelectLearner(created.learner_uuid);
    } catch {
      const created = localTrainerStore.createLearner(payload);
      setLocalMode(true);
      setNewName('');
      setStatusMsg(`Apprenant « ${created.full_name} » ajouté (stockage local navigateur) — UUID ${created.learner_uuid.slice(0, 8)}…`);
      await fetchLearners();
      onSelectLearner(created.learner_uuid);
    } finally {
      setCreating(false);
    }
  };

  const handleSeedDemo = async () => {
    setCreating(true);
    setApiError('');
    setStatusMsg('');
    try {
      const created = await fetchJsonSafe('/api/learners/demo-seed', { method: 'POST' });
      setStatusMsg(`Profil démo « ${created.full_name} » généré avec 3 périodes d'évaluation.`);
      await fetchLearners();
      onSelectLearner(created.learner_uuid);
    } catch {
      const created = localTrainerStore.seedDemoLearner();
      setLocalMode(true);
      setStatusMsg(`Profil démo « ${created.full_name} » généré localement avec 3 périodes d'évaluation.`);
      await fetchLearners();
      onSelectLearner(created.learner_uuid);
    } finally {
      setCreating(false);
    }
  };

  const handleRunAI = async () => {
    if (!activeLearnerUuid) return;
    setLoadingAI(true);
    setApiError('');
    try {
      const aData = await fetchJsonSafe(`/api/analytics/${activeLearnerUuid}/classify`, { method: 'POST' });
      setAlert(aData);
      const pData = await fetchJsonSafe(`/api/analytics/${activeLearnerUuid}/remediation-plan`, { method: 'POST' });
      setPlan(pData);
    } catch {
      setAlert(localTrainerStore.classify(activeLearnerUuid));
      setPlan(localTrainerStore.remediationPlan(activeLearnerUuid));
    } finally {
      setLoadingAI(false);
    }
  };

  const handleExportCsv = (e) => {
    if (!localMode) return;
    e.preventDefault();
    const csv = localTrainerStore.exportCsvString();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'cognialpha_research_anonymized.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeLearner = learners.find((l) => l.learner_uuid === activeLearnerUuid);
  const sevStyle = alert ? (SEVERITY_COLORS[alert.severity_level] || SEVERITY_COLORS.moderate) : null;

  return (
    <div style={styles.page}>
      {/* En-tête */}
      <div style={styles.header}>
        <div>
          <div style={styles.eyebrow}>
            <ShieldCheck size={15} color="#38bdf8" />
            <span>PILIER 3 • ANALYTIQUE IA & RECHERCHE</span>
          </div>
          <h1 style={styles.h1}>Tableau de bord Formateur & Chercheur</h1>
          <p style={styles.subtitle}>
            Pseudonymisation stricte par UUID • Modèles prédictifs Antigravity SDK
          </p>
        </div>

        <div style={styles.headerActions}>
          <button onClick={handleSeedDemo} disabled={creating} style={styles.demoBtn}>
            <Database size={16} /> Charger un profil démo
          </button>
          <a href="/api/research/export.csv" onClick={handleExportCsv} style={styles.exportBtn}>
            <Download size={16} /> Export CSV Anonymisé
          </a>
        </div>
      </div>

      {/* Messages d'état ou d'erreur */}
      {apiError && (
        <div style={styles.errorBanner}>
          <AlertTriangle size={18} color="#fca5a5" />
          <span>{apiError}</span>
        </div>
      )}
      {statusMsg && (
        <div style={styles.successBanner}>
          <ShieldCheck size={18} color="#86efac" />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* Barre de gestion des apprenants */}
      <div style={styles.toolbar}>
        <div style={styles.toolGroup}>
          <label style={styles.label}>
            <Users size={15} /> Apprenant sélectionné
          </label>
          <select
            value={activeLearnerUuid || ''}
            onChange={(e) => onSelectLearner(e.target.value)}
            style={styles.select}
          >
            {learners.length === 0 && <option value="">Aucun apprenant enregistré</option>}
            {learners.map((l) => (
              <option key={l.learner_uuid} value={l.learner_uuid}>
                {l.full_name} — {l.center_code} ({l.learner_uuid.slice(0, 8)}…)
              </option>
            ))}
          </select>
        </div>

        <form onSubmit={handleCreateLearner} style={styles.form}>
          <div style={styles.toolGroup}>
            <label style={styles.label}>
              <UserPlus size={15} /> Nouvel apprenant
            </label>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <input
                type="text"
                placeholder="Nom complet (ex: Awa Diallo)"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                style={styles.input}
              />
              <input
                type="text"
                placeholder="Centre"
                value={centerCode}
                onChange={(e) => setCenterCode(e.target.value)}
                style={{ ...styles.input, width: '110px' }}
              />
              <button type="submit" disabled={creating || !newName.trim()} style={styles.btnPrimary}>
                <Plus size={16} /> Ajouter
              </button>
            </div>
          </div>
        </form>

        <button
          onClick={handleRunAI}
          disabled={!activeLearnerUuid || loadingAI || learners.length === 0}
          style={styles.btnAI}
        >
          {loadingAI ? <RefreshCw size={17} /> : <BrainCircuit size={17} />}
          {loadingAI ? 'Analyse en cours...' : 'Lancer Analyse IA (Mod. 16 & 17)'}
        </button>
      </div>

      {/* Cartes KPI */}
      <div style={styles.kpiGrid}>
        <div style={styles.kpiCard}>
          <span style={styles.kpiLabel}>Phonologie</span>
          <strong style={{ ...styles.kpiValue, color: '#60a5fa' }}>
            {radar ? `${radar.phonology_score}/100` : '—'}
          </strong>
        </div>
        <div style={styles.kpiCard}>
          <span style={styles.kpiLabel}>Attention soutenue</span>
          <strong style={{ ...styles.kpiValue, color: '#c084fc' }}>
            {radar ? `${radar.sustained_attention_score}/100` : '—'}
          </strong>
        </div>
        <div style={styles.kpiCard}>
          <span style={styles.kpiLabel}>Inhibition (Stroop)</span>
          <strong style={{ ...styles.kpiValue, color: '#fbbf24' }}>
            {radar ? `${radar.inhibition_score}/100` : '—'}
          </strong>
        </div>
        <div style={styles.kpiCard}>
          <span style={styles.kpiLabel}>
            <Clock size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} />
            Latence moyenne
          </span>
          <strong style={{ ...styles.kpiValue, color: '#34d399' }}>
            {radar ? `${radar.avg_reaction_time_ms} ms` : '—'}
          </strong>
        </div>
        <div style={styles.kpiCard}>
          <span style={styles.kpiLabel}>
            <Activity size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} />
            MCLM / Confusions b-d
          </span>
          <strong style={styles.kpiValue}>
            {radar ? `${radar.mclm ?? 0} / ${radar.bd_mirror_errors ?? 0}` : '0 / 0'}
          </strong>
        </div>
      </div>

      {activeLearner && (
        <div style={styles.uuidBar}>
          <span>Apprenant actif : <strong>{activeLearner.full_name}</strong></span>
          <code style={styles.uuidCode}>UUID : {activeLearner.learner_uuid}</code>
        </div>
      )}

      {/* Grille automatisée de pré-profilage multi-apprenants */}
      <PreProfilingGrid
        learners={learners}
        activeLearnerUuid={activeLearnerUuid}
        onSelectLearner={onSelectLearner}
      />

      {/* Outils Terrain : KoboCollect, Planches RAN, Fiches Neuro-Adaptées, Capsule, WhatsApp */}
      <FieldToolsPanel
        activeLearner={activeLearner}
        radar={radar}
        plan={plan}
        onImported={fetchLearners}
      />

      {/* Graphiques Radar & Longitudinal */}
      <div style={styles.grid2}>
        <CognitiveRadarChart profile={radar} />
        <LongitudinalChart points={longitudinal} />
      </div>

      {/* Pré-test d'utilisabilité terrain */}
      <UsabilityTestPanel />

      {/* Alertes & Plan de remédiation IA */}
      {(alert || plan) && (
        <div style={styles.grid2}>
          {alert && (
            <div style={{ ...styles.card, borderColor: sevStyle.border }}>
              <div style={styles.cardHeader}>
                <h3 style={styles.cardTitle}>
                  <AlertTriangle size={18} color={sevStyle.border} /> Alerte Précoce & Profil (Mod. 16)
                </h3>
                <span
                  style={{
                    ...styles.sevBadge,
                    backgroundColor: sevStyle.bg,
                    color: sevStyle.text,
                    border: `1px solid ${sevStyle.border}`,
                  }}
                >
                  Risque {sevStyle.label} • {Math.round(alert.confidence_score * 100)}%
                </span>
              </div>
              <p style={styles.profileTag}>
                {PROFILE_LABELS[alert.dominant_profile] || alert.dominant_profile}
              </p>
              <p style={styles.cardBody}>{alert.rationale_summary}</p>
            </div>
          )}

          {plan && (
            <div style={{ ...styles.card, borderColor: '#22c55e' }}>
              <div style={styles.cardHeader}>
                <h3 style={styles.cardTitle}>
                  <Sparkles size={18} color="#22c55e" /> Plan de Remédiation IA (Mod. 17)
                </h3>
                <span style={styles.durationBadge}>
                  Séances de {plan.recommended_session_minutes} min
                </span>
              </div>
              <div style={styles.chipsRow}>
                {plan.priority_modules.map((mId) => (
                  <span key={mId} style={styles.moduleChip}>
                    {MODULE_LABELS[mId] || `Module ${mId}`}
                  </span>
                ))}
              </div>
              <p style={styles.cardBody}>{plan.trainer_recommendations}</p>
              <span style={{ fontSize: '11px', color: '#64748b' }}>
                Généré par : {plan.ai_generated_by}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const styles = {
  page: {
    padding: '84px 24px 48px',
    maxWidth: '1200px',
    margin: '0 auto',
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
    userSelect: 'text',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    flexWrap: 'wrap',
    gap: '16px',
  },
  eyebrow: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    fontSize: '12px',
    fontWeight: 700,
    letterSpacing: '0.06em',
    color: '#38bdf8',
    marginBottom: '6px',
  },
  h1: { margin: 0, fontSize: '26px', fontWeight: 700, color: '#f8fafc' },
  subtitle: { margin: '4px 0 0', color: '#94a3b8', fontSize: '13px' },
  headerActions: { display: 'flex', gap: '10px', flexWrap: 'wrap' },
  demoBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
    backgroundColor: '#334155',
    color: '#f8fafc',
    padding: '10px 16px',
    borderRadius: '10px',
    border: '1px solid #475569',
    fontSize: '14px',
    fontWeight: 600,
    cursor: 'pointer',
  },
  exportBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
    backgroundColor: '#0ea5e9',
    color: '#fff',
    padding: '10px 16px',
    borderRadius: '10px',
    textDecoration: 'none',
    fontSize: '14px',
    fontWeight: 600,
  },
  errorBanner: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    border: '1px solid #ef4444',
    color: '#fecaca',
    padding: '12px 16px',
    borderRadius: '12px',
    fontSize: '14px',
  },
  successBanner: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    backgroundColor: 'rgba(34, 197, 94, 0.14)',
    border: '1px solid #22c55e',
    color: '#bbf7d0',
    padding: '12px 16px',
    borderRadius: '12px',
    fontSize: '14px',
  },
  toolbar: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '16px',
    alignItems: 'flex-end',
    backgroundColor: '#1e293b',
    padding: '18px',
    borderRadius: '16px',
    border: '1px solid #334155',
  },
  toolGroup: { display: 'flex', flexDirection: 'column', gap: '6px' },
  label: { display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#94a3b8', fontWeight: 600 },
  select: {
    padding: '10px 12px',
    borderRadius: '10px',
    backgroundColor: '#0f172a',
    color: '#f8fafc',
    border: '1px solid #475569',
    minWidth: '250px',
    fontSize: '14px',
  },
  form: { display: 'flex', gap: '8px', alignItems: 'flex-end' },
  input: {
    padding: '10px 12px',
    borderRadius: '10px',
    backgroundColor: '#0f172a',
    color: '#f8fafc',
    border: '1px solid #475569',
    fontSize: '14px',
  },
  btnPrimary: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    padding: '10px 16px',
    borderRadius: '10px',
    border: 'none',
    backgroundColor: '#3b82f6',
    color: '#fff',
    cursor: 'pointer',
    fontWeight: 600,
    fontSize: '14px',
  },
  btnAI: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
    padding: '11px 18px',
    borderRadius: '10px',
    border: 'none',
    background: 'linear-gradient(135deg, #8b5cf6, #6366f1)',
    color: '#fff',
    cursor: 'pointer',
    fontWeight: 600,
    fontSize: '14px',
    marginLeft: 'auto',
  },
  kpiGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
    gap: '14px',
  },
  kpiCard: {
    backgroundColor: '#1e293b',
    border: '1px solid #334155',
    borderRadius: '14px',
    padding: '16px',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  kpiLabel: { fontSize: '12px', color: '#94a3b8', fontWeight: 600 },
  kpiValue: { fontSize: '24px', color: '#f8fafc', fontWeight: 700 },
  uuidBar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '8px',
    backgroundColor: '#0f172a',
    border: '1px solid #334155',
    borderRadius: '12px',
    padding: '10px 16px',
    fontSize: '13px',
    color: '#cbd5e1',
  },
  uuidCode: { color: '#38bdf8', fontSize: '12px' },
  grid2: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))',
    gap: '20px',
  },
  card: {
    backgroundColor: '#1e293b',
    borderRadius: '16px',
    padding: '20px',
    border: '1px solid #334155',
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  cardHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' },
  cardTitle: { display: 'flex', alignItems: 'center', gap: '8px', margin: 0, fontSize: '16px' },
  sevBadge: { fontSize: '12px', fontWeight: 700, padding: '4px 10px', borderRadius: '999px' },
  durationBadge: { fontSize: '12px', fontWeight: 700, padding: '4px 10px', borderRadius: '999px', backgroundColor: 'rgba(34, 197, 94, 0.16)', color: '#86efac' },
  profileTag: { margin: 0, fontSize: '15px', fontWeight: 700, color: '#f8fafc' },
  chipsRow: { display: 'flex', flexWrap: 'wrap', gap: '8px' },
  moduleChip: { fontSize: '12px', padding: '5px 10px', borderRadius: '8px', backgroundColor: '#0f172a', border: '1px solid #334155', color: '#e2e8f0' },
  cardBody: { margin: 0, color: '#cbd5e1', fontSize: '14px', lineHeight: 1.55 },
};
