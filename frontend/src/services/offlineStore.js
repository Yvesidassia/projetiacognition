/**
 * Stockage local IndexedDB + File d'attente de synchronisation différée.
 * Garantit un fonctionnement 100% hors-ligne sur tablette/mobile.
 */
const DB_NAME = 'cognialpha_offline_db';
const DB_VERSION = 1;
const STORE_SESSIONS = 'pending_sessions';

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_SESSIONS)) {
        db.createObjectStore(STORE_SESSIONS, { keyPath: 'session_uuid' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveSessionOffline(sessionPayload) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_SESSIONS, 'readwrite');
    tx.objectStore(STORE_SESSIONS).put(sessionPayload);
    tx.oncomplete = () => resolve(sessionPayload.session_uuid);
    tx.onerror = () => reject(tx.error);
  });
}

export async function getPendingSessions() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_SESSIONS, 'readonly');
    const req = tx.objectStore(STORE_SESSIONS).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

export async function clearSyncedSessions(uuids) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_SESSIONS, 'readwrite');
    const store = tx.objectStore(STORE_SESSIONS);
    uuids.forEach((id) => store.delete(id));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/**
 * Enregistre la session localement puis tente une synchronisation immédiate
 * si le réseau est disponible. Sinon, elle reste en file d'attente.
 */
function mirrorMetricsLocally(sessionPayload) {
  try {
    const key = 'cognialpha_local_metrics';
    const raw = localStorage.getItem(key);
    const all = raw ? JSON.parse(raw) : {};
    const list = all[sessionPayload.learner_uuid] || [];
    const nowIso = sessionPayload.ended_at || new Date().toISOString();
    (sessionPayload.trials || []).forEach((t) => {
      list.push({
        learner_uuid: sessionPayload.learner_uuid,
        session_uuid: sessionPayload.session_uuid,
        module_id: sessionPayload.module_id,
        trial_index: t.trial_index,
        stimulus_code: t.stimulus_code,
        condition_type: t.condition_type,
        is_correct: t.is_correct,
        error_type: t.error_type || 'none',
        reaction_time_ms: t.reaction_time_ms,
        recorded_at: t.recorded_at || nowIso,
      });
    });
    all[sessionPayload.learner_uuid] = list;
    localStorage.setItem(key, JSON.stringify(all));
  } catch {
    // Ignore quota errors
  }
}

export async function submitOrQueueSession(sessionPayload) {
  mirrorMetricsLocally(sessionPayload);
  await saveSessionOffline({ ...sessionPayload, offline_recorded: !navigator.onLine });
  return syncPendingSessions();
}

export async function syncPendingSessions() {
  if (!navigator.onLine) {
    const pending = await getPendingSessions();
    return { synced: 0, pending: pending.length };
  }
  const pending = await getPendingSessions();
  if (pending.length === 0) {
    return { synced: 0, pending: 0 };
  }
  try {
    const res = await fetch('/api/metrics/sync-batch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessions: pending }),
    });
    if (res.ok) {
      const data = await res.json();
      await clearSyncedSessions(data.session_uuids || pending.map((p) => p.session_uuid));
      return { synced: pending.length, pending: 0 };
    }
  } catch {
    // Serveur injoignable : on conserve dans IndexedDB
  }
  return { synced: 0, pending: pending.length };
}
