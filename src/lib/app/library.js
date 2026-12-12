const shortDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });

export const newEntryId = () =>
  globalThis.crypto?.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

export const NAME_MAX = 80;

/** Nombre propuesto al cargar una ficha: el del personaje y, si ya hay otra suya, con la fecha de exportación. */
export function suggestName(actorName, exportedAt, matches) {
  if (!matches.length) return actorName;
  return `${actorName} · ${shortDate.format(new Date(exportedAt ?? Date.now()))}`;
}

export const cleanName = (input, fallback) => input.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX) || fallback;

/** Por nombre y, con el mismo nombre, la exportación más reciente primero. */
export const sortEntries = (list) =>
  [...list].sort((a, b) => a.name.localeCompare(b.name, 'es') || (b.exportedAt ?? 0) - (a.exportedAt ?? 0));

/** Fichas propias del mismo personaje de Foundry (las precargadas sin tocar no se pueden sustituir). */
export const sameCharacter = (entries, foundryId) =>
  entries.filter((e) => e.foundryId === foundryId && (e.source !== 'preset' || e.overridden));
