import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRightLeft, Play, RotateCcw } from 'lucide-react';
import { haptics } from '../../services/haptics';
import { playGentleErrorTone, playSuccessChime, playTone, speak } from '../../services/speechEngine';
import { submitOrQueueSession } from '../../services/offlineStore';

const PADS = [
  { id: 0, color: '#ef4444', freq: 261.63 },
  { id: 1, color: '#3b82f6', freq: 329.63 },
  { id: 2, color: '#22c55e', freq: 392.0 },
  { id: 3, color: '#f59e0b', freq: 523.25 },
];

export default function Module06MemorySpan({ learnerUuid, onExit }) {
  const [phase, setPhase] = useState('intro'); // intro | showing | input | done
  const [spanLength, setSpanLength] = useState(2);
  const [reverseMode, setReverseMode] = useState(false);
  const [sequence, setSequence] = useState([]);
  const [userSeq, setUserSeq] = useState([]);
  const [litPad, setLitPad] = useState(null);
  const trialsRef = useRef([]);
  const inputStartRef = useRef(0);
  const sessionStartRef = useRef(new Date().toISOString());

  useEffect(() => {
    speak('Regarde et écoute les couleurs, puis répète dans le même ordre.');
    return () => window.speechSynthesis?.cancel();
  }, []);

  const playSequence = async (seq, isReverse) => {
    setPhase('showing');
    setUserSeq([]);
    if (isReverse) {
      await speak('Attention, maintenant répète à l’envers.');
    }
    for (let i = 0; i < seq.length; i += 1) {
      const padId = seq[i];
      setLitPad(padId);
      playTone(PADS[padId].freq, 260, 'sine');
      await new Promise((r) => setTimeout(r, 450));
      setLitPad(null);
      await new Promise((r) => setTimeout(r, 200));
    }
    inputStartRef.current = performance.now();
    setPhase('input');
  };

  const launchLevel = (len, isReverse) => {
    const nextSeq = Array.from({ length: len }, () => Math.floor(Math.random() * 4));
    setSequence(nextSeq);
    playSequence(nextSeq, isReverse);
  };

  const handleStart = () => {
    haptics.tap();
    trialsRef.current = [];
    sessionStartRef.current = new Date().toISOString();
    setSpanLength(2);
    setReverseMode(false);
    launchLevel(2, false);
  };

  const handlePadTap = async (padId) => {
    if (phase !== 'input') return;
    haptics.tap();
    setLitPad(padId);
    playTone(PADS[padId].freq, 160, 'sine');
    setTimeout(() => setLitPad(null), 180);

    const nextUser = [...userSeq, padId];
    setUserSeq(nextUser);

    if (nextUser.length === sequence.length) {
      const expected = reverseMode ? [...sequence].reverse() : sequence;
      const isCorrect = expected.every((v, idx) => v === nextUser[idx]);
      const rtMs = Math.round(performance.now() - inputStartRef.current);

      trialsRef.current.push({
        trial_index: trialsRef.current.length,
        stimulus_code: `span_${spanLength}_${reverseMode ? 'reverse' : 'forward'}`,
        condition_type: reverseMode ? 'backward_span' : 'forward_span',
        is_correct: isCorrect,
        error_type: isCorrect ? 'none' : 'sequence_error',
        reaction_time_ms: rtMs,
        extra_payload: { max_span: spanLength },
      });

      if (isCorrect) {
        haptics.success();
        playSuccessChime();
        if (!reverseMode && spanLength < 4) {
          const nextLen = spanLength + 1;
          setSpanLength(nextLen);
          setTimeout(() => launchLevel(nextLen, false), 800);
          return;
        }
        if (!reverseMode) {
          setReverseMode(true);
          setSpanLength(2);
          setTimeout(() => launchLevel(2, true), 900);
          return;
        }
        if (reverseMode && spanLength < 3) {
          const nextLen = spanLength + 1;
          setSpanLength(nextLen);
          setTimeout(() => launchLevel(nextLen, true), 800);
          return;
        }
      } else {
        haptics.error();
        playGentleErrorTone();
      }

      setPhase('done');
      speak('Merci, test de mémoire terminé.');
      await submitOrQueueSession({
        session_uuid: crypto.randomUUID(),
        learner_uuid: learnerUuid,
        module_id: 6,
        pillar: 1,
        difficulty_level: spanLength,
        started_at: sessionStartRef.current,
        ended_at: new Date().toISOString(),
        trials: trialsRef.current,
      });
    }
  };

  return (
    <div style={styles.container}>
      <button aria-label="Retour" onClick={onExit} className="touch-target" style={styles.backBtn}>
        <ArrowLeft size={32} color="#f8fafc" />
      </button>

      {reverseMode && phase !== 'intro' && (
        <div style={styles.reverseBadge}>
          <ArrowRightLeft size={32} color="#f59e0b" />
        </div>
      )}

      {phase === 'intro' && (
        <button aria-label="Démarrer" onClick={handleStart} className="touch-target pulse-audio" style={styles.startBtn}>
          <Play size={72} color="#ffffff" fill="#ffffff" />
        </button>
      )}

      {(phase === 'showing' || phase === 'input') && (
        <div style={styles.simonGrid}>
          {PADS.map((pad) => (
            <button
              key={pad.id}
              aria-label={`Couleur ${pad.id}`}
              disabled={phase !== 'input'}
              onClick={() => handlePadTap(pad.id)}
              className="touch-target"
              style={{
                ...styles.pad,
                backgroundColor: pad.color,
                opacity: litPad === pad.id ? 1 : 0.45,
                transform: litPad === pad.id ? 'scale(1.06)' : 'scale(1)',
              }}
            />
          ))}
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
  reverseBadge: { position: 'absolute', top: '24px', right: '24px', backgroundColor: '#1e293b', padding: '14px', borderRadius: '50%', border: '2px solid #f59e0b' },
  startBtn: { width: '180px', height: '180px', borderRadius: '50%', backgroundColor: '#ec4899' },
  simonGrid: { display: 'grid', gridTemplateColumns: 'repeat(2, 140px)', gap: '24px' },
  pad: { width: '140px', height: '140px', borderRadius: '32px', transition: 'all 0.15s ease' },
  doneBtn: { width: '160px', height: '160px', borderRadius: '50%', backgroundColor: '#22c55e' },
};
