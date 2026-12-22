import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, KeyRound, Play, RotateCcw, Wrench } from 'lucide-react';
import { haptics } from '../../services/haptics';
import { playGentleErrorTone, playSuccessChime, speak } from '../../services/speechEngine';
import { submitOrQueueSession } from '../../services/offlineStore';

const ShapeB = ({ size, color }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
    <path d="M18 10V54M18 32C18 24 25 20 34 20C43 20 48 26 48 37C48 48 43 54 34 54C25 54 18 48 18 37Z" stroke={color} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const ShapeP = ({ size, color }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
    <path d="M18 54V12M18 24C18 14 25 10 34 10C43 10 48 16 48 25C48 34 43 40 34 40C25 40 18 35 18 25Z" stroke={color} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const SPATIAL_TRIALS = [
  { code: 'key_90', Icon: KeyRound, angle: 90, correctSide: 'left' },
  { code: 'wrench_180', Icon: Wrench, angle: 180, correctSide: 'right' },
  { code: 'mirror_bd', Icon: ShapeB, angle: 0, correctSide: 'left' },
  { code: 'mirror_pq', Icon: ShapeP, angle: 0, correctSide: 'right' },
  { code: 'key_270', Icon: KeyRound, angle: 270, correctSide: 'right' },
  { code: 'wrench_90', Icon: Wrench, angle: 90, correctSide: 'left' },
];

export default function Module07Spatial({ learnerUuid, onExit }) {
  const [phase, setPhase] = useState('intro'); // intro | active | done
  const [index, setIndex] = useState(0);
  const [trials, setTrials] = useState([]);
  const stimTimeRef = useRef(0);
  const sessionStartRef = useRef(new Date().toISOString());

  useEffect(() => {
    speak('Regarde l’objet en haut. Touche en bas celui qui est exactement le même, juste tourné.');
    return () => window.speechSynthesis?.cancel();
  }, []);

  const handleStart = () => {
    haptics.tap();
    setIndex(0);
    setTrials([]);
    sessionStartRef.current = new Date().toISOString();
    stimTimeRef.current = performance.now();
    setPhase('active');
  };

  const handleChoice = async (side) => {
    const rtMs = Math.round(performance.now() - stimTimeRef.current);
    const item = SPATIAL_TRIALS[index];
    const isCorrect = side === item.correctSide;

    if (isCorrect) {
      haptics.success();
      playSuccessChime();
    } else {
      haptics.error();
      playGentleErrorTone();
    }

    const updated = [
      ...trials,
      {
        trial_index: index,
        stimulus_code: item.code,
        condition_type: `rotation_${item.angle}`,
        is_correct: isCorrect,
        error_type: isCorrect ? 'none' : 'mirror',
        reaction_time_ms: rtMs,
      },
    ];
    setTrials(updated);

    if (index + 1 < SPATIAL_TRIALS.length) {
      setIndex(index + 1);
      stimTimeRef.current = performance.now();
    } else {
      setPhase('done');
      speak('Bravo, test d’orientation terminé.');
      await submitOrQueueSession({
        session_uuid: crypto.randomUUID(),
        learner_uuid: learnerUuid,
        module_id: 7,
        pillar: 1,
        difficulty_level: 1,
        started_at: sessionStartRef.current,
        ended_at: new Date().toISOString(),
        trials: updated,
      });
    }
  };

  const current = SPATIAL_TRIALS[index];
  const IconComp = current.Icon;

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
          <div style={styles.modelBox}>
            <IconComp size={96} color="#14b8a6" />
          </div>

          <div style={styles.choiceRow}>
            {['left', 'right'].map((side) => {
              const isMirror = side !== current.correctSide;
              return (
                <button
                  key={side}
                  aria-label={side}
                  onClick={() => handleChoice(side)}
                  className="touch-target"
                  style={styles.choiceBtn}
                >
                  <div
                    style={{
                      transform: `rotate(${current.angle}deg) ${isMirror ? 'scaleX(-1)' : ''}`,
                      display: 'flex',
                    }}
                  >
                    <IconComp size={84} color="#f8fafc" />
                  </div>
                </button>
              );
            })}
          </div>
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
  startBtn: { width: '180px', height: '180px', borderRadius: '50%', backgroundColor: '#14b8a6' },
  stage: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '48px' },
  modelBox: { width: '170px', height: '170px', borderRadius: '32px', backgroundColor: '#1e293b', border: '3px solid #14b8a6', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  choiceRow: { display: 'flex', gap: '28px' },
  choiceBtn: { width: '152px', height: '152px', borderRadius: '32px', backgroundColor: '#1e293b', border: '3px solid #475569' },
  doneBtn: { width: '160px', height: '160px', borderRadius: '50%', backgroundColor: '#22c55e' },
};
