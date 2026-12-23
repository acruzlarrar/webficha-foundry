import { cardById } from './cards.js';
import { spreadById, focusByKey } from './spreads.js';
import { newEntryId } from '../app/library.js';

const MAX_LOCAL = 300;

/** Lectura en curso → registro para guardar: las cartas se guardan como [{ id, reversed }]. */
export function toRecord({ question, context = '', spread, focus, draws, interpretation = '', outcome = '' }) {
  return {
    question: question.trim(),
    context: context.trim(),
    spread: spread.id,
    focus: focus.key,
    cards: draws.map((d) => ({ id: d.card.id, reversed: !!d.reversed })),
    interpretation,
    outcome,
  };
}

/** Registro guardado → objetos de la baraja (tirada, enfoque y cartas). Las cartas que ya no existan se descartan. */
export function fromRecord(record) {
  return {
    ...record,
    spread: spreadById(record.spread),
    focus: focusByKey(record.focus),
    draws: record.cards.map((c) => ({ card: cardById(c.id), reversed: !!c.reversed })).filter((d) => d.card),
  };
}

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
