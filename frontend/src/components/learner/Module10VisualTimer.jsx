import React, { useEffect, useState } from 'react';
import { ArrowLeft, Pause, Play, RotateCcw } from 'lucide-react';
import { haptics } from '../../services/haptics';
import { playSuccessChime, speak } from '../../services/speechEngine';

const TOTAL_SECONDS = 600; // Bloc de 10 minutes sans aucun chiffre affiché

export default function Module10VisualTimer({ onExit }) {
  const [secondsLeft, setSecondsLeft] = useState(TOTAL_SECONDS);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    speak('Horloge visuelle de dix minutes. Touche le bouton pour démarrer.');
    return () => window.speechSynthesis?.cancel();
  }, []);

  useEffect(() => {
    if (!running) return undefined;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(id);
          setRunning(false);
          haptics.success();
          playSuccessChime();
          speak('Le temps est écoulé, fais une petite pause.');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running]);

  const progress = secondsLeft / TOTAL_SECONDS;
  const radius = 100;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);
  const ringColor = progress > 0.35 ? '#22c55e' : progress > 0.15 ? '#f59e0b' : '#ef4444';

  return (
    <div style={styles.container}>
      <button aria-label="Retour" onClick={onExit} className="touch-target" style={styles.backBtn}>
        <ArrowLeft size={32} color="#f8fafc" />
      </button>

      {/* Disque coloré qui rétrécit progressivement (0 chiffre) */}
      <svg width="260" height="260" viewBox="0 0 260 260">
        <circle cx="130" cy="130" r={radius} fill="#1e293b" stroke="#334155" strokeWidth="22" />
        <circle
          cx="130"
          cy="130"
          r={radius}
          fill="none"
          stroke={ringColor}
          strokeWidth="22"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
          transform="rotate(-90 130 130)"
          style={{ transition: 'stroke-dashoffset 0.8s linear, stroke 0.4s ease' }}
        />
      </svg>

      <div style={styles.controls}>
        <button
          aria-label={running ? 'Pause' : 'Démarrer'}
          onClick={() => {
            haptics.tap();
            setRunning((r) => !r);
          }}
          className="touch-target"
          style={{ ...styles.ctrlBtn, backgroundColor: running ? '#f59e0b' : '#22c55e' }}
        >
          {running ? <Pause size={48} color="#ffffff" /> : <Play size={48} color="#ffffff" fill="#ffffff" />}
        </button>

        <button
          aria-label="Réinitialiser"
          onClick={() => {
            haptics.tap();
            setRunning(false);
            setSecondsLeft(TOTAL_SECONDS);
          }}
          className="touch-target"
          style={{ ...styles.ctrlBtn, backgroundColor: '#475569' }}
        >
          <RotateCcw size={44} color="#ffffff" />
        </button>
      </div>
    </div>
  );
}

const styles = {
  container: { minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '48px', position: 'relative' },
  backBtn: { position: 'absolute', top: '20px', left: '20px', backgroundColor: '#334155', width: '64px', height: '64px' },
  controls: { display: 'flex', gap: '28px' },
  ctrlBtn: { width: '112px', height: '112px', borderRadius: '50%' },
};
