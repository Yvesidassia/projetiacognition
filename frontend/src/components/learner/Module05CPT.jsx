import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Circle, Hand, Play, RotateCcw, Square, Triangle } from 'lucide-react';
import { haptics } from '../../services/haptics';
import { playDrumHit, playGentleErrorTone, playSuccessChime, playTone, speak } from '../../services/speechEngine';
import { submitOrQueueSession } from '../../services/offlineStore';

// Session CPT configurable (12 essais rapides en démo, extensible à 5 min en prod)
const TOTAL_STIMULI = 12;
const STIMULUS_INTERVAL_MS = 2200;

function buildStimulus(idx) {
  const r = (idx * 7 + 3) % 5;
  if (r === 0) return { code: 'blue_circle', shape: 'circle', color: '#3b82f6', sound: 'none', isTarget: true };
  if (r === 1) return { code: 'drum_sound', shape: 'square', color: '#64748b', sound: 'drum', isTarget: true };
  if (r === 2) return { code: 'red_triangle', shape: 'triangle', color: '#ef4444', sound: 'beep', isTarget: false };
  if (r === 3) return { code: 'amber_square', shape: 'square', color: '#f59e0b', sound: 'none', isTarget: false };
  return { code: 'green_triangle', shape: 'triangle', color: '#22c55e', sound: 'beep', isTarget: false };
}

export default function Module05CPT({ learnerUuid, onExit }) {
  const [phase, setPhase] = useState('intro'); // intro | running | done
  const [currentStim, setCurrentStim] = useState(null);
  const trialsRef = useRef([]);
  const respondedRef = useRef(false);
  const stimTimeRef = useRef(0);
  const sessionStartRef = useRef(new Date().toISOString());
  const timerRef = useRef(null);

  useEffect(() => {
    speak('Appuie sur la main uniquement quand tu vois le cercle bleu ou quand tu entends le tambour.');
    return () => {
      clearTimeout(timerRef.current);
      window.speechSynthesis?.cancel();
    };
  }, []);

  const finishSession = async () => {
    setPhase('done');
    setCurrentStim(null);
    speak('C’est terminé, merci.');
    await submitOrQueueSession({
      session_uuid: crypto.randomUUID(),
      learner_uuid: learnerUuid,
      module_id: 5,
      pillar: 1,
      difficulty_level: 1,
      started_at: sessionStartRef.current,
      ended_at: new Date().toISOString(),
      trials: trialsRef.current,
    });
  };

  const runStep = (idx) => {
    if (idx >= TOTAL_STIMULI) {
      finishSession();
      return;
    }
    const stim = buildStimulus(idx);
    respondedRef.current = false;
    stimTimeRef.current = performance.now();
    setCurrentStim({ ...stim, idx });

    if (stim.sound === 'drum') playDrumHit();
    if (stim.sound === 'beep') playTone(340, 120, 'sine');

    timerRef.current = setTimeout(() => {
      if (!respondedRef.current) {
        // Pas d'appui : correct si non-cible, omission si cible
        trialsRef.current.push({
          trial_index: idx,
          stimulus_code: stim.code,
          condition_type: stim.isTarget ? 'target' : 'nontarget',
          is_correct: !stim.isTarget,
          error_type: stim.isTarget ? 'omission' : 'none',
          reaction_time_ms: STIMULUS_INTERVAL_MS,
        });
      }
      runStep(idx + 1);
    }, STIMULUS_INTERVAL_MS);
  };

  const handleStart = () => {
    haptics.tap();
    trialsRef.current = [];
    sessionStartRef.current = new Date().toISOString();
    setPhase('running');
    runStep(0);
  };

  const handleTapTarget = () => {
    if (phase !== 'running' || !currentStim || respondedRef.current) return;
    respondedRef.current = true;
    const rtMs = Math.round(performance.now() - stimTimeRef.current);
    const isCorrect = currentStim.isTarget;

    if (isCorrect) {
      haptics.success();
      playSuccessChime();
    } else {
      haptics.error();
      playGentleErrorTone();
    }

    trialsRef.current.push({
      trial_index: currentStim.idx,
      stimulus_code: currentStim.code,
      condition_type: currentStim.isTarget ? 'target' : 'nontarget',
      is_correct: isCorrect,
      error_type: isCorrect ? 'none' : 'commission',
      reaction_time_ms: rtMs,
    });
  };

  const renderShape = (stim) => {
    if (!stim) return null;
    if (stim.shape === 'circle') return <Circle size={130} fill={stim.color} color={stim.color} />;
    if (stim.shape === 'square') return <Square size={130} fill={stim.color} color={stim.color} />;
    return <Triangle size={130} fill={stim.color} color={stim.color} />;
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

      {phase === 'running' && (
        <div style={styles.stage}>
          <div style={styles.stimulusFrame}>{renderShape(currentStim)}</div>
          <button aria-label="Appuyer" onClick={handleTapTarget} className="touch-target" style={styles.tapBtn}>
            <Hand size={72} color="#ffffff" />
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
    backgroundColor: '#3b82f6',
  },
  stage: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '48px',
  },
  stimulusFrame: {
    width: '220px',
    height: '220px',
    borderRadius: '40px',
    backgroundColor: '#1e293b',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tapBtn: {
    width: '180px',
    height: '180px',
    borderRadius: '50%',
    backgroundColor: '#a855f7',
  },
  doneBtn: {
    width: '160px',
    height: '160px',
    borderRadius: '50%',
    backgroundColor: '#22c55e',
  },
};
