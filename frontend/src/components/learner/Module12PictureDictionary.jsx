import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Camera, Mic, Play, Square, Volume2 } from 'lucide-react';
import { haptics } from '../../services/haptics';
import { playSuccessChime, speak } from '../../services/speechEngine';

export default function Module12PictureDictionary({ onExit }) {
  const [photoUrl, setPhotoUrl] = useState(null);
  const [audioUrl, setAudioUrl] = useState(null);
  const [recording, setRecording] = useState(false);
  const fileInputRef = useRef(null);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);

  useEffect(() => {
    speak('Prends une photo d’un objet, puis appuie sur le micro pour dire son nom.');
    return () => window.speechSynthesis?.cancel();
  }, []);

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoUrl(URL.createObjectURL(file));
    haptics.success();
    speak('Belle photo. Maintenant appuie sur le micro et dis le nom de l’objet.');
  };

  const toggleRecord = async () => {
    if (recording) {
      recorderRef.current?.stop();
      setRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        setAudioUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach((t) => t.stop());
        haptics.success();
        playSuccessChime();
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      haptics.tap();
    } catch {
      speak('Le micro n’est pas disponible.');
    }
  };

  const playRecorded = () => {
    if (!audioUrl) return;
    haptics.tap();
    const audio = new Audio(audioUrl);
    audio.play();
  };

  const playSlowSyllables = () => {
    if (!audioUrl) return;
    haptics.syllablePulse();
    const audio = new Audio(audioUrl);
    audio.playbackRate = 0.65;
    audio.play();
  };

  return (
    <div style={styles.container}>
      <button aria-label="Retour" onClick={onExit} className="touch-target" style={styles.backBtn}>
        <ArrowLeft size={32} color="#f8fafc" />
      </button>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handlePhotoChange}
        style={{ display: 'none' }}
      />

      <button
        aria-label="Prendre photo"
        onClick={() => fileInputRef.current?.click()}
        className="touch-target"
        style={styles.photoBox}
      >
        {photoUrl ? (
          <img src={photoUrl} alt="" style={styles.img} />
        ) : (
          <Camera size={72} color="#06b6d4" />
        )}
      </button>

      <div style={styles.controls}>
        <button
          aria-label="Enregistrer"
          onClick={toggleRecord}
          className={`touch-target ${recording ? 'pulse-audio' : ''}`}
          style={{ ...styles.btn, backgroundColor: recording ? '#ef4444' : '#3b82f6' }}
        >
          {recording ? <Square size={44} color="#ffffff" fill="#ffffff" /> : <Mic size={48} color="#ffffff" />}
        </button>

        {audioUrl && (
          <>
            <button aria-label="Écouter" onClick={playRecorded} className="touch-target" style={{ ...styles.btn, backgroundColor: '#22c55e' }}>
              <Play size={44} color="#ffffff" fill="#ffffff" />
            </button>
            <button aria-label="Écouter lentement" onClick={playSlowSyllables} className="touch-target" style={{ ...styles.btn, backgroundColor: '#a855f7' }}>
              <Volume2 size={44} color="#ffffff" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}

const styles = {
  container: { minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '40px', padding: '24px', position: 'relative' },
  backBtn: { position: 'absolute', top: '20px', left: '20px', backgroundColor: '#334155', width: '64px', height: '64px' },
  photoBox: { width: '240px', height: '240px', borderRadius: '36px', backgroundColor: '#1e293b', border: '4px dashed #06b6d4', overflow: 'hidden', padding: 0 },
  img: { width: '100%', height: '100%', objectFit: 'cover' },
  controls: { display: 'flex', gap: '20px' },
  btn: { width: '104px', height: '104px', borderRadius: '50%' },
};
