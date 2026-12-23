import { describe, it, expect, vi, beforeEach } from 'vitest';
import { cardById } from '../lib/tarot/cards.js';
import { spreadById, focusByKey } from '../lib/tarot/spreads.js';
import { toRecord, fromRecord } from '../lib/tarot/reading.js';
import { localReadings, cloudReadings } from '../lib/tarot/history.js';

function memoryStorage() {
  let list = [];
  return { readings: () => list, saveReadings: (next) => ((list = next), true) };
}

const reading = {
  question: '  ¿Saldrá bien el atraco? ',
  context: '',
  spread: spreadById('three'),
  focus: focusByKey('situacion'),
  draws: [
    { card: cardById('aberracion'), reversed: false },
    { card: cardById('equilibrio'), reversed: true },
    { card: cardById('aberracion'), reversed: false },
  ],
};

describe('lecturas guardadas', () => {
  it('toRecord y fromRecord van y vuelven', () => {
    const record = toRecord(reading);
    expect(record).toMatchObject({ question: '¿Saldrá bien el atraco?', spread: 'three', focus: 'situacion' });
    expect(record.cards[1]).toEqual({ id: 'equilibrio', reversed: true });
    const back = fromRecord(record);
    expect(back.spread.positions).toHaveLength(3);
    expect(back.draws[1].card.nombre).toBe('Equilibrio');
    expect(back.draws[1].reversed).toBe(true);
  });

  it('una carta que ya no existe se descarta al abrir', () => {
    const back = fromRecord({ ...toRecord(reading), cards: [{ id: 'no-existe', reversed: false }] });
    expect(back.draws).toEqual([]);
  });
});

describe('historial en el navegador', () => {
  let store;
  beforeEach(() => {
    store = localReadings(memoryStorage());
  });

  it('guarda la más reciente primero, apunta el resultado y borra', async () => {
    const a = await store.save(toRecord(reading));
    const b = await store.save({ ...toRecord(reading), question: 'Otra' });
    expect((await store.list()).map((r) => r.id)).toEqual([b.id, a.id]);
    await store.setOutcome(a.id, 'Se cumplió a medias');
    expect((await store.list()).find((r) => r.id === a.id).outcome).toBe('Se cumplió a medias');
    await store.remove(b.id);
    expect((await store.list()).map((r) => r.id)).toEqual([a.id]);
  });
});

describe('historial en la nube', () => {
  it('avisa del error antes de relanzarlo', async () => {
    const denied = new Error('feature_denied');
    const api = { listReadings: vi.fn().mockRejectedValue(denied) };
    const onError = vi.fn();
    await expect(cloudReadings(api, { id: 'p', code: 'c' }, onError).list()).rejects.toBe(denied);
    expect(onError).toHaveBeenCalledWith(denied);
  });
});
