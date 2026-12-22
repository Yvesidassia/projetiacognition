import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, RotateCcw, Volume2, X } from 'lucide-react';
import { haptics } from '../../services/haptics';
import { playGentleErrorTone, playSuccessChime, speak, speakSequence } from '../../services/speechEngine';
import { submitOrQueueSession } from '../../services/offlineStore';

const TRIAL_BANK = [
  { code: 'poule_boule', words: ['poule', 'boule'], same: false, errorType: 'voicing' },
  { code: 'pain_pain', words: ['pain', 'pain'], same: true, errorType: 'none' },
  { code: 'terre_verre', words: ['terre', 'verre'], same: false, errorType: 'place' },
  { code: 'bateau_bateau', words: ['bateau', 'bateau'], same: true, errorType: 'none' },
  { code: 'clou_glou', words: ['clou', 'glou'], same: false, errorType: 'voicing' },
  { code: 'maison_maison', words: ['maison', 'maison'], same: true, errorType: 'none' },
  { code: 'fleur_pleur', words: ['fleur', 'pleur'], same: false, errorType: 'manner' },
  { code: 'sac_sac', words: ['sac', 'sac'], same: true, errorType: 'none' },
];

export default function Module01Phonology({ learnerUuid, onExit }) {
  const [phase, setPhase] = useState('intro'); // intro | playing | listening | done
  const [index, setIndex] = useState(0);
  const [trials, setTrials] = useState([]);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const stimulusTimeRef = useRef(0);
  const sessionStartRef = useRef(new Date().toISOString());

  useEffect(() => {
    speak('Écoute les deux mots. Touche le bouton vert s’ils sont pareils, ou le bouton rouge s’ils sont différents.');
    return () => window.speechSynthesis?.cancel();
  }, []);

  const playCurrentPair = async (trialIdx) => {
    const item = TRIAL_BANK[trialIdx];
    setPhase('listening');
    setIsSpeaking(true);
    await speakSequence(item.words, 500, { rate: 0.88 });
    setIsSpeaking(false);
    stimulusTimeRef.current = performance.now();
    setPhase('playing');
  };

  const handleStart = () => {
    haptics.tap();
    setIndex(0);
    setTrials([]);
    sessionStartRef.current = new Date().toISOString();
    playCurrentPair(0);
  };

  const handleAnswer = async (userSaysSame) => {
    if (phase !== 'playing') return;
    const rtMs = Math.round(performance.now() - stimulusTimeRef.current);
    const item = TRIAL_BANK[index];
    const isCorrect = userSaysSame === item.same;

    if (isCorrect) {
      haptics.success();
      playSuccessChime();
    } else {
      haptics.error();
      playGentleErrorTone();
    }

    const nextTrials = [
      ...trials,
      {
        trial_index: index,
        stimulus_code: item.code,
        condition_type: item.same ? 'identical' : 'minimal_pair',
        is_correct: isCorrect,
        error_type: isCorrect ? 'none' : item.errorType,
        reaction_time_ms: rtMs,
      },
    ];
    setTrials(nextTrials);

    if (index + 1 < TRIAL_BANK.length) {
      const nextIdx = index + 1;
      setIndex(nextIdx);
      setTimeout(() => playCurrentPair(nextIdx), 650);
    } else {
      setPhase('done');
      speak('Bravo, c’est terminé.');
      await submitOrQueueSession({
        session_uuid: crypto.randomUUID(),
        learner_uuid: learnerUuid,
        module_id: 1,
        pillar: 1,
        difficulty_level: 1,
        started_at: sessionStartRef.current,
        ended_at: new Date().toISOString(),
        trials: nextTrials,
      });
    }
  };

  return (
    <div style={styles.container}>
      <button aria-label="Retour" onClick={onExit} className="touch-target" style={styles.backBtn}>
        <ArrowLeft size={32} color="#f8fafc" />
      </button>

      {/* Barre de progression visuelle sans chiffres */}
      <div style={styles.progressRow}>
        {TRIAL_BANK.map((_, i) => (
          <div
            key={i}
            style={{
              ...styles.dot,
              backgroundColor: i < trials.length ? '#22c55e' : i === index ? '#3b82f6' : '#334155',
            }}
          />
        ))}
      </div>

      {phase === 'intro' && (
        <button aria-label="Démarrer" onClick={handleStart} className="touch-target pulse-audio" style={styles.centerAudioBtn}>
          <Volume2 size={72} color="#ffffff" />
        </button>
      )}

      {(phase === 'listening' || phase === 'playing') && (
        <div style={styles.playArea}>
          <button
            aria-label="Réécouter"
            onClick={() => !isSpeaking && playCurrentPair(index)}
            className={`touch-target ${isSpeaking ? 'pulse-audio' : ''}`}
            style={styles.replayBtn}
          >
            <Volume2 size={56} color="#ffffff" />
          </button>

          <div style={styles.choiceRow}>
            <button
              aria-label="Identiques"
              disabled={phase !== 'playing'}
              onClick={() => handleAnswer(true)}
              className="touch-target"
              style={{ ...styles.choiceBtn, backgroundColor: '#22c55e', opacity: phase === 'playing' ? 1 : 0.45 }}
            >
              <Check size={64} color="#ffffff" strokeWidth={3} />
            </button>
            <button
              aria-label="Différents"
              disabled={phase !== 'playing'}
              onClick={() => handleAnswer(false)}
              className="touch-target"
              style={{ ...styles.choiceBtn, backgroundColor: '#ef4444', opacity: phase === 'playing' ? 1 : 0.45 }}
            >
              <X size={64} color="#ffffff" strokeWidth={3} />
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
  progressRow: {
    position: 'absolute',
    top: '36px',
    display: 'flex',
    gap: '10px',
  },
  dot: {
    width: '16px',
    height: '16px',
    borderRadius: '50%',
  },
  centerAudioBtn: {
    width: '180px',
    height: '180px',
    borderRadius: '50%',
    backgroundColor: '#3b82f6',
  },
  playArea: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '48px',
    width: '100%',
    maxWidth: '460px',
  },
  replayBtn: {
    width: '128px',
    height: '128px',
    borderRadius: '50%',
    backgroundColor: '#3b82f6',
  },
  choiceRow: {
    display: 'flex',
    gap: '32px',
    width: '100%',
    justifyContent: 'center',
  },
  choiceBtn: {
    width: '148px',
    height: '148px',
    borderRadius: '32px',
  },
  doneBtn: {
    width: '160px',
    height: '160px',
    borderRadius: '50%',
    backgroundColor: '#22c55e',
  },
};
