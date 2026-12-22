import React, { useEffect } from 'react';
import {
  AudioLines,
  Brain,
  Clock,
  Compass,
  Ear,
  Eye,
  Hand,
  Image,
  Layers,
  Mic,
  PenTool,
  Radio,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { haptics } from '../../services/haptics';
import { speak } from '../../services/speechEngine';

const LEARNER_MODULES = [
  { id: 1, color: '#3b82f6', Icon: Ear, voice: 'Test des sons proches' },
  { id: 2, color: '#6366f1', Icon: Mic, voice: 'Rimes et syllabes' },
  { id: 3, color: '#0ea5e9', Icon: Image, voice: 'Nommer les images vite' },
  { id: 4, color: '#f59e0b', Icon: Compass, voice: 'Jeu des directions' },
  { id: 5, color: '#a855f7', Icon: Eye, voice: 'Cercle bleu et tambour' },
  { id: 6, color: '#ec4899', Icon: Brain, voice: 'Mémoire des couleurs' },
  { id: 7, color: '#14b8a6', Icon: Hand, voice: 'Objets retournés' },
  { id: 8, color: '#22c55e', Icon: AudioLines, voice: 'Fusion des sons' },
  { id: 9, color: '#84cc16', Icon: Layers, voice: 'Histoires en images' },
  { id: 10, color: '#eab308', Icon: Clock, voice: 'Horloge de couleur' },
  { id: 11, color: '#f97316', Icon: PenTool, voice: 'Tracer avec le doigt' },
  { id: 12, color: '#06b6d4', Icon: Sparkles, voice: 'Mon imagier parlant' },
  { id: 13, color: '#ef4444', Icon: Radio, voice: 'Écouter dans le bruit' },
  { id: 14, color: '#8b5cf6', Icon: Volume2, voice: 'Mon compagnon vocal' },
];

export default function LearnerHome({ onSelectModule }) {
  useEffect(() => {
    speak('Touche une image colorée pour commencer un jeu.');
  }, []);

  return (
    <div style={styles.wrapper}>
      <div style={styles.grid}>
        {LEARNER_MODULES.map(({ id, color, Icon, voice }) => (
          <button
            key={id}
            aria-label={voice}
            onClick={() => {
              haptics.tap();
              speak(voice);
              onSelectModule(id);
            }}
            className="touch-target"
            style={{ ...styles.tile, backgroundColor: color }}
          >
            <Icon size={52} color="#ffffff" strokeWidth={2.4} />
          </button>
        ))}
      </div>
    </div>
  );
}

const styles = {
  wrapper: {
    minHeight: '100vh',
    padding: '84px 20px 32px',
    display: 'flex',
    justifyContent: 'center',
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))',
    gap: '20px',
    width: '100%',
    maxWidth: '720px',
    alignContent: 'start',
  },
  tile: {
    height: '120px',
    borderRadius: '28px',
    boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
  },
};
