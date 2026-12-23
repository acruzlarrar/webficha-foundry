// Dónde se guarda el historial de lecturas. Sin importar las cartas, para que no entren en el bundle principal.
import { newEntryId } from '../app/library.js';

const MAX_LOCAL = 300;

/**
 * Historial en la base de datos. `onError` decide qué hacer con un AccessError o FeatureError antes de relanzarlo.
 */
export function cloudReadings(api, auth, onError = () => {}) {
  const guard = (e) => {
    onError(e);
    throw e;
  };
  return {
    where: 'profile',
    list: () => api.listReadings(auth).catch(guard),
    save: (record) => api.saveReading(auth, record).catch(guard),
    setOutcome: (id, outcome) => api.updateReadingOutcome(auth, id, outcome).catch(guard),
    remove: (id) => api.deleteReading(auth, id).catch(guard),
  };
}

/** Historial en este navegador (modo sin Supabase). */
export function localReadings(storage) {
  const write = (list) => {
    if (!storage.saveReadings(list.slice(0, MAX_LOCAL))) throw new Error('Not enough browser storage to keep this reading.');
  };
  return {
    where: 'browser',
    list: async () => storage.readings(),
    save: async (record) => {
      const saved = { ...record, id: newEntryId(), createdAt: Date.now() };
      write([saved, ...storage.readings()]);
      return saved;
    },
    setOutcome: async (id, outcome) => {
      const list = storage.readings().map((r) => (r.id === id ? { ...r, outcome } : r));
      write(list);
      return list.find((r) => r.id === id);
    },
    remove: async (id) => write(storage.readings().filter((r) => r.id !== id)),
  };
}
