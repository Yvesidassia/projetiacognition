import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, Play, Radio, RotateCcw, X } from 'lucide-react';
import { haptics } from '../../services/haptics';
import { playGentleErrorTone, playSuccessChime, speak } from '../../services/speechEngine';
import { submitOrQueueSession } from '../../services/offlineStore';

const NOISY_TRIALS = [
  { word: 'marché', isTarget: true, noiseGain: 0.05 },
  { word: 'voiture', isTarget: false, noiseGain: 0.08 },
  { word: 'marché', isTarget: true, noiseGain: 0.12 },
  { word: 'chaise', isTarget: false, noiseGain: 0.15 },
  { word: 'marché', isTarget: true, noiseGain: 0.18 },
];

export default function Module13NoisyAttention({ learnerUuid, onExit }) {
  const [phase, setPhase] = useState('intro'); // intro | active | done
  const [index, setIndex] = useState(0);
  const [trials, setTrials] = useState([]);
  const noiseCtxRef = useRef(null);
  const noiseNodeRef = useRef(null);
  const gainRef = useRef(null);
  const stimTimeRef = useRef(0);
  const sessionStartRef = useRef(new Date().toISOString());

  useEffect(() => {
    speak('Tu vas entendre le bruit du marché. Touche le bouton vert uniquement quand tu entends le mot marché.');
    return () => {
      stopAmbientNoise();
      window.speechSynthesis?.cancel();
    };
  }, []);

  const startAmbientNoise = (gainVal) => {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      const ctx = new Ctx();
      const bufferSize = ctx.sampleRate * 2;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;

      const gain = ctx.createGain();
      gain.gain.value = gainVal;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start();

      noiseCtxRef.current = ctx;
      noiseNodeRef.current = src;
      gainRef.current = gain;
    } catch {
      // Ignore si Web Audio bloqué
    }
  };

  const stopAmbientNoise = () => {
    try {
      noiseNodeRef.current?.stop();
      noiseCtxRef.current?.close();
    } catch {
      // Ignore
    }
  };

  const presentTrial = async (idx) => {
    const item = NOISY_TRIALS[idx];
    if (gainRef.current) {
      gainRef.current.gain.value = item.noiseGain;
    }
    await speak(item.word, { rate: 0.95 });
    stimTimeRef.current = performance.now();
  };

  const handleStart = () => {
    haptics.tap();
    setIndex(0);
    setTrials([]);
    sessionStartRef.current = new Date().toISOString();
    setPhase('active');
    startAmbientNoise(NOISY_TRIALS[0].noiseGain);
    presentTrial(0);
  };

  const handleAnswer = async (userSaysTarget) => {
    const rtMs = Math.round(performance.now() - stimTimeRef.current);
    const item = NOISY_TRIALS[index];
    const isCorrect = userSaysTarget === item.isTarget;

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
        stimulus_code: item.word,
        condition_type: `snr_noise_${item.noiseGain}`,
        is_correct: isCorrect,
        error_type: isCorrect ? 'none' : item.isTarget ? 'omission' : 'commission',
        reaction_time_ms: rtMs,
      },
    ];
    setTrials(updated);

    if (index + 1 < NOISY_TRIALS.length) {
      const next = index + 1;
      setIndex(next);
      setTimeout(() => presentTrial(next), 650);
    } else {
      stopAmbientNoise();
      setPhase('done');
      speak('Bravo, exercice dans le bruit terminé.');
      await submitOrQueueSession({
        session_uuid: crypto.randomUUID(),
        learner_uuid: learnerUuid,
        module_id: 13,
        pillar: 2,
        difficulty_level: 1,
        started_at: sessionStartRef.current,
        ended_at: new Date().toISOString(),
        trials: updated,
      });
    }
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
          <div style={styles.noiseIcon}>
            <Radio size={72} color="#ef4444" />
          </div>

          <div style={styles.choiceRow}>
            <button aria-label="Mot cible" onClick={() => handleAnswer(true)} className="touch-target" style={{ ...styles.choiceBtn, backgroundColor: '#22c55e' }}>
              <Check size={64} color="#ffffff" strokeWidth={3} />
            </button>
            <button aria-label="Autre mot" onClick={() => handleAnswer(false)} className="touch-target" style={{ ...styles.choiceBtn, backgroundColor: '#ef4444' }}>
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
  container: { minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '24px', position: 'relative' },
  backBtn: { position: 'absolute', top: '20px', left: '20px', backgroundColor: '#334155', width: '64px', height: '64px' },
  startBtn: { width: '180px', height: '180px', borderRadius: '50%', backgroundColor: '#ef4444' },
  stage: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '48px' },
  noiseIcon: { width: '150px', height: '150px', borderRadius: '50%', backgroundColor: '#1e293b', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '3px solid #ef4444' },
  choiceRow: { display: 'flex', gap: '32px' },
  choiceBtn: { width: '144px', height: '144px', borderRadius: '32px' },
  doneBtn: { width: '160px', height: '160px', borderRadius: '50%', backgroundColor: '#22c55e' },
};
