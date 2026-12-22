import React, { useState } from 'react';
import { ClipboardCheck, Save } from 'lucide-react';

const USABILITY_KEY = 'cognialpha_usability_tests';

const CRITERIA = [
  { key: 'zero_text_clarity', label: 'Compréhension sans texte (icônes & voix)' },
  { key: 'touch_ergonomics', label: 'Ergonomie tactile (taille des boutons)' },
  { key: 'audio_clarity', label: 'Clarté de la synthèse vocale sur le terrain' },
  { key: 'learner_comfort', label: 'Absence de stress / confiance de l’apprenant' },
  { key: 'trainer_ease', label: 'Facilité de prise en main par l’animateur' },
];

export default function UsabilityTestPanel() {
  const [evaluator, setEvaluator] = useState('');
  const [role, setRole] = useState('Animateur');
  const [scores, setScores] = useState({
    zero_text_clarity: 4,
    touch_ergonomics: 5,
    audio_clarity: 4,
    learner_comfort: 4,
    trainer_ease: 4,
  });
  const [notes, setNotes] = useState('');
  const [logs, setLogs] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(USABILITY_KEY) || '[]');
    } catch {
      return [];
    }
  });

  const handleSave = (e) => {
    e.preventDefault();
    const total = Object.values(scores).reduce((a, b) => a + b, 0);
    const susPercent = Math.round((total / 25) * 100);
    const entry = {
      id: crypto.randomUUID(),
      evaluator: evaluator.trim() || 'Observateur terrain',
      role,
      susPercent,
      notes: notes.trim(),
      createdAt: new Date().toISOString(),
    };
    const next = [entry, ...logs];
    setLogs(next);
    localStorage.setItem(USABILITY_KEY, JSON.stringify(next));
    setEvaluator('');
    setNotes('');
  };

  return (
    <div style={styles.card}>
      <h3 style={styles.title}>
        <ClipboardCheck size={18} color="#22c55e" /> Pré-test d'utilisabilité terrain (Adultes & Animateurs)
      </h3>

      <form onSubmit={handleSave} style={styles.form}>
        <div style={styles.row}>
          <input
            type="text"
            placeholder="Nom de l'observateur / centre"
            value={evaluator}
            onChange={(e) => setEvaluator(e.target.value)}
            style={styles.input}
          />
          <select value={role} onChange={(e) => setRole(e.target.value)} style={styles.select}>
            <option value="Animateur">Profil : Animateur</option>
            <option value="Apprenant adulte">Profil : Apprenant adulte</option>
          </select>
        </div>

        <div style={styles.criteriaGrid}>
          {CRITERIA.map((c) => (
            <div key={c.key} style={styles.critItem}>
              <span style={{ fontSize: '12px', color: '#cbd5e1' }}>{c.label}</span>
              <input
                type="range"
                min="1"
                max="5"
                value={scores[c.key]}
                onChange={(e) => setScores({ ...scores, [c.key]: Number(e.target.value) })}
              />
              <strong style={{ fontSize: '12px', color: '#38bdf8' }}>{scores[c.key]}/5</strong>
            </div>
          ))}
        </div>

        <textarea
          rows={2}
          placeholder="Observations en conditions réelles (bruit, réseau, compréhension)..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          style={styles.textarea}
        />

        <button type="submit" style={styles.saveBtn}>
          <Save size={16} /> Enregistrer le pré-test terrain
        </button>
      </form>

      {logs.length > 0 && (
        <div style={styles.logList}>
          {logs.slice(0, 4).map((item) => (
            <div key={item.id} style={styles.logItem}>
              <span>
                <strong>{item.evaluator}</strong> ({item.role}) — Score : <strong style={{ color: '#86efac' }}>{item.susPercent}%</strong>
              </span>
              {item.notes && <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#94a3b8' }}>{item.notes}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const styles = {
  card: { backgroundColor: '#1e293b', borderRadius: '16px', padding: '20px', border: '1px solid #334155', display: 'flex', flexDirection: 'column', gap: '14px' },
  title: { display: 'flex', alignItems: 'center', gap: '8px', margin: 0, fontSize: '16px', color: '#f8fafc' },
  form: { display: 'flex', flexDirection: 'column', gap: '12px' },
  row: { display: 'flex', gap: '10px', flexWrap: 'wrap' },
  input: { flex: 1, minWidth: '200px', padding: '9px 12px', borderRadius: '8px', backgroundColor: '#0f172a', border: '1px solid #475569', color: '#f8fafc', fontSize: '13px' },
  select: { padding: '9px 12px', borderRadius: '8px', backgroundColor: '#0f172a', border: '1px solid #475569', color: '#f8fafc', fontSize: '13px' },
  criteriaGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' },
  critItem: { display: 'flex', flexDirection: 'column', gap: '4px', backgroundColor: '#0f172a', padding: '10px', borderRadius: '10px', border: '1px solid #334155' },
  textarea: { padding: '9px 12px', borderRadius: '8px', backgroundColor: '#0f172a', border: '1px solid #475569', color: '#f8fafc', fontSize: '13px', resize: 'vertical' },
  saveBtn: { alignSelf: 'flex-start', display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '10px 16px', borderRadius: '10px', border: 'none', backgroundColor: '#22c55e', color: '#fff', fontWeight: 600, cursor: 'pointer', fontSize: '13px' },
  logList: { display: 'flex', flexDirection: 'column', gap: '8px', borderTop: '1px solid #334155', paddingTop: '12px' },
  logItem: { backgroundColor: '#0f172a', padding: '10px 12px', borderRadius: '10px', fontSize: '13px', color: '#e2e8f0' },
};
