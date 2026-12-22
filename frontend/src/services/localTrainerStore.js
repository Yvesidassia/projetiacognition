/**
 * Stockage local de secours (localStorage) pour le Tableau de bord Formateur
 * lorsque l'API FastAPI n'est pas déployée (ex: hébergement statique Netlify/Vercel).
 */
const LEARNERS_KEY = 'cognialpha_local_learners';
const METRICS_KEY = 'cognialpha_local_metrics';
const DEFAULT_UUID = '00000000-0000-4000-8000-000000000001';

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

export const localTrainerStore = {
  listLearners() {
    const list = readJson(LEARNERS_KEY, []);
    const metrics = readJson(METRICS_KEY, {});
    const hasDefaultInList = list.some((l) => l.learner_uuid === DEFAULT_UUID);
    if (!hasDefaultInList && (list.length === 0 || (metrics[DEFAULT_UUID] && metrics[DEFAULT_UUID].length > 0))) {
      const def = {
        learner_uuid: DEFAULT_UUID,
        full_name: 'Apprenant par défaut',
        center_code: 'CENTRE-01',
        preferred_language: 'fr',
        age_band: null,
        created_at: new Date().toISOString(),
      };
      const updated = [...list, def];
      writeJson(LEARNERS_KEY, updated);
      return updated;
    }
    return list;
  },

  createLearner({ full_name, center_code = 'CENTRE-01', preferred_language = 'fr' }) {
    const learners = this.listLearners();
    const created = {
      learner_uuid: crypto.randomUUID(),
      full_name,
      center_code,
      preferred_language,
      age_band: null,
      created_at: new Date().toISOString(),
    };
    writeJson(LEARNERS_KEY, [created, ...learners]);
    return created;
  },

  seedDemoLearner() {
    const created = this.createLearner({
      full_name: 'Moussa Traoré (Démo)',
      center_code: 'CENTRE-01',
      preferred_language: 'fr',
    });
    const allMetrics = readJson(METRICS_KEY, {});
    const now = Date.now();
    const periods = [
      { daysAgo: 28, acc: 0.55, rt: 1680 },
      { daysAgo: 14, acc: 0.68, rt: 1420 },
      { daysAgo: 1, acc: 0.78, rt: 1180 },
    ];
    const records = [];
    periods.forEach((p, pIdx) => {
      const recordedAt = new Date(now - p.daysAgo * 86400000).toISOString();
      [1, 4, 5, 6, 7].forEach((modId) => {
        for (let t = 0; t < 4; t += 1) {
          const ok = t / 4 < p.acc;
          records.push({
            learner_uuid: created.learner_uuid,
            session_uuid: `demo-s-${pIdx}-${modId}`,
            module_id: modId,
            trial_index: t,
            stimulus_code: `demo_m${modId}_t${t}`,
            condition_type: modId === 4 && t % 2 === 1 ? 'incongruent' : 'standard',
            is_correct: ok,
            error_type: ok ? 'none' : modId === 1 ? 'voicing' : 'commission',
            reaction_time_ms: p.rt + t * 95,
            recorded_at: recordedAt,
          });
        }
      });
    });
    allMetrics[created.learner_uuid] = records;
    writeJson(METRICS_KEY, allMetrics);
    return created;
  },

  getMetrics(learnerUuid) {
    const all = readJson(METRICS_KEY, {});
    return all[learnerUuid] || [];
  },

  computeRadar(learnerUuid) {
    const rows = this.getMetrics(learnerUuid);
    const scoreOf = (mods) => {
      const sub = rows.filter((r) => mods.includes(r.module_id));
      if (sub.length === 0) return 50;
      const acc = sub.filter((r) => r.is_correct).length / sub.length;
      const avgRt = sub.reduce((a, r) => a + r.reaction_time_ms, 0) / sub.length;
      const speed = Math.max(0, Math.min(1, 1 - (avgRt - 600) / 3000));
      return Math.round((acc * 75 + speed * 25) * 10) / 10;
    };
    const avgRt = rows.length
      ? Math.round((rows.reduce((a, r) => a + r.reaction_time_ms, 0) / rows.length) * 10) / 10
      : 0;
    const ranRows = rows.filter((r) => r.module_id === 3);
    const speedSrc = ranRows.length > 0 ? ranRows : rows;
    const totalCorrect = speedSrc.filter((r) => r.is_correct).length;
    const totalMin = speedSrc.reduce((a, r) => a + Math.max(200, r.reaction_time_ms), 0) / 60000;
    const mclm = totalMin > 0 ? Math.round((totalCorrect / totalMin) * 10) / 10 : 0;
    const bd_mirror_errors = rows.filter((r) => r.error_type === 'mirror').length;

    return {
      learner_uuid: learnerUuid,
      phonology_score: scoreOf([1, 2, 3]),
      working_memory_score: scoreOf([6, 9]),
      sustained_attention_score: scoreOf([5, 13]),
      inhibition_score: scoreOf([4]),
      visuospatial_score: scoreOf([7]),
      avg_reaction_time_ms: avgRt,
      total_trials: rows.length,
      mclm,
      bd_mirror_errors,
    };
  },

  computeLongitudinal(learnerUuid) {
    const rows = [...this.getMetrics(learnerUuid)].sort(
      (a, b) => new Date(a.recorded_at) - new Date(b.recorded_at)
    );
    if (rows.length === 0) return [];
    const firstMs = new Date(rows[0].recorded_at).getTime();
    const buckets = {};
    rows.forEach((r) => {
      const idx = Math.max(0, Math.floor((new Date(r.recorded_at).getTime() - firstMs) / (14 * 86400000)));
      buckets[idx] = buckets[idx] || [];
      buckets[idx].push(r);
    });
    const scoreItems = (items, mods) => {
      const sub = items.filter((r) => mods.includes(r.module_id));
      if (sub.length === 0) return 50;
      const acc = sub.filter((r) => r.is_correct).length / sub.length;
      const avgRt = sub.reduce((a, r) => a + r.reaction_time_ms, 0) / sub.length;
      const speed = Math.max(0, Math.min(1, 1 - (avgRt - 600) / 3000));
      return Math.round((acc * 75 + speed * 25) * 10) / 10;
    };

    return Object.keys(buckets)
      .sort((a, b) => Number(a) - Number(b))
      .map((idxStr) => {
        const idx = Number(idxStr);
        const items = buckets[idx];
        return {
          period_label: `S${idx * 2 + 1}-S${idx * 2 + 2}`,
          period_start: new Date(firstMs + idx * 14 * 86400000).toISOString().slice(0, 10),
          phonology_score: scoreItems(items, [1, 2, 3]),
          attention_score: scoreItems(items, [5, 13]),
          inhibition_score: scoreItems(items, [4]),
          avg_rt_ms: Math.round(items.reduce((a, r) => a + r.reaction_time_ms, 0) / items.length),
          trial_count: items.length,
        };
      });
  },

  classify(learnerUuid) {
    const r = this.computeRadar(learnerUuid);
    const dys = r.phonology_score < 60 || (r.phonology_score < 68 && r.avg_reaction_time_ms > 1500);
    const att = r.sustained_attention_score < 60 || r.inhibition_score < 60;
    let dominant_profile = 'typical';
    let severity_level = 'low';
    let confidence_score = 0.88;
    let rationale_summary = `Profil équilibré : phonologie (${r.phonology_score}), mémoire (${r.working_memory_score}), attention (${r.sustained_attention_score}), inhibition (${r.inhibition_score}).`;

    if (dys && att) {
      dominant_profile = 'mixed_risk';
      severity_level = r.phonology_score < 45 || r.sustained_attention_score < 45 ? 'high' : 'moderate';
      confidence_score = 0.86;
      rationale_summary = `Profil mixte détecté : fragilité phonologique (${r.phonology_score}/100, latence ${r.avg_reaction_time_ms} ms) et déficit d'attention/inhibition.`;
    } else if (dys) {
      dominant_profile = 'dyslexic_risk';
      severity_level = r.phonology_score < 45 ? 'high' : 'moderate';
      confidence_score = 0.84;
      rationale_summary = `Profil à dominante phonologique : score phonologique à ${r.phonology_score}/100 (latence ${r.avg_reaction_time_ms} ms).`;
    } else if (att) {
      dominant_profile = 'attentional_risk';
      severity_level = r.sustained_attention_score < 45 || r.inhibition_score < 45 ? 'high' : 'moderate';
      confidence_score = 0.82;
      rationale_summary = `Profil à dominante attentionnelle : attention ${r.sustained_attention_score}/100, inhibition ${r.inhibition_score}/100.`;
    }

    return {
      learner_uuid: learnerUuid,
      dominant_profile,
      severity_level,
      confidence_score,
      ...r,
      rationale_summary,
      created_at: new Date().toISOString(),
    };
  },

  remediationPlan(learnerUuid) {
    const alert = this.classify(learnerUuid);
    const plans = {
      dyslexic_risk: {
        recommended_session_minutes: 15,
        priority_modules: [8, 11, 12],
        trainer_recommendations:
          'Privilégier des séances de 15 minutes. Renforcer la fusion syllabique multisensorielle (Mod. 8) et la graphomotricité guidée (Mod. 11).',
      },
      attentional_risk: {
        recommended_session_minutes: 10,
        priority_modules: [10, 13, 14],
        trainer_recommendations:
          'Fractionner en blocs de 10 minutes avec le minuteur visuel (Mod. 10) et travailler l’attention en milieu bruyant (Mod. 13).',
      },
      mixed_risk: {
        recommended_session_minutes: 10,
        priority_modules: [10, 8, 14, 13],
        trainer_recommendations:
          'Alerte prioritaire : séances de 10 minutes avec pauses fréquentes. Combiner fusion syllabique (Mod. 8) et compagnon vocal (Mod. 14).',
      },
      typical: {
        recommended_session_minutes: 20,
        priority_modules: [9, 12],
        trainer_recommendations:
          'Progression régulière. Poursuivre l’imagier personnel (Mod. 12) et les histoires séquentielles (Mod. 9).',
      },
    };
    const chosen = plans[alert.dominant_profile] || plans.typical;
    return {
      learner_uuid: learnerUuid,
      ...chosen,
      ai_generated_by: 'local-neuro-engine',
      created_at: new Date().toISOString(),
    };
  },

  exportCsvString() {
    const all = readJson(METRICS_KEY, {});
    const header = 'learner_uuid,session_uuid,module_id,trial_index,stimulus_code,condition_type,is_correct,error_type,reaction_time_ms,recorded_at';
    const lines = [header];
    Object.values(all).forEach((rows) => {
      rows.forEach((r) => {
        lines.push([
          r.learner_uuid,
          r.session_uuid,
          r.module_id,
          r.trial_index,
          r.stimulus_code,
          r.condition_type,
          r.is_correct ? 1 : 0,
          r.error_type || 'none',
          r.reaction_time_ms,
          r.recorded_at,
        ].join(','));
      });
    });
    return lines.join('\n');
  },
};
