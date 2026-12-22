import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, Eraser } from 'lucide-react';
import { haptics } from '../../services/haptics';
import { playSuccessChime, playTone, speak } from '../../services/speechEngine';
import { submitOrQueueSession } from '../../services/offlineStore';

export default function Module11Graphomotor({ learnerUuid, onExit }) {
  const canvasRef = useRef(null);
  const drawingRef = useRef(false);
  const startTimeRef = useRef(0);
  const [strokeCount, setStrokeCount] = useState(0);

  const drawGuide = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Guide en pointillés (cercle pré-alphabétique)
    ctx.save();
    ctx.setLineDash([12, 12]);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(160, 160, 95, 0, Math.PI * 2);
    ctx.stroke();

    // Point de départ vert en haut
    ctx.setLineDash([]);
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc(160, 65, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  useEffect(() => {
    drawGuide();
    speak('Suis le chemin en pointillés avec ton doigt en partant du point vert.');
    return () => window.speechSynthesis?.cancel();
  }, []);

  const getPos = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * 320,
      y: ((e.clientY - rect.top) / rect.height) * 320,
    };
  };

  const handlePointerDown = (e) => {
    drawingRef.current = true;
    if (strokeCount === 0) startTimeRef.current = performance.now();
    const ctx = canvasRef.current.getContext('2d');
    const { x, y } = getPos(e);
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    haptics.tap();
  };

  const handlePointerMove = (e) => {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    const { x, y } = getPos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    setStrokeCount((c) => c + 1);
    playTone(520, 90, 'sine');
  };

  const handleValidate = async () => {
    haptics.success();
    playSuccessChime();
    speak('Très beau tracé.');
    await submitOrQueueSession({
      session_uuid: crypto.randomUUID(),
      learner_uuid: learnerUuid,
      module_id: 11,
      pillar: 2,
      difficulty_level: 1,
      started_at: new Date().toISOString(),
      ended_at: new Date().toISOString(),
      trials: [
        {
          trial_index: 0,
          stimulus_code: 'trace_circle',
          condition_type: 'graphomotor',
          is_correct: strokeCount > 0,
          error_type: 'none',
          reaction_time_ms: startTimeRef.current ? Math.round(performance.now() - startTimeRef.current) : 1500,
        },
      ],
    });
  };

  return (
    <div style={styles.container}>
      <button aria-label="Retour" onClick={onExit} className="touch-target" style={styles.backBtn}>
        <ArrowLeft size={32} color="#f8fafc" />
      </button>

      <canvas
        ref={canvasRef}
        width={320}
        height={320}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        style={styles.canvas}
      />

      <div style={styles.actions}>
        <button
          aria-label="Effacer"
          onClick={() => {
            haptics.tap();
            setStrokeCount(0);
            drawGuide();
          }}
          className="touch-target"
          style={{ ...styles.btn, backgroundColor: '#475569' }}
        >
          <Eraser size={44} color="#ffffff" />
        </button>

        <button
          aria-label="Valider"
          onClick={handleValidate}
          className="touch-target"
          style={{ ...styles.btn, backgroundColor: '#22c55e' }}
        >
          <Check size={48} color="#ffffff" strokeWidth={3} />
        </button>
      </div>
    </div>
  );
}

const styles = {
  container: { minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '32px', position: 'relative' },
  backBtn: { position: 'absolute', top: '20px', left: '20px', backgroundColor: '#334155', width: '64px', height: '64px' },
  canvas: { width: '320px', height: '320px', backgroundColor: '#1e293b', borderRadius: '32px', border: '4px solid #334155', touchAction: 'none' },
  actions: { display: 'flex', gap: '28px' },
  btn: { width: '112px', height: '96px', borderRadius: '28px' },
};
