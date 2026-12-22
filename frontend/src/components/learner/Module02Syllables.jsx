import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, Hand, Mic, RotateCcw, Volume2 } from 'lucide-react';
import { haptics } from '../../services/haptics';
import { playGentleErrorTone, playSuccessChime, playTone, speak } from '../../services/speechEngine';
import { submitOrQueueSession } from '../../services/offlineStore';

const SYLLABLE_ITEMS = [
  { code: 'soleil', word: 'soleil', syllables: 2 },
  { code: 'banane', word: 'banane', syllables: 3 },
  { code: 'papillon', word: 'papillon', syllables: 3 },
  { code: 'pain', word: 'pain', syllables: 1 },
  { code: 'calebasse', word: 'calebasse', syllables: 3 },
  { code: 'ordinateur', word: 'ordinateur', syllables: 4 },
];

export default function Module02Syllables({ learnerUuid, onExit }) {
  const [phase, setPhase] = useState('intro'); // intro | active | done
  const [index, setIndex] = useState(0);
  const [tapCount, setTapCount] = useState(0);
  const [trials, setTrials] = useState([]);
  const [listeningVoice, setListeningVoice] = useState(false);
  const stimTimeRef = useRef(0);
  const sessionStartRef = useRef(new Date().toISOString());

  useEffect(() => {
    speak('Écoute le mot. Tape sur le bouton bleu une fois pour chaque syllabe, puis touche le bouton vert.');
    return () => window.speechSynthesis?.cancel();
  }, []);

  const presentWord = async (idx) => {
    setTapCount(0);
    await speak(SYLLABLE_ITEMS[idx].word, { rate: 0.82 });
    stimTimeRef.current = performance.now();
  };

  const handleStart = () => {
    haptics.tap();
    setIndex(0);
    setTrials([]);
    sessionStartRef.current = new Date().toISOString();
    setPhase('active');
    presentWord(0);
  };

  const handleTapSyllable = () => {
    haptics.syllablePulse();
    playTone(392, 90, 'sine');
    setTapCount((c) => c + 1);
  };

  const handleVoiceCheck = () => {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) return;
    const rec = new SpeechRec();
    rec.lang = 'fr-FR';
    setListeningVoice(true);
    rec.onresult = () => setListeningVoice(false);
    rec.onerror = () => setListeningVoice(false);
    rec.onend = () => setListeningVoice(false);
    rec.start();
  };

  const handleValidate = async () => {
    const rtMs = Math.round(performance.now() - stimTimeRef.current);
    const item = SYLLABLE_ITEMS[index];
    const isCorrect = tapCount === item.syllables;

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
        condition_type: `syllables_${item.syllables}`,
        is_correct: isCorrect,
        error_type: isCorrect ? 'none' : tapCount < item.syllables ? 'omission' : 'commission',
        reaction_time_ms: rtMs,
        extra_payload: { tapped: tapCount, expected: item.syllables },
      },
    ];
    setTrials(updated);

    if (index + 1 < SYLLABLE_ITEMS.length) {
      const next = index + 1;
      setIndex(next);
      setTimeout(() => presentWord(next), 600);
    } else {
      setPhase('done');
      speak('Bravo, exercice des syllabes terminé.');
      await submitOrQueueSession({
        session_uuid: crypto.randomUUID(),
        learner_uuid: learnerUuid,
        module_id: 2,
        pillar: 1,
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
          <Volume2 size={72} color="#ffffff" />
        </button>
      )}

      {phase === 'active' && (
        <div style={styles.stage}>
          {/* Billes visuelles montrant le nombre de taps sans aucun chiffre */}
          <div style={styles.dotsRow}>
            {Array.from({ length: tapCount }).map((_, i) => (
              <div key={i} style={styles.tapDot} />
            ))}
          </div>

          <div style={styles.topActions}>
            <button aria-label="Réécouter" onClick={() => presentWord(index)} className="touch-target" style={styles.smallBtn}>
              <Volume2 size={36} color="#ffffff" />
            </button>
            <button
              aria-label="Parler"
              onClick={handleVoiceCheck}
              className={`touch-target ${listeningVoice ? 'pulse-audio' : ''}`}
              style={{ ...styles.smallBtn, backgroundColor: listeningVoice ? '#ec4899' : '#475569' }}
            >
              <Mic size={36} color="#ffffff" />
            </button>
          </div>

          <button aria-label="Taper syllabe" onClick={handleTapSyllable} className="touch-target" style={styles.tapBtn}>
            <Hand size={80} color="#ffffff" />
          </button>

          <button aria-label="Valider" onClick={handleValidate} className="touch-target" style={styles.validateBtn}>
            <Check size={56} color="#ffffff" strokeWidth={3} />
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
  backBtn: { position: 'absolute', top: '20px', left: '20px', backgroundColor: '#334155', width: '64px', height: '64px' },
  startBtn: { width: '180px', height: '180px', borderRadius: '50%', backgroundColor: '#6366f1' },
  stage: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '28px' },
  dotsRow: { display: 'flex', gap: '12px', minHeight: '28px', alignItems: 'center' },
  tapDot: { width: '24px', height: '24px', borderRadius: '50%', backgroundColor: '#38bdf8' },
  topActions: { display: 'flex', gap: '20px' },
  smallBtn: { width: '80px', height: '80px', borderRadius: '24px', backgroundColor: '#475569' },
  tapBtn: { width: '180px', height: '180px', borderRadius: '50%', backgroundColor: '#3b82f6' },
  validateBtn: { width: '130px', height: '88px', borderRadius: '28px', backgroundColor: '#22c55e' },
  doneBtn: { width: '160px', height: '160px', borderRadius: '50%', backgroundColor: '#22c55e' },
};
