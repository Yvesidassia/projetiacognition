import React, { useEffect, useState } from 'react';
import { ArrowLeft, Check, Ear, Hand, RotateCcw, Sparkles, Volume2 } from 'lucide-react';
import { haptics } from '../../services/haptics';
import { playSuccessChime, speak } from '../../services/speechEngine';

const MICRO_STEPS = [
  { Icon: Ear, color: '#3b82f6', prompt: 'Étape une. Installe-toi confortablement et écoute calmement.' },
  { Icon: Hand, color: '#f59e0b', prompt: 'Étape deux. Pose ton doigt sur l’écran quand tu es prêt.' },
  { Icon: Sparkles, color: '#22c55e', prompt: 'Étape trois. Très bien, tu peux commencer ton exercice.' },
];

export default function Module14VoiceCompanion({ onExit }) {
  const [step, setStep] = useState(0);
  const [done, setDone] = useState(false);

  useEffect(() => {
    speak(MICRO_STEPS[0].prompt);
    return () => window.speechSynthesis?.cancel();
  }, []);

  const handleNextStep = () => {
    haptics.success();
    playSuccessChime();
    if (step + 1 < MICRO_STEPS.length) {
      const next = step + 1;
      setStep(next);
      speak(MICRO_STEPS[next].prompt);
    } else {
      setDone(true);
      speak('Bravo, toutes les étapes sont réussies.');
    }
  };

  const handleRestart = () => {
    haptics.tap();
    setStep(0);
    setDone(false);
    speak(MICRO_STEPS[0].prompt);
  };

  const current = MICRO_STEPS[step];
  const StepIcon = current.Icon;

  return (
    <div style={styles.container}>
      <button aria-label="Retour" onClick={onExit} className="touch-target" style={styles.backBtn}>
        <ArrowLeft size={32} color="#f8fafc" />
      </button>

      {/* Indicateur de progression sans chiffres */}
      <div style={styles.dots}>
        {MICRO_STEPS.map((_, i) => (
          <div
            key={i}
            style={{
              ...styles.dot,
              backgroundColor: done || i < step ? '#22c55e' : i === step ? '#8b5cf6' : '#334155',
            }}
          />
        ))}
      </div>

      {!done ? (
        <div style={styles.stage}>
          <button
            aria-label="Réécouter l'étape"
            onClick={() => speak(current.prompt)}
            className="touch-target pulse-audio"
            style={{ ...styles.companionOrb, backgroundColor: current.color }}
          >
            <StepIcon size={72} color="#ffffff" />
          </button>

          <button
            aria-label="Répéter"
            onClick={() => speak(current.prompt)}
            className="touch-target"
            style={styles.replayBtn}
          >
            <Volume2 size={36} color="#ffffff" />
          </button>

          <button aria-label="Valider étape" onClick={handleNextStep} className="touch-target" style={styles.okBtn}>
            <Check size={64} color="#ffffff" strokeWidth={3} />
          </button>
        </div>
      ) : (
        <button aria-label="Recommencer" onClick={handleRestart} className="touch-target" style={styles.doneBtn}>
          <RotateCcw size={64} color="#ffffff" />
        </button>
      )}
    </div>
  );
}

const styles = {
  container: { minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '24px', position: 'relative' },
  backBtn: { position: 'absolute', top: '20px', left: '20px', backgroundColor: '#334155', width: '64px', height: '64px' },
  dots: { position: 'absolute', top: '36px', display: 'flex', gap: '12px' },
  dot: { width: '18px', height: '18px', borderRadius: '50%' },
  stage: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '32px' },
  companionOrb: { width: '180px', height: '180px', borderRadius: '50%' },
  replayBtn: { width: '80px', height: '80px', borderRadius: '50%', backgroundColor: '#475569' },
  okBtn: { width: '150px', height: '120px', borderRadius: '32px', backgroundColor: '#22c55e' },
  doneBtn: { width: '160px', height: '160px', borderRadius: '50%', backgroundColor: '#22c55e' },
};
