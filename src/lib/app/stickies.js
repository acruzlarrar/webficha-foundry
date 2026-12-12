export const STICKY_COLORS = ['cream', 'petal', 'blush', 'lilac', 'sky'];
export const BOARD_PADDING = 12;

const newId = () => (globalThis.crypto?.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);
export const randomTilt = () => Math.round((Math.random() * 6 - 3) * 10) / 10;

export function createSticky(kind, { x = 0.04, y = BOARD_PADDING, z = 1, color } = {}) {
  return {
    id: newId(),
    kind,
    title: kind === 'list' ? 'For next session' : '',
    text: '',
    items: [],
    color: color ?? (kind === 'list' ? 'cream' : STICKY_COLORS[1 + Math.floor(Math.random() * (STICKY_COLORS.length - 1))]),
    x,
    y,
    rot: randomTilt(),
    z,
    createdAt: Date.now(),
  };
}

export const createItem = (text) => ({ id: newId(), text, done: false });

/** Normaliza lo guardado. Las notas del formato anterior ({ todos, notes }) se convierten en stickies. */
export function migrateNotes(saved) {
  const data = saved ?? {};
  if (Array.isArray(data.stickies)) return { stickies: data.stickies, updatedAt: data.updatedAt ?? null };
  const stickies = [];
  if (data.todos?.length) {
    stickies.push({
      ...createSticky('list', { x: 0.03, y: BOARD_PADDING, z: 1, color: 'cream' }),
      items: data.todos.map((t) => ({ id: t.id ?? newId(), text: t.text, done: !!t.done })),
    });
  }
  if (data.notes?.trim()) {
    stickies.push({ ...createSticky('note', { x: 0.52, y: BOARD_PADDING + 20, z: 2, color: 'petal' }), text: data.notes });
  }
  return { stickies, updatedAt: data.updatedAt ?? null };
}

export const topZ = (stickies) => stickies.reduce((m, s) => Math.max(m, s.z ?? 0), 0);

/**
 * Recoloca las notas en columnas sin solaparse.
 * `widthFraction` es el ancho de una nota relativo al tablero; `heights` el alto en px de cada nota por id.
 */
export function tidy(stickies, { widthFraction, heights = {}, gap = 14, boardWidth = 800 }) {
  const cols = Math.max(1, Math.floor((1 + gap / boardWidth) / (widthFraction + gap / boardWidth)));
  const colX = Array.from({ length: cols }, (_, i) => i * (widthFraction + gap / boardWidth) + (gap / boardWidth) / 2);
  const colY = Array(cols).fill(BOARD_PADDING);
  return [...stickies]
    .sort((a, b) => (a.y - b.y) || (a.x - b.x))
    .map((s, i) => {
      const col = colY.indexOf(Math.min(...colY));
      const placed = { ...s, x: Math.min(colX[col], 1 - widthFraction), y: colY[col], rot: randomTilt(), z: i + 1 };
      colY[col] += (heights[s.id] ?? 180) + gap + 6;
      return placed;
    });
}

/** Alto que necesita el tablero para que quepan todas las notas. */
export function boardHeight(stickies, heights = {}, min = 420) {
  const bottom = stickies.reduce((m, s) => Math.max(m, s.y + (heights[s.id] ?? 200)), 0);
  return Math.max(min, bottom + 40);
}
