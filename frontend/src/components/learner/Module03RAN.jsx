import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, Fish, Home, Mic, Play, RotateCcw, Sun, Trees } from 'lucide-react';
import { haptics } from '../../services/haptics';
import { playSuccessChime, speak } from '../../services/speechEngine';
import { submitOrQueueSession } from '../../services/offlineStore';

const RAN_OBJECTS = [
  { code: 'soleil', Icon: Sun, color: '#f59e0b' },
  { code: 'poisson', Icon: Fish, color: '#0ea5e9' },
  { code: 'maison', Icon: Home, color: '#ef4444' },
  { code: 'arbre', Icon: Trees, color: '#22c55e' },
];

// Grille 2x4 (8 items) à dénommer rapidement
const RAN_GRID = [
  RAN_OBJECTS[0], RAN_OBJECTS[1], RAN_OBJECTS[2], RAN_OBJECTS[3],
  RAN_OBJECTS[2], RAN_OBJECTS[0], RAN_OBJECTS[3], RAN_OBJECTS[1],
];

export default function Module03RAN({ learnerUuid, onExit }) {
  const [phase, setPhase] = useState('intro'); // intro | active | done
  const [cursor, setCursor] = useState(0);
  const [micActive, setMicActive] = useState(false);
  const trialsRef = useRef([]);
  const itemStartRef = useRef(0);
  const sessionStartRef = useRef(new Date().toISOString());
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const lastVoiceTimeRef = useRef(0);

  useEffect(() => {
    speak('Nomme à voix haute chaque image illuminée le plus vite possible.');
    return () => {
      cancelAnimationFrame(rafRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      window.speechSynthesis?.cancel();
    };
  }, []);

  const advanceItem = async (idx, detectedBy) => {
    const rtMs = Math.round(performance.now() - itemStartRef.current);
    const obj = RAN_GRID[idx];
    trialsRef.current.push({
      trial_index: idx,
      stimulus_code: obj.code,
      condition_type: 'ran_naming',
      is_correct: true,
      error_type: rtMs > 2500 ? 'pause' : 'none',
      reaction_time_ms: rtMs,
      extra_payload: { detected_by: detectedBy },
    });

    if (idx + 1 < RAN_GRID.length) {
      const next = idx + 1;
      setCursor(next);
      itemStartRef.current = performance.now();
    } else {
      cancelAnimationFrame(rafRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      setMicActive(false);
      setPhase('done');
      playSuccessChime();
      speak('Bravo, tu as nommé toutes les images.');
      await submitOrQueueSession({
        session_uuid: crypto.randomUUID(),
        learner_uuid: learnerUuid,
        module_id: 3,
        pillar: 1,
        difficulty_level: 1,
        started_at: sessionStartRef.current,
        ended_at: new Date().toISOString(),
        trials: trialsRef.current,
      });
    }
  };

  const startVoiceEnergyDetector = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      setMicActive(true);
      const Ctx = window.AudioContext || window.webkitAudioContext;
      const ctx = new Ctx();
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      src.connect(analyser);
      const buf = new Uint8Array(analyser.frequencyBinCount);

      const monitor = () => {
        analyser.getByteFrequencyData(buf);
        const energy = buf.reduce((a, b) => a + b, 0) / buf.length;
        const now = performance.now();
        if (energy > 28 && now - lastVoiceTimeRef.current > 850) {
          lastVoiceTimeRef.current = now;
          setCursor((curr) => {
            advanceItem(curr, 'voice_energy');
            return curr;
          });
        }
        rafRef.current = requestAnimationFrame(monitor);
      };
      rafRef.current = requestAnimationFrame(monitor);
    } catch {
      setMicActive(false);
    }
  };

  const handleStart = () => {
    haptics.tap();
    trialsRef.current = [];
    setCursor(0);
    sessionStartRef.current = new Date().toISOString();
    itemStartRef.current = performance.now();
    lastVoiceTimeRef.current = performance.now();
    setPhase('active');
    startVoiceEnergyDetector();
  };

  return (
    <div style={styles.container}>
      <button aria-label="Retour" onClick={onExit} className="touch-target" style={styles.backBtn}>
        <ArrowLeft size={32} color="#f8fafc" />
      </button>

      {phase === 'intro' && (
        <button aria-label="Démarrer" onClick={handleStart} className="touch-target pulse-audio" style={styles.startBtn}>
          <Play size={72} color="#ffffff" fill="#ffffff" />
        </button>
      )}

      {phase === 'active' && (
        <div style={styles.stage}>
          <div style={styles.micBadge}>
            <Mic size={28} color={micActive ? '#22c55e' : '#94a3b8'} />
          </div>

          <div style={styles.grid}>
            {RAN_GRID.map((item, idx) => {
              const IconComp = item.Icon;
              const isCurrent = idx === cursor;
              const isDone = idx < cursor;
              return (
                <div
                  key={idx}
                  style={{
                    ...styles.cell,
                    borderColor: isCurrent ? '#38bdf8' : 'transparent',
                    backgroundColor: isCurrent ? '#334155' : '#1e293b',
                    opacity: isDone ? 0.35 : 1,
                    transform: isCurrent ? 'scale(1.06)' : 'scale(1)',
                  }}
                >
                  <IconComp size={56} color={item.color} />
                </div>
              );
            })}
          </div>

          {/* Bouton tactile de secours si environnement bruyant ou sans micro */}
          <button
            aria-label="Suivant"
            onClick={() => {
              haptics.tap();
              advanceItem(cursor, 'manual_tap');
            }}
            className="touch-target"
            style={styles.nextBtn}
          >
            <Check size={48} color="#ffffff" />
          </button>
        </div>
      )}

      {phase === 'done' && (
        <button aria-label="Recommencer" onClick={handleStart} className="touch-target" style={styles.doneBtn}>
          <RotateCcw size={64} color="#ffffff" />
        </button>
      )}
    </div>
  );
}

const styles = {
  container: { minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '24px', position: 'relative' },
  backBtn: { position: 'absolute', top: '20px', left: '20px', backgroundColor: '#334155', width: '64px', height: '64px' },
  startBtn: { width: '180px', height: '180px', borderRadius: '50%', backgroundColor: '#0ea5e9' },
  stage: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '28px', width: '100%', maxWidth: '520px' },
  micBadge: { backgroundColor: '#1e293b', padding: '12px', borderRadius: '50%' },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '14px', width: '100%' },
  cell: { height: '96px', borderRadius: '20px', border: '4px solid transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.15s ease' },
  nextBtn: { width: '120px', height: '80px', borderRadius: '24px', backgroundColor: '#22c55e' },
  doneBtn: { width: '160px', height: '160px', borderRadius: '50%', backgroundColor: '#22c55e' },
};
