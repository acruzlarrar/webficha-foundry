import { cardById } from './cards.js';
import { spreadById, focusByKey } from './spreads.js';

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
