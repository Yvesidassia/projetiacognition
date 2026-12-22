import React, { useEffect, useState } from 'react';
import { BarChart3, User, Wifi, WifiOff } from 'lucide-react';
import LearnerHome from './components/learner/LearnerHome';
import Module01Phonology from './components/learner/Module01Phonology';
import Module02Syllables from './components/learner/Module02Syllables';
import Module03RAN from './components/learner/Module03RAN';
import Module04Stroop from './components/learner/Module04Stroop';
import Module05CPT from './components/learner/Module05CPT';
import Module06MemorySpan from './components/learner/Module06MemorySpan';
import Module07Spatial from './components/learner/Module07Spatial';
import Module08SyllableFusion from './components/learner/Module08SyllableFusion';
import Module09AudioStories from './components/learner/Module09AudioStories';
import Module10VisualTimer from './components/learner/Module10VisualTimer';
import Module11Graphomotor from './components/learner/Module11Graphomotor';
import Module12PictureDictionary from './components/learner/Module12PictureDictionary';
import Module13NoisyAttention from './components/learner/Module13NoisyAttention';
import Module14VoiceCompanion from './components/learner/Module14VoiceCompanion';
import TrainerDashboard from './components/dashboard/TrainerDashboard';
import { syncPendingSessions } from './services/offlineStore';

const FALLBACK_UUID = '00000000-0000-4000-8000-000000000001';

const MODULE_MAP = {
  1: Module01Phonology,
  2: Module02Syllables,
  3: Module03RAN,
  4: Module04Stroop,
  5: Module05CPT,
  6: Module06MemorySpan,
  7: Module07Spatial,
  8: Module08SyllableFusion,
  9: Module09AudioStories,
  10: Module10VisualTimer,
  11: Module11Graphomotor,
  12: Module12PictureDictionary,
  13: Module13NoisyAttention,
  14: Module14VoiceCompanion,
};

export default function App() {
  const [mode, setMode] = useState('learner'); // learner | trainer
  const [activeModule, setActiveModule] = useState(null);
  const [learnerUuid, setLearnerUuid] = useState(
    () => localStorage.getItem('cognialpha_learner_uuid') || FALLBACK_UUID
  );
  const [online, setOnline] = useState(navigator.onLine);

  useEffect(() => {
    const handleOnline = () => {
      setOnline(true);
      syncPendingSessions();
    };
    const handleOffline = () => setOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    syncPendingSessions();

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const handleSelectLearner = (uuid) => {
    setLearnerUuid(uuid);
    localStorage.setItem('cognialpha_learner_uuid', uuid);
  };

  const renderLearnerContent = () => {
    if (!activeModule) {
      return <LearnerHome onSelectModule={setActiveModule} />;
    }
    const ModuleComponent = MODULE_MAP[activeModule];
    if (!ModuleComponent) {
      return <LearnerHome onSelectModule={setActiveModule} />;
    }
    return <ModuleComponent learnerUuid={learnerUuid} onExit={() => setActiveModule(null)} />;
  };

  return (
    <div>
      {!activeModule && (
        <div style={styles.topBar}>
          <div style={styles.statusIcon} title={online ? 'En ligne' : 'Hors-ligne'}>
            {online ? <Wifi size={20} color="#22c55e" /> : <WifiOff size={20} color="#f59e0b" />}
          </div>

          <button
            aria-label={mode === 'learner' ? 'Mode Formateur' : 'Mode Apprenant'}
            onClick={() => setMode(mode === 'learner' ? 'trainer' : 'learner')}
            className="touch-target"
            style={styles.switchBtn}
          >
            {mode === 'learner' ? <BarChart3 size={24} color="#cbd5e1" /> : <User size={24} color="#3b82f6" />}
          </button>
        </div>
      )}

      {mode === 'learner' ? (
        renderLearnerContent()
      ) : (
        <TrainerDashboard activeLearnerUuid={learnerUuid} onSelectLearner={handleSelectLearner} />
      )}
    </div>
  );
}

const styles = {
  topBar: {
    position: 'fixed',
    top: '12px',
    right: '16px',
    left: '16px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    zIndex: 50,
    pointerEvents: 'none',
  },
  statusIcon: {
    backgroundColor: '#1e293b',
    padding: '10px',
    borderRadius: '50%',
    border: '1px solid #334155',
    pointerEvents: 'auto',
  },
  switchBtn: {
    backgroundColor: '#1e293b',
    width: '56px',
    height: '56px',
    minWidth: '56px',
    minHeight: '56px',
    borderRadius: '18px',
    border: '1px solid #334155',
    pointerEvents: 'auto',
  },
};
