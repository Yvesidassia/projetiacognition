import React from 'react';

export default function LongitudinalChart({ points }) {
  if (!points || points.length === 0) {
    return (
      <div style={styles.card}>
        <h3 style={styles.title}>Suivi Longitudinal Bi-Hebdomadaire (Module 18)</h3>
        <p style={{ color: '#94a3b8', fontSize: '14px' }}>
          Aucune donnée temporelle disponible pour cet apprenant.
        </p>
      </div>
    );
  }

  const w = 440;
  const h = 210;
  const pad = 32;

  const toXY = (idx, val) => {
    const x = points.length === 1 ? w / 2 : pad + (idx / (points.length - 1)) * (w - pad * 2);
    const y = h - pad - (Math.max(0, Math.min(100, val)) / 100) * (h - pad * 2);
    return [x, y];
  };

  const buildPath = (key) =>
    points.map((pt, i) => `${i === 0 ? 'M' : 'L'}${toXY(i, pt[key]).join(',')}`).join(' ');

  return (
    <div style={styles.card}>
      <h3 style={styles.title}>Suivi Longitudinal Bi-Hebdomadaire (Module 18)</h3>
      <svg width="100%" viewBox={`0 0 ${w} ${h}`}>
        {[25, 50, 75, 100].map((v) => {
          const y = h - pad - (v / 100) * (h - pad * 2);
          return (
            <g key={v}>
              <line x1={pad} y1={y} x2={w - pad} y2={y} stroke="#334155" strokeDasharray="3 3" />
              <text x={8} y={y + 4} fill="#64748b" fontSize="10">{v}</text>
            </g>
          );
        })}

        <path d={buildPath('phonology_score')} fill="none" stroke="#3b82f6" strokeWidth="2.5" />
        <path d={buildPath('attention_score')} fill="none" stroke="#a855f7" strokeWidth="2.5" />
        <path d={buildPath('inhibition_score')} fill="none" stroke="#f59e0b" strokeWidth="2.5" />

        {points.map((pt, i) => {
          const [x] = toXY(i, 0);
          return (
            <text key={pt.period_label} x={x} y={h - 10} fill="#cbd5e1" fontSize="11" textAnchor="middle">
              {pt.period_label}
            </text>
          );
        })}
      </svg>

      <div style={styles.legend}>
        <span style={{ color: '#3b82f6' }}>● Phonologie</span>
        <span style={{ color: '#a855f7' }}>● Attention</span>
        <span style={{ color: '#f59e0b' }}>● Inhibition</span>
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
  },
  title: {
    margin: '0 0 12px',
    fontSize: '16px',
    color: '#f8fafc',
  },
  legend: {
    display: 'flex',
    gap: '16px',
    fontSize: '12px',
    marginTop: '8px',
  },
};
