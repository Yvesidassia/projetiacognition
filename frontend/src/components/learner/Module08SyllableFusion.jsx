import React, { useEffect, useState } from 'react';
import { ArrowLeft, AudioLines, Sparkles, Volume2 } from 'lucide-react';
import { haptics } from '../../services/haptics';
import { playSuccessChime, playTone, speak } from '../../services/speechEngine';
import { submitOrQueueSession } from '../../services/offlineStore';

const FUSION_PAIRS = [
  { c1: '#3b82f6', s1: 'me', f1: 293.66, c2: '#ef4444', s2: 'a', f2: 392.0, merged: 'ma' },
  { c1: '#22c55e', s1: 'pe', f1: 329.63, c2: '#f59e0b', s2: 'o', f2: 440.0, merged: 'po' },
  { c1: '#a855f7', s1: 'be', f1: 261.63, c2: '#06b6d4', s2: 'i', f2: 523.25, merged: 'bi' },
  { c1: '#f97316', s1: 'fe', f1: 349.23, c2: '#ec4899', s2: 'a', f2: 440.0, merged: 'fa' },
  { c1: '#14b8a6', s1: 'le', f1: 293.66, c2: '#eab308', s2: 'o', f2: 392.0, merged: 'lo' },
];

export default function Module08SyllableFusion({ learnerUuid, onExit }) {
  const [index, setIndex] = useState(0);
  const [fused, setFused] = useState(false);

  useEffect(() => {
    speak('Touche chaque couleur pour entendre le son, puis touche le centre pour les fusionner.');
    return () => window.speechSynthesis?.cancel();
  }, []);

  const current = FUSION_PAIRS[index];

  const handlePlayPart = (sound, freq) => {
    haptics.syllablePulse();
    playTone(freq, 220, 'sine');
    speak(sound, { rate: 0.78 });
  };

  const handleFuse = async () => {
    setFused(true);
    haptics.success();
    playSuccessChime();
    await speak(current.merged, { rate: 0.85 });

    await submitOrQueueSession({
      session_uuid: crypto.randomUUID(),
      learner_uuid: learnerUuid,
      module_id: 8,
      pillar: 2,
      difficulty_level: 1,
      started_at: new Date().toISOString(),
      ended_at: new Date().toISOString(),
      trials: [
        {
          trial_index: index,
          stimulus_code: `fusion_${current.merged}`,
          condition_type: 'multisensory_fusion',
          is_correct: true,
          error_type: 'none',
          reaction_time_ms: 950,
        },
      ],
    });

    setTimeout(() => {
      setFused(false);
      setIndex((i) => (i + 1) % FUSION_PAIRS.length);
    }, 900);
  };

  return (
    <div style={styles.container}>
      <button aria-label="Retour" onClick={onExit} className="touch-target" style={styles.backBtn}>
        <ArrowLeft size={32} color="#f8fafc" />
      </button>

      <div style={styles.stage}>
        <div style={styles.orbsRow}>
          <button
            aria-label="Premier son"
            onClick={() => handlePlayPart(current.s1, current.f1)}
            className="touch-target"
            style={{
              ...styles.orb,
              backgroundColor: current.c1,
              transform: fused ? 'translateX(54px) scale(0.9)' : 'translateX(0)',
            }}
          >
            <Volume2 size={44} color="#ffffff" />
          </button>

          <button
            aria-label="Deuxième son"
            onClick={() => handlePlayPart(current.s2, current.f2)}
            className="touch-target"
            style={{
              ...styles.orb,
              backgroundColor: current.c2,
              transform: fused ? 'translateX(-54px) scale(0.9)' : 'translateX(0)',
            }}
          >
            <Volume2 size={44} color="#ffffff" />
          </button>
        </div>

        <button aria-label="Fusionner" onClick={handleFuse} className="touch-target pulse-audio" style={styles.fuseBtn}>
          {fused ? <Sparkles size={56} color="#ffffff" /> : <AudioLines size={56} color="#ffffff" />}
        </button>
      </div>
    </div>
  );
}

const styles = {
  container: { minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '24px', position: 'relative' },
  backBtn: { position: 'absolute', top: '20px', left: '20px', backgroundColor: '#334155', width: '64px', height: '64px' },
  stage: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '56px' },
  orbsRow: { display: 'flex', gap: '48px', alignItems: 'center' },
  orb: { width: '132px', height: '132px', borderRadius: '50%', transition: 'transform 0.35s ease' },
  fuseBtn: { width: '148px', height: '148px', borderRadius: '50%', backgroundColor: '#22c55e' },
};
