import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Fish, Home, RotateCcw, Sun, Utensils, Volume2 } from 'lucide-react';
import { haptics } from '../../services/haptics';
import { playGentleErrorTone, playSuccessChime, speak } from '../../services/speechEngine';
import { submitOrQueueSession } from '../../services/offlineStore';

const STORY_STEPS = [
  { order: 0, code: 'sun', Icon: Sun, color: '#f59e0b' },
  { order: 1, code: 'fish', Icon: Fish, color: '#0ea5e9' },
  { order: 2, code: 'meal', Icon: Utensils, color: '#22c55e' },
  { order: 3, code: 'home', Icon: Home, color: '#ef4444' },
];

// Ordre mélangé déterministe à l'écran
const SHUFFLED_CARDS = [STORY_STEPS[2], STORY_STEPS[0], STORY_STEPS[3], STORY_STEPS[1]];

export default function Module09AudioStories({ learnerUuid, onExit }) {
  const [selectedOrder, setSelectedOrder] = useState([]);
  const [done, setDone] = useState(false);
  const startRef = useRef(performance.now());

  const playStory = () => {
    speak('Le matin le soleil se lève. Ensuite on achète un poisson. Puis on prépare le repas. Enfin on rentre à la maison.');
  };

  useEffect(() => {
    playStory();
    return () => window.speechSynthesis?.cancel();
  }, []);

  const handleCardTap = async (card) => {
    if (done || selectedOrder.includes(card.order)) return;
    const expectedNext = selectedOrder.length;

    if (card.order === expectedNext) {
      haptics.success();
      playSuccessChime();
      const next = [...selectedOrder, card.order];
      setSelectedOrder(next);

      if (next.length === STORY_STEPS.length) {
        setDone(true);
        speak('Bravo, l’histoire est dans le bon ordre.');
        await submitOrQueueSession({
          session_uuid: crypto.randomUUID(),
          learner_uuid: learnerUuid,
          module_id: 9,
          pillar: 2,
          difficulty_level: 1,
          started_at: new Date().toISOString(),
          ended_at: new Date().toISOString(),
          trials: [
            {
              trial_index: 0,
              stimulus_code: 'story_4_cards',
              condition_type: 'narrative_sequence',
              is_correct: true,
              error_type: 'none',
              reaction_time_ms: Math.round(performance.now() - startRef.current),
            },
          ],
        });
      }
    } else {
      haptics.error();
      playGentleErrorTone();
    }
  };

  const handleReset = () => {
    haptics.tap();
    setSelectedOrder([]);
    setDone(false);
    startRef.current = performance.now();
    playStory();
  };

  return (
    <div style={styles.container}>
      <button aria-label="Retour" onClick={onExit} className="touch-target" style={styles.backBtn}>
        <ArrowLeft size={32} color="#f8fafc" />
      </button>

      <button aria-label="Écouter l'histoire" onClick={playStory} className="touch-target" style={styles.audioBtn}>
        <Volume2 size={44} color="#ffffff" />
      </button>

      <div style={styles.grid}>
        {SHUFFLED_CARDS.map((card) => {
          const IconComp = card.Icon;
          const placed = selectedOrder.includes(card.order);
          return (
            <button
              key={card.code}
              aria-label={card.code}
              onClick={() => handleCardTap(card)}
              className="touch-target"
              style={{
                ...styles.card,
                borderColor: placed ? '#22c55e' : '#334155',
                opacity: placed ? 0.45 : 1,
              }}
            >
              <IconComp size={68} color={card.color} />
            </button>
          );
        })}
      </div>

      {done && (
        <button aria-label="Recommencer" onClick={handleReset} className="touch-target" style={styles.doneBtn}>
          <RotateCcw size={48} color="#ffffff" />
        </button>
      )}
    </div>
  );
}

const styles = {
  container: { minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '32px', padding: '24px', position: 'relative' },
  backBtn: { position: 'absolute', top: '20px', left: '20px', backgroundColor: '#334155', width: '64px', height: '64px' },
  audioBtn: { width: '100px', height: '100px', borderRadius: '50%', backgroundColor: '#84cc16' },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(2, 148px)', gap: '20px' },
  card: { width: '148px', height: '148px', borderRadius: '28px', backgroundColor: '#1e293b', border: '4px solid #334155' },
  doneBtn: { width: '110px', height: '110px', borderRadius: '50%', backgroundColor: '#22c55e' },
};
