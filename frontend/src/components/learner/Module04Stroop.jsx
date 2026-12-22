import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, RotateCcw, Volume2 } from 'lucide-react';
import { haptics } from '../../services/haptics';
import { playGentleErrorTone, playSuccessChime, speak } from '../../services/speechEngine';
import { submitOrQueueSession } from '../../services/offlineStore';

const STROOP_TRIALS = [
  { visual: 'left', audio: 'left', congruent: true },
  { visual: 'right', audio: 'left', congruent: false },
  { visual: 'right', audio: 'right', congruent: true },
  { visual: 'left', audio: 'right', congruent: false },
  { visual: 'left', audio: 'left', congruent: true },
  { visual: 'right', audio: 'left', congruent: false },
  { visual: 'left', audio: 'right', congruent: false },
  { visual: 'right', audio: 'right', congruent: true },
];

export default function Module04Stroop({ learnerUuid, onExit }) {
  const [phase, setPhase] = useState('intro'); // intro | active | done
  const [index, setIndex] = useState(0);
  const [trials, setTrials] = useState([]);
  const [readyForInput, setReadyForInput] = useState(false);
  const startRef = useRef(0);
  const sessionStartRef = useRef(new Date().toISOString());

  useEffect(() => {
    speak('Écoute bien la voix et touche la direction demandée par la voix, même si la flèche montre autre chose.');
    return () => window.speechSynthesis?.cancel();
  }, []);

  const presentTrial = async (idx) => {
    setReadyForInput(false);
    const item = STROOP_TRIALS[idx];
    await speak(item.audio === 'left' ? 'Gauche' : 'Droite', { rate: 1.0 });
    startRef.current = performance.now();
    setReadyForInput(true);
  };

  const handleStart = () => {
    haptics.tap();
    setIndex(0);
    setTrials([]);
    sessionStartRef.current = new Date().toISOString();
    setPhase('active');
    presentTrial(0);
  };

  const handleChoice = async (dir) => {
    if (!readyForInput) return;
    setReadyForInput(false);
    const rtMs = Math.round(performance.now() - startRef.current);
    const item = STROOP_TRIALS[index];
    const isCorrect = dir === item.audio;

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
        stimulus_code: `vis_${item.visual}_aud_${item.audio}`,
        condition_type: item.congruent ? 'congruent' : 'incongruent',
        is_correct: isCorrect,
        error_type: isCorrect ? 'none' : 'commission',
        reaction_time_ms: rtMs,
      },
    ];
    setTrials(updated);

    if (index + 1 < STROOP_TRIALS.length) {
      const next = index + 1;
      setIndex(next);
      setTimeout(() => presentTrial(next), 600);
    } else {
      setPhase('done');
      speak('Très bien, exercice terminé.');
      await submitOrQueueSession({
        session_uuid: crypto.randomUUID(),
        learner_uuid: learnerUuid,
        module_id: 4,
        pillar: 1,
        difficulty_level: 1,
        started_at: sessionStartRef.current,
        ended_at: new Date().toISOString(),
        trials: updated,
      });
    }
  };

  const current = STROOP_TRIALS[index];

  return (
    <div style={styles.container}>
      <button aria-label="Retour" onClick={onExit} className="touch-target" style={styles.backBtn}>
        <ArrowLeft size={32} color="#f8fafc" />
      </button>

      {phase === 'intro' && (
        <button aria-label="Démarrer" onClick={handleStart} className="touch-target pulse-audio" style={styles.startBtn}>
          <Volume2 size={72} color="#ffffff" />
        </button>
      )}

      {phase === 'active' && (
        <div style={styles.stage}>
          {/* Stimulus visuel géant (flèche potentiellement contradictoire) */}
          <div style={styles.stimulusBox}>
            {current.visual === 'left' ? (
              <ArrowLeft size={120} color="#f59e0b" strokeWidth={3} />
            ) : (
              <ArrowRight size={120} color="#f59e0b" strokeWidth={3} />
            )}
          </div>

          <div style={styles.controls}>
            <button
              aria-label="Gauche"
              disabled={!readyForInput}
              onClick={() => handleChoice('left')}
              className="touch-target"
              style={{ ...styles.dirBtn, opacity: readyForInput ? 1 : 0.45 }}
            >
              <ArrowLeft size={64} color="#ffffff" strokeWidth={3} />
            </button>
            <button
              aria-label="Droite"
              disabled={!readyForInput}
              onClick={() => handleChoice('right')}
              className="touch-target"
              style={{ ...styles.dirBtn, opacity: readyForInput ? 1 : 0.45 }}
            >
              <ArrowRight size={64} color="#ffffff" strokeWidth={3} />
            </button>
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
  container: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '24px',
    position: 'relative',
  },
  backBtn: {
    position: 'absolute',
    top: '20px',
    left: '20px',
    backgroundColor: '#334155',
    width: '64px',
    height: '64px',
  },
  startBtn: {
    width: '180px',
    height: '180px',
    borderRadius: '50%',
    backgroundColor: '#f59e0b',
  },
  stage: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '56px',
    width: '100%',
    maxWidth: '480px',
  },
  stimulusBox: {
    width: '200px',
    height: '200px',
    borderRadius: '36px',
    backgroundColor: '#1e293b',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    border: '4px solid #334155',
  },
  controls: {
    display: 'flex',
    gap: '32px',
    justifyContent: 'center',
  },
  dirBtn: {
    width: '148px',
    height: '148px',
    borderRadius: '32px',
    backgroundColor: '#3b82f6',
  },
  doneBtn: {
    width: '160px',
    height: '160px',
    borderRadius: '50%',
    backgroundColor: '#22c55e',
  },
};
