import React from 'react';
import { Grid } from 'lucide-react';
import { localTrainerStore } from '../../services/localTrainerStore';

function colorCell(score, invert = false) {
  if (invert) {
    if (score === 0) return { bg: 'rgba(34,197,94,0.16)', color: '#86efac' };
    if (score <= 2) return { bg: 'rgba(245,158,11,0.18)', color: '#fcd34d' };
    return { bg: 'rgba(239,68,68,0.2)', color: '#fca5a5' };
  }
  if (score >= 70) return { bg: 'rgba(34,197,94,0.16)', color: '#86efac' };
  if (score >= 55) return { bg: 'rgba(245,158,11,0.18)', color: '#fcd34d' };
  return { bg: 'rgba(239,68,68,0.2)', color: '#fca5a5' };
}

export default function PreProfilingGrid({ learners, activeLearnerUuid, onSelectLearner }) {
  if (!learners || learners.length === 0) return null;

  return (
    <div style={styles.card}>
      <div style={styles.header}>
        <h3 style={styles.title}>
          <Grid size={18} color="#38bdf8" /> Grille automatisée de pré-profilage (MCLM, b/d, code couleur)
        </h3>
        <span style={styles.legend}>
          <span style={{ color: '#86efac' }}>● Vert : Typique</span>
          <span style={{ color: '#fcd34d' }}>● Ambre : Vigilance</span>
          <span style={{ color: '#fca5a5' }}>● Rouge : Alerte</span>
        </span>
      </div>

      <div style={{ overflowX: 'auto' }}>
        <table style={styles.table}>
          <thead>
            <tr>
              <th style={styles.th}>Apprenant</th>
              <th style={styles.th}>MCLM (items/min)</th>
              <th style={styles.th}>Confusions b/d & miroir</th>
              <th style={styles.th}>Phonologie</th>
              <th style={styles.th}>Attention</th>
              <th style={styles.th}>Inhibition</th>
              <th style={styles.th}>Pré-profil IA</th>
            </tr>
          </thead>
          <tbody>
            {learners.map((l) => {
              const r = localTrainerStore.computeRadar(l.learner_uuid);
              const cls = localTrainerStore.classify(l.learner_uuid);
              const isSel = l.learner_uuid === activeLearnerUuid;
              const phonC = colorCell(r.phonology_score);
              const attC = colorCell(r.sustained_attention_score);
              const inhC = colorCell(r.inhibition_score);
              const bdC = colorCell(r.bd_mirror_errors, true);
              const mclmC = colorCell(Math.min(100, r.mclm * 2));

              return (
                <tr
                  key={l.learner_uuid}
                  onClick={() => onSelectLearner(l.learner_uuid)}
                  style={{
                    ...styles.tr,
                    backgroundColor: isSel ? 'rgba(59,130,246,0.12)' : 'transparent',
                  }}
                >
                  <td style={styles.tdName}>{l.full_name}</td>
                  <td style={{ ...styles.td, backgroundColor: mclmC.bg, color: mclmC.color }}>
                    <strong>{r.mclm}</strong>
                  </td>
                  <td style={{ ...styles.td, backgroundColor: bdC.bg, color: bdC.color }}>
                    <strong>{r.bd_mirror_errors}</strong>
                  </td>
                  <td style={{ ...styles.td, backgroundColor: phonC.bg, color: phonC.color }}>
                    {r.phonology_score}
                  </td>
                  <td style={{ ...styles.td, backgroundColor: attC.bg, color: attC.color }}>
                    {r.sustained_attention_score}
                  </td>
                  <td style={{ ...styles.td, backgroundColor: inhC.bg, color: inhC.color }}>
                    {r.inhibition_score}
                  </td>
                  <td style={styles.tdProfile}>{cls.dominant_profile}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const styles = {
  card: {
    backgroundColor: '#1e293b',
    borderRadius: '16px',
    padding: '20px',
    border: '1px solid #334155',
    display: 'flex',
    flexDirection: 'column',
    gap: '14px',
  },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' },
  title: { display: 'flex', alignItems: 'center', gap: '8px', margin: 0, fontSize: '16px', color: '#f8fafc' },
  legend: { display: 'flex', gap: '14px', fontSize: '12px' },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: '13px' },
  th: { textAlign: 'left', padding: '10px 12px', borderBottom: '1px solid #334155', color: '#94a3b8', fontWeight: 600 },
  tr: { cursor: 'pointer', borderBottom: '1px solid #1e293b' },
  tdName: { padding: '10px 12px', fontWeight: 600, color: '#f8fafc' },
  td: { padding: '10px 12px', textAlign: 'center', borderRadius: '6px' },
  tdProfile: { padding: '10px 12px', color: '#cbd5e1', fontWeight: 600 },
};
