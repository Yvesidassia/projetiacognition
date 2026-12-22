import React from 'react';

const AXES = [
  { key: 'phonology_score', label: 'Phonologie' },
  { key: 'working_memory_score', label: 'Mémoire de travail' },
  { key: 'sustained_attention_score', label: 'Attention soutenue' },
  { key: 'inhibition_score', label: 'Inhibition (Stroop)' },
  { key: 'visuospatial_score', label: 'Visuo-spatial' },
];

export default function CognitiveRadarChart({ profile }) {
  if (!profile) return null;

  const size = 320;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = 110;
  const levels = [25, 50, 75, 100];

  const getPoint = (index, value) => {
    const angle = (Math.PI * 2 * index) / AXES.length - Math.PI / 2;
    const r = (Math.max(0, Math.min(100, value)) / 100) * maxR;
    return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
  };

  const dataPoints = AXES.map((axis, i) => getPoint(i, profile[axis.key] ?? 50));
  const polygonStr = dataPoints.map((p) => p.join(',')).join(' ');

  return (
    <div style={styles.card}>
      <h3 style={styles.title}>Profil Cognitif Radar (Module 15)</h3>
      <svg width="100%" viewBox={`0 0 ${size} ${size}`} style={{ maxWidth: '340px' }}>
        {levels.map((lvl) => {
          const ring = AXES.map((_, i) => getPoint(i, lvl).join(',')).join(' ');
          return (
            <polygon
              key={lvl}
              points={ring}
              fill="none"
              stroke="#334155"
              strokeWidth="1"
            />
          );
        })}

        {AXES.map((axis, i) => {
          const [x2, y2] = getPoint(i, 100);
          const [lx, ly] = getPoint(i, 118);
          return (
            <g key={axis.key}>
              <line x1={cx} y1={cy} x2={x2} y2={y2} stroke="#334155" strokeWidth="1" />
              <text
                x={lx}
                y={ly}
                fill="#cbd5e1"
                fontSize="11"
                textAnchor="middle"
                dominantBaseline="middle"
              >
                {axis.label}
              </text>
            </g>
          );
        })}

        <polygon
          points={polygonStr}
          fill="rgba(59, 130, 246, 0.35)"
          stroke="#3b82f6"
          strokeWidth="2.5"
        />

        {dataPoints.map(([px, py], i) => (
          <circle key={i} cx={px} cy={py} r="4.5" fill="#60a5fa" />
        ))}
      </svg>

      <div style={styles.meta}>
        <span>Essais analysés : <strong>{profile.total_trials}</strong></span>
        <span>Latence moyenne : <strong>{profile.avg_reaction_time_ms} ms</strong></span>
      </div>
    </div>
  );
}

const styles = {
  card: {
    backgroundColor: '#1e293b',
    borderRadius: '16px',
    padding: '20px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    border: '1px solid #334155',
  },
  title: {
    margin: '0 0 12px',
    fontSize: '16px',
    color: '#f8fafc',
  },
  meta: {
    display: 'flex',
    gap: '20px',
    fontSize: '13px',
    color: '#94a3b8',
    marginTop: '8px',
  },
};
