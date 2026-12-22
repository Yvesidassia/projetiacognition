import React, { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Volume2 } from 'lucide-react';
import { haptics } from '../../services/haptics';
import { playSuccessChime, speak } from '../../services/speechEngine';
import { submitOrQueueSession } from '../../services/offlineStore';

const MODULE_VOICE_PROMPTS = {
  2: 'Tape sur le bouton bleu à chaque syllabe que tu entends, comme dans le mot papillon.',
  3: 'Nomme à voix haute les images affichées le plus vite possible.',
  6: 'Écoute et regarde la séquence de couleurs, puis répète-la.',
  7: 'Touche les deux objets qui sont orientés dans le même sens.',
  8: 'Touche le bouton pour fusionner les deux sons et sentir la vibration.',
  9: 'Remets les quatre images de l’histoire dans l’ordre.',
  10: 'Minuteur visuel de dix minutes activé. Regarde le disque rétrécir.',
  11: 'Trace la forme avec ton doigt sur l’écran.',
  12: 'Prends une photo d’un objet et enregistre son nom.',
  13: 'Écoute le mot cible au milieu du bruit du marché.',
  14: 'Je suis ton compagnon vocal. Touche le bouton vert quand tu es prêt.',
};

export default function PillarModulesStub({ moduleId, learnerUuid, onExit }) {
  const [done, setDone] = useState(false);

  useEffect(() => {
    speak(MODULE_VOICE_PROMPTS[moduleId] || 'Exercice prêt. Touche le bouton pour commencer.');
    return () => window.speechSynthesis?.cancel();
  }, [moduleId]);

  const handleCompleteDemo = async () => {
    haptics.success();
    playSuccessChime();
    setDone(true);
    await submitOrQueueSession({
      session_uuid: crypto.randomUUID(),
      learner_uuid: learnerUuid,
      module_id: moduleId,
      pillar: moduleId <= 7 ? 1 : 2,
      difficulty_level: 1,
      started_at: new Date().toISOString(),
      ended_at: new Date().toISOString(),
      trials: [
        {
          trial_index: 0,
          stimulus_code: `module_${moduleId}_sample`,
          condition_type: 'standard',
          is_correct: true,
          error_type: 'none',
          reaction_time_ms: 1100,
        },
      ],
    });
  };

  return (
    <div style={styles.container}>
      <button aria-label="Retour" onClick={onExit} className="touch-target" style={styles.backBtn}>
        <ArrowLeft size={32} color="#f8fafc" />
      </button>

      <button
        aria-label="Écouter"
        onClick={() => speak(MODULE_VOICE_PROMPTS[moduleId] || 'Exercice prêt.')}
        className="touch-target pulse-audio"
        style={styles.audioBtn}
      >
        <Volume2 size={64} color="#ffffff" />
      </button>

      <button
        aria-label="Valider"
        onClick={handleCompleteDemo}
        className="touch-target"
        style={{ ...styles.actionBtn, backgroundColor: done ? '#22c55e' : '#3b82f6' }}
      >
        <CheckCircle2 size={64} color="#ffffff" />
      </button>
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
    gap: '40px',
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
  audioBtn: {
    width: '140px',
    height: '140px',
    borderRadius: '50%',
    backgroundColor: '#6366f1',
  },
  actionBtn: {
    width: '160px',
    height: '160px',
    borderRadius: '36px',
  },
};
