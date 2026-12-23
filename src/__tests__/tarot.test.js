import { describe, it, expect } from 'vitest';
import { CARDS, cardById } from '../lib/tarot/cards.js';
import { SPREADS, FOCUSES, spreadById, focusByKey } from '../lib/tarot/spreads.js';
import { randomInt, shuffle, drawCards } from '../lib/tarot/draw.js';
import { buildPrompt } from '../lib/tarot/prompt.js';
import { obsidianNote, demoteHeadings } from '../lib/tarot/markdown.js';

const FOCUS_KEYS = ['persona', 'criatura', 'lugar', 'tesoro', 'situacion'];

describe('cartas', () => {
  it('hay 66 cartas con id único y los cinco significados', () => {
    expect(CARDS).toHaveLength(66);
    expect(new Set(CARDS.map((c) => c.id)).size).toBe(66);
    for (const c of CARDS) {
      expect(c.nombre && c.nombreIngles && c.imagen).toBeTruthy();
      expect(Object.keys(c.significados).sort()).toEqual([...FOCUS_KEYS].sort());
    }
    expect(cardById('equilibrio').nombreIngles).toBe('Balance');
  });

  it('las tiradas y los enfoques encajan con los datos', () => {
    expect(SPREADS.map((s) => s.positions.length)).toEqual([1, 3, 5]);
    expect(FOCUSES.map((f) => f.key).sort()).toEqual([...FOCUS_KEYS].sort());
    expect(spreadById('nope')).toBe(SPREADS[0]);
    expect(focusByKey('lugar').etiqueta).toBe('un Lugar');
  });
});

describe('robo', () => {
  it('randomInt se queda en rango', () => {
    for (let i = 0; i < 500; i++) {
      const n = randomInt(7);
      expect(n >= 0 && n < 7 && Number.isInteger(n)).toBe(true);
    }
  });

  it('shuffle no pierde ni repite cartas', () => {
    const ids = shuffle(CARDS).map((c) => c.id);
    expect(ids).toHaveLength(66);
    expect(new Set(ids).size).toBe(66);
  });

  it('roba N cartas sin repetir', () => {
    for (const n of [1, 3, 5, 66]) {
      for (let i = 0; i < 50; i++) {
        const draws = drawCards(CARDS, n);
        expect(draws).toHaveLength(n);
        expect(new Set(draws.map((d) => d.card.id)).size).toBe(n);
      }
    }
    expect(() => drawCards(CARDS, 67)).toThrow();
  });

  it('sin invertidas ninguna sale invertida; con invertidas salen de las dos', () => {
    for (let i = 0; i < 100; i++) expect(drawCards(CARDS, 5).every((d) => d.reversed === false)).toBe(true);
    const many = Array.from({ length: 60 }, () => drawCards(CARDS, 5, { reversed: true })).flat();
    expect(many.some((d) => d.reversed)).toBe(true);
    expect(many.some((d) => !d.reversed)).toBe(true);
  });
});

const spread = spreadById('three');
const focus = focusByKey('lugar');
const draws = [
  { card: cardById('aberracion'), reversed: false },
  { card: cardById('equilibrio'), reversed: true },
  { card: CARDS[10], reversed: false },
];

describe('prompt del oráculo', () => {
  const prompt = buildPrompt({ question: '¿Dónde está la cripta?', context: 'Estamos en Phandalin.', spread, focus, draws });

  it('incluye pregunta, contexto, enfoque y cada posición con su carta', () => {
    expect(prompt).toContain('¿Dónde está la cripta?');
    expect(prompt).toContain('Estamos en Phandalin.');
    expect(prompt).toContain('un Lugar');
    spread.positions.forEach((pos, i) => {
      expect(prompt).toContain(`Posición: "${pos.label}"`);
      expect(prompt).toContain(`${draws[i].card.nombre} (${draws[i].card.nombreIngles})`);
      expect(prompt).toContain(draws[i].card.significados.lugar);
      expect(prompt).toContain(draws[i].card.imagen);
    });
  });

  it('marca solo las invertidas y pide los encabezados en español', () => {
    expect(prompt).toContain('Equilibrio (Balance) — invertida');
    expect(prompt).not.toContain('Aberración (Aberration) — invertida');
    expect(prompt.match(/Orientación: INVERTIDA/g)).toHaveLength(1);
    expect(prompt).toContain('"## [posición]: [carta]"');
    expect(prompt).toContain('"## Síntesis"');
    expect(prompt).toContain('Responde en español');
  });

  it('sin contexto ni invertidas no añade esas secciones', () => {
    const p = buildPrompt({ question: 'x', spread: spreadById('one'), focus, draws: [{ card: CARDS[0], reversed: false }] });
    expect(p).not.toContain('CONTEXTO ADICIONAL');
    expect(p).not.toContain('invertidas se leen');
  });
});

describe('nota de Obsidian', () => {
  const interpretation = '## Pasado: Aberración\nAlgo raro.\n\n## Situación: Equilibrio\nBloqueado.\n\n## Futuro: X\nLuz.\n\n## Síntesis\nVe al norte.';
  const note = obsidianNote({ date: new Date(2026, 11, 23), question: '¿Dónde está la cripta?', spread, focus, draws, interpretation });

  it('tiene fecha, pregunta, tirada, enfoque y la tabla Posición | Carta', () => {
    expect(note).toContain('**Fecha:** 2026-12-23');
    expect(note).toContain('**Pregunta:** ¿Dónde está la cripta?');
    expect(note).toContain('**Tirada:** Tres cartas · **Enfoque:** Un lugar');
    expect(note).toContain('| Posición | Carta |\n|---|---|');
    expect(note).toContain('| Pasado | Aberración |');
    expect(note).toContain('| Situación | Equilibrio (invertida) |');
  });

  it('la interpretación va con #### y termina con la línea para rellenar', () => {
    expect(note).toContain('#### Pasado: Aberración');
    expect(note).toContain('#### Síntesis');
    expect(note).not.toMatch(/^## /m);
    expect(note.trimEnd().endsWith('**¿Se cumplió?:**')).toBe(true);
  });

  it('sin interpretación pone el significado de cada carta', () => {
    const plain = obsidianNote({ question: 'x', spread, focus, draws });
    expect(plain).toContain(`#### Situación: Equilibrio (invertida)\n${draws[1].card.significados.lugar}`);
    expect(plain).toContain('**¿Se cumplió?:**');
  });

  it('demoteHeadings baja cualquier nivel a ####', () => {
    expect(demoteHeadings('# a\n### b\ntexto')).toBe('#### a\n#### b\ntexto');
  });
});

describe('mesa 3D: tiempos y reserva', async () => {
  const { revealDelay3D, supports3D, DEAL } = await import('../lib/tarot/timing.js');

  it('las cartas se voltean una a una, después de llegar todas a la mesa', () => {
    const n = 3;
    const lastLanding = DEAL.riffle + (n - 1) * DEAL.step + DEAL.travel;
    expect(revealDelay3D(0, n)).toBeGreaterThan(lastLanding);
    expect(revealDelay3D(1, n) - revealDelay3D(0, n)).toBe(DEAL.flipGap);
  });

  it('sin WebGL o con el ajuste desactivado se usa la versión CSS', () => {
    expect(supports3D(false)).toBe(false);
    expect(supports3D(true)).toBe(false); // jsdom no tiene WebGL
  });
});
