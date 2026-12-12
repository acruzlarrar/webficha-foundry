import { describe, it, expect } from 'vitest';
import { migrateNotes, createSticky, anchorOffset, layerPosition, topZ, clampSize } from '../lib/app/stickies.js';

const rect = (left, top, width, height = 100) => ({ left, top, width, height, right: left + width, bottom: top + height });

describe('stickies', () => {
  it('convierte las notas antiguas en una lista y una nota ancladas a la cabecera', () => {
    const { stickies } = migrateNotes({ todos: [{ id: 'a', text: 'Buy potions', done: true }], notes: 'The innkeeper lies' });
    expect(stickies).toHaveLength(2);
    expect(stickies[0]).toMatchObject({ kind: 'list', anchor: 'header', title: 'For next session' });
    expect(stickies[0].items[0]).toMatchObject({ text: 'Buy potions', done: true });
    expect(stickies[1]).toMatchObject({ kind: 'note', text: 'The innkeeper lies' });
  });

  it('ancla las notas del tablero anterior, que no tenían sección', () => {
    const old = { ...createSticky('note'), anchor: undefined, x: 0.2, y: 50 };
    const { stickies } = migrateNotes({ stickies: [old] });
    expect(stickies[0].anchor).toBe('header');
  });

  it('tolera datos vacíos', () => {
    expect(migrateNotes(null).stickies).toEqual([]);
    expect(migrateNotes({ notes: '   ' }).stickies).toEqual([]);
  });

  it('anchorOffset y layerPosition son inversas', () => {
    const anchor = rect(300, 500, 400);
    const layer = rect(0, 100, 1200, 3000);
    const { fx, dy } = anchorOffset(380, 520, anchor);
    expect(fx).toBeCloseTo(0.2);
    expect(dy).toBe(20);
    expect(layerPosition({ fx, dy }, anchor, layer, 180)).toEqual({ left: 380, top: 420 });
  });

  it('la nota sigue a su sección si esta cambia de sitio o de ancho', () => {
    const sticky = { fx: 0.5, dy: 10 };
    const layer = rect(0, 0, 1200, 3000);
    expect(layerPosition(sticky, rect(100, 200, 400), layer, 180)).toEqual({ left: 300, top: 210 });
    expect(layerPosition(sticky, rect(0, 900, 360), layer, 180)).toEqual({ left: 180, top: 910 });
  });

  it('nunca se sale por los lados', () => {
    const layer = rect(0, 0, 375, 3000);
    expect(layerPosition({ fx: 0.95, dy: 0 }, rect(0, 0, 375), layer, 150).left).toBe(375 - 150 - 4);
    expect(layerPosition({ fx: -1, dy: -50 }, rect(0, 0, 375), layer, 150)).toEqual({ left: 4, top: 4 });
  });

  it('topZ', () => {
    expect(topZ([{ z: 3 }, { z: 7 }])).toBe(7);
    expect(topZ([])).toBe(0);
  });

  it('limita el tamaño al redimensionar', () => {
    expect(clampSize(300.4, 250.6)).toEqual({ w: 300, h: 251 });
    expect(clampSize(20, 20)).toEqual({ w: 140, h: 100 });
    expect(clampSize(2000, 2000)).toEqual({ w: 520, h: 720 });
    expect(clampSize(400, 200, 320)).toEqual({ w: 320, h: 200 });
  });
});
