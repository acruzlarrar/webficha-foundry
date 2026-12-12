import { describe, it, expect } from 'vitest';
import { migrateNotes, createSticky, tidy, boardHeight, topZ } from '../lib/app/stickies.js';

describe('stickies', () => {
  it('convierte las notas antiguas en una lista y una nota', () => {
    const { stickies } = migrateNotes({ todos: [{ id: 'a', text: 'Buy potions', done: true }], notes: 'The innkeeper lies' });
    expect(stickies).toHaveLength(2);
    expect(stickies[0]).toMatchObject({ kind: 'list', title: 'For next session' });
    expect(stickies[0].items[0]).toMatchObject({ text: 'Buy potions', done: true });
    expect(stickies[1]).toMatchObject({ kind: 'note', text: 'The innkeeper lies' });
  });

  it('respeta el formato nuevo y tolera datos vacíos', () => {
    const s = createSticky('note');
    expect(migrateNotes({ stickies: [s] }).stickies).toEqual([s]);
    expect(migrateNotes(null).stickies).toEqual([]);
    expect(migrateNotes({ notes: '   ' }).stickies).toEqual([]);
  });

  it('tidy coloca las notas en columnas sin solaparse', () => {
    const notes = [createSticky('note'), createSticky('note'), createSticky('note')];
    const heights = Object.fromEntries(notes.map((n) => [n.id, 150]));
    const placed = tidy(notes, { widthFraction: 0.3, heights, boardWidth: 900 });
    const xs = new Set(placed.map((p) => p.x));
    expect(xs.size).toBe(3);
    expect(placed.every((p) => p.x + 0.3 <= 1)).toBe(true);

    const narrow = tidy(notes, { widthFraction: 0.47, heights, boardWidth: 360 });
    const sameCol = narrow.filter((p) => p.x === narrow[0].x);
    expect(sameCol.length).toBeGreaterThan(1);
    expect(sameCol[1].y).toBeGreaterThanOrEqual(sameCol[0].y + 150);
  });

  it('boardHeight y topZ', () => {
    const a = { ...createSticky('note'), y: 500, z: 7 };
    expect(boardHeight([a], { [a.id]: 200 })).toBe(740);
    expect(boardHeight([])).toBe(420);
    expect(topZ([a, { ...a, z: 3 }])).toBe(7);
  });
});
