export const STICKY_COLORS = ['cream', 'petal', 'blush', 'lilac', 'sky'];
export const PAGE_ANCHOR = 'page';
const EDGE = 4;

const newId = () => (globalThis.crypto?.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);
export const randomTilt = () => Math.round((Math.random() * 6 - 3) * 10) / 10;

/**
 * Una nota se ancla a una sección de la ficha (`anchor`) y guarda su posición relativa a ella:
 * `fx` es la distancia horizontal en fracción del ancho de la sección y `dy` la vertical en px.
 * Así sigue a su sección aunque la ficha se recoloque en otra pantalla.
 */
export function createSticky(kind, { anchor = PAGE_ANCHOR, fx = 0.5, dy = 40, z = 1, color } = {}) {
  return {
    id: newId(),
    kind,
    title: kind === 'list' ? 'For next session' : '',
    text: '',
    items: [],
    color: color ?? (kind === 'list' ? 'cream' : STICKY_COLORS[1 + Math.floor(Math.random() * (STICKY_COLORS.length - 1))]),
    anchor,
    fx,
    dy,
    rot: randomTilt(),
    z,
    folded: false,
    createdAt: Date.now(),
  };
}

export const createItem = (text) => ({ id: newId(), text, done: false });

/** Límites (px) al redimensionar una nota; `w` y `h` solo existen si el usuario la ha redimensionado. */
export const STICKY_SIZE = { minW: 140, maxW: 520, minH: 100, maxH: 720 };

export function clampSize(w, h, maxW = STICKY_SIZE.maxW) {
  const clamp = (v, lo, hi) => Math.round(Math.min(Math.max(v, lo), hi));
  const widest = Math.max(STICKY_SIZE.minW, Math.min(STICKY_SIZE.maxW, maxW));
  return { w: clamp(w, STICKY_SIZE.minW, widest), h: clamp(h, STICKY_SIZE.minH, STICKY_SIZE.maxH) };
}

/** Posición relativa a la sección a partir de la esquina de la nota y el rectángulo de la sección (coordenadas de pantalla). */
export function anchorOffset(noteLeft, noteTop, anchorRect) {
  return {
    fx: anchorRect.width ? (noteLeft - anchorRect.left) / anchorRect.width : 0,
    dy: Math.round(noteTop - anchorRect.top),
  };
}

/** Posición dentro de la capa de notas, sin salirse por los lados. */
export function layerPosition(sticky, anchorRect, layerRect, noteWidth) {
  const left = anchorRect.left - layerRect.left + sticky.fx * anchorRect.width;
  const top = anchorRect.top - layerRect.top + sticky.dy;
  return {
    left: Math.round(Math.min(Math.max(left, EDGE), Math.max(EDGE, layerRect.width - noteWidth - EDGE))),
    top: Math.round(Math.max(top, EDGE)),
  };
}

/** Normaliza lo guardado y convierte los formatos anteriores (lista + texto, o el tablero de la pestaña Notes). */
export function migrateNotes(saved) {
  const data = saved ?? {};
  let stickies = [];
  if (Array.isArray(data.stickies)) {
    stickies = data.stickies.map((s, i) =>
      s.anchor
        ? s
        : { ...s, anchor: 'header', fx: 0.55 + (i % 3) * 0.12, dy: 16 + Math.floor(i / 3) * 40, folded: false },
    );
  } else {
    if (data.todos?.length) {
      stickies.push({
        ...createSticky('list', { anchor: 'header', fx: 0.55, dy: 16, z: 1, color: 'cream' }),
        items: data.todos.map((t) => ({ id: t.id ?? newId(), text: t.text, done: !!t.done })),
      });
    }
    if (data.notes?.trim()) {
      stickies.push({ ...createSticky('note', { anchor: 'header', fx: 0.75, dy: 30, z: 2, color: 'petal' }), text: data.notes });
    }
  }
  return { stickies, updatedAt: data.updatedAt ?? null };
}

export const topZ = (stickies) => stickies.reduce((m, s) => Math.max(m, s.z ?? 0), 0);
