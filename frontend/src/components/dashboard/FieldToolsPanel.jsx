import React, { useRef, useState } from 'react';
import {
  FileSpreadsheet,
  FileText,
  MessageCircle,
  PlayCircle,
  Printer,
  Upload,
} from 'lucide-react';
import { speak } from '../../services/speechEngine';

const XLSFORM_CSV = [
  'type,name,label::French (fr),required',
  'text,learner_name,Nom ou code apprenant,yes',
  'text,center_code,Code du centre,yes',
  'integer,mclm_items_per_min,MCLM (items corrects / min),yes',
  'integer,bd_mirror_errors,Nombre de confusions miroir b/d,yes',
  'select_one yesno,phonology_alert,Difficulté phonologique observée ?,yes',
  'select_one yesno,attention_alert,Difficulté attentionnelle observée ?,yes',
].join('\n');

export default function FieldToolsPanel({ activeLearner, radar, plan, onImported }) {
  const fileRef = useRef(null);
  const [importMsg, setImportMsg] = useState('');
  const [capsulePlaying, setCapsulePlaying] = useState(false);

  const downloadFile = (filename, content, mime) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadKoboTemplate = () => {
    downloadFile('cognialpha_kobo_xlsform.csv', XLSFORM_CSV, 'text/csv;charset=utf-8;');
  };

  const handleKoboImport = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter((l) => l.trim());
    if (lines.length < 2) {
      setImportMsg('Fichier CSV KoboCollect vide ou invalide.');
      return;
    }
    const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
    let importedCount = 0;

    const existingLearners = JSON.parse(localStorage.getItem('cognialpha_local_learners') || '[]');
    const allMetrics = JSON.parse(localStorage.getItem('cognialpha_local_metrics') || '{}');

    for (let i = 1; i < lines.length; i += 1) {
      const cols = lines[i].split(',').map((c) => c.trim());
      const row = {};
      headers.forEach((h, idx) => { row[h] = cols[idx] || ''; });
      const name = row.learner_name || row.nom || `Terrain-${i}`;
      const uuid = crypto.randomUUID();
      existingLearners.unshift({
        learner_uuid: uuid,
        full_name: `${name} (Kobo)`,
        center_code: row.center_code || 'TERRAIN',
        preferred_language: 'fr',
        created_at: new Date().toISOString(),
      });

      const mclm = Math.max(1, Number(row.mclm_items_per_min || 25));
      const bdErr = Math.max(0, Number(row.bd_mirror_errors || 0));
      const rtMs = Math.round(60000 / mclm);
      const nowIso = new Date().toISOString();

      allMetrics[uuid] = [
        {
          learner_uuid: uuid,
          session_uuid: `kobo-${uuid}`,
          module_id: 3,
          trial_index: 0,
          stimulus_code: 'kobo_ran_mclm',
          condition_type: 'kobo_field',
          is_correct: mclm >= 20,
          error_type: mclm >= 20 ? 'none' : 'pause',
          reaction_time_ms: rtMs,
          recorded_at: nowIso,
        },
        ...Array.from({ length: Math.max(1, bdErr) }).map((_, k) => ({
          learner_uuid: uuid,
          session_uuid: `kobo-${uuid}`,
          module_id: 7,
          trial_index: k,
          stimulus_code: 'kobo_bd_mirror',
          condition_type: 'kobo_field',
          is_correct: bdErr === 0,
          error_type: bdErr > 0 ? 'mirror' : 'none',
          reaction_time_ms: 1400,
          recorded_at: nowIso,
        })),
      ];
      importedCount += 1;
    }

    localStorage.setItem('cognialpha_local_learners', JSON.stringify(existingLearners));
    localStorage.setItem('cognialpha_local_metrics', JSON.stringify(allMetrics));
    setImportMsg(`${importedCount} grille(s) KoboCollect importée(s) avec succès.`);
    onImported?.();
  };

  const handlePrintRanBoard = () => {
    const win = window.open('', '_blank', 'width=850,height=700');
    if (!win) return;
    const items = ['☀️ Soleil', '🐟 Poisson', '🏠 Maison', '🌳 Arbre'];
    const cells = Array.from({ length: 16 }, (_, i) => items[i % items.length]);
    win.document.write(`
      <html><head><title>Planche RAN Imprimable</title>
      <style>
        body { font-family: sans-serif; padding: 32px; color: #111; }
        h1 { font-size: 20px; margin-bottom: 8px; }
        .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 18px; margin-top: 24px; }
        .cell { border: 2px solid #334155; border-radius: 16px; padding: 28px 12px; text-align: center; font-size: 38px; }
      </style></head><body>
      <h1>CogniAlpha — Planche de Dénomination Rapide (RAN)</h1>
      <p>Consigne animateur : Chronométrer 60s et compter les items nommés correctement (MCLM).</p>
      <div class="grid">${cells.map((c) => `<div class="cell">${c.split(' ')[0]}</div>`).join('')}</div>
      <script>window.print();</script></body></html>
    `);
    win.document.close();
  };

  const handlePrintNeuroSheet = () => {
    const win = window.open('', '_blank', 'width=850,height=750');
    if (!win) return;
    const name = activeLearner?.full_name || 'Apprenant';
    const recs = plan?.trainer_recommendations || 'Séances courtes multisensorielles (10-15 min) avec code couleur syllabique.';
    win.document.write(`
      <html><head><title>Fiche Neuro-Adaptée — ${name}</title>
      <style>
        body { font-family: Verdana, sans-serif; padding: 36px; line-height: 1.8; letter-spacing: 0.06em; color: #0f172a; }
        .box { border: 2px solid #3b82f6; border-radius: 16px; padding: 20px; margin-top: 16px; background: #f8fafc; }
        .syl1 { color: #2563eb; font-weight: bold; font-size: 26px; }
        .syl2 { color: #dc2626; font-weight: bold; font-size: 26px; }
      </style></head><body>
      <h1>Fiche Neuro-Adaptée — ${name}</h1>
      <p><strong>MCLM :</strong> ${radar?.mclm ?? 0} items/min • <strong>Confusions miroir :</strong> ${radar?.bd_mirror_errors ?? 0}</p>
      <div class="box">
        <h2>Recommandations IA</h2>
        <p>${recs}</p>
      </div>
      <div class="box">
        <h2>Atelier Couleur Syllabique (Code Bleu / Rouge)</h2>
        <p><span class="syl1">MA</span> - <span class="syl2">MA</span> &nbsp;&nbsp;|&nbsp;&nbsp; <span class="syl1">PA</span> - <span class="syl2">PA</span> &nbsp;&nbsp;|&nbsp;&nbsp; <span class="syl1">BA</span> - <span class="syl2">NANE</span></p>
      </div>
      <script>window.print();</script></body></html>
    `);
    win.document.close();
  };

  const handlePlayCapsule = async () => {
    setCapsulePlaying(true);
    await speak(
      `Capsule audio-visuelle personnalisée. Écoute et répète lentement : ma... ma... pa... pa... ba... na... ne. Très bien !`,
      { rate: 0.82 }
    );
    setCapsulePlaying(false);
  };

  const handleWhatsAppShare = () => {
    const name = activeLearner?.full_name || 'Apprenant';
    const msg = encodeURIComponent(
      `🎯 Micro-exercice CogniAlpha pour ${name} :\n` +
      `1️⃣ Écoute et tape les syllabes de : BA-NA-NE (3 coups)\n` +
      `2️⃣ Trouve 2 objets ronds autour de toi et nomme-les à voix haute.\n` +
      `⏱️ Durée : ${plan?.recommended_session_minutes || 10} min.`
    );
    window.open(`https://wa.me/?text=${msg}`, '_blank');
  };

  return (
    <div style={styles.card}>
      <h3 style={styles.title}>Outils Terrain, KoboCollect, Fiches Neuro-Adaptées & WhatsApp</h3>
      <div style={styles.btnGrid}>
        <button onClick={handleDownloadKoboTemplate} style={styles.toolBtn}>
          <FileSpreadsheet size={16} color="#38bdf8" /> Modèle XLSForm KoboCollect
        </button>

        <input ref={fileRef} type="file" accept=".csv" onChange={handleKoboImport} style={{ display: 'none' }} />
        <button onClick={() => fileRef.current?.click()} style={styles.toolBtn}>
          <Upload size={16} color="#a855f7" /> Importer CSV KoboCollect
        </button>

        <button onClick={handlePrintRanBoard} style={styles.toolBtn}>
          <Printer size={16} color="#f59e0b" /> Planche RAN Imprimable
        </button>

        <button onClick={handlePrintNeuroSheet} style={styles.toolBtn}>
          <FileText size={16} color="#3b82f6" /> Fiche Neuro-Adaptée (PDF)
        </button>

        <button onClick={handlePlayCapsule} disabled={capsulePlaying} style={styles.toolBtn}>
          <PlayCircle size={16} color="#ec4899" /> {capsulePlaying ? 'Capsule en cours...' : 'Capsule Audio-Visuelle IA'}
        </button>

        <button onClick={handleWhatsAppShare} style={{ ...styles.toolBtn, borderColor: '#22c55e' }}>
          <MessageCircle size={16} color="#22c55e" /> Micro-exercice WhatsApp
        </button>
      </div>
      {importMsg && <p style={{ margin: '8px 0 0', fontSize: '13px', color: '#86efac' }}>{importMsg}</p>}
    </div>
  );
}

const styles = {
  card: {
    backgroundColor: '#1e293b',
    borderRadius: '16px',
    padding: '20px',
    border: '1px solid #334155',
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  title: { margin: 0, fontSize: '16px', color: '#f8fafc' },
  btnGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
    gap: '10px',
  },
  toolBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
    padding: '11px 14px',
    borderRadius: '10px',
    backgroundColor: '#0f172a',
    border: '1px solid #334155',
    color: '#e2e8f0',
    fontSize: '13px',
    fontWeight: 600,
    cursor: 'pointer',
  },
};
