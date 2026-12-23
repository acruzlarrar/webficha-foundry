import { describe, it, expect } from 'vitest';
import { STATES, CREATED, createRitual, step, nextHint, inscriptionText, readyToClose, ritualCost } from '../lib/enchant/ritual.js';
import { toProject, projectCost } from '../lib/enchant/projects.js';
import { emptyDraft, guessCategory, suggestProjectName } from '../lib/enchant/draft.js';

const ring = { _id: 'r1', name: 'Silver Ring', type: 'equipment', system: {} };
const sword = { _id: 's1', name: 'Longsword', type: 'weapon', system: {} };
const formula = { id: 'f1', kind: 'enchantment', name: 'Quiet Steps', description: 'Your steps make no sound.', rarity: 'rare' };
const gem = { id: 'dmg:1', name: 'Beacon', description: 'Sheds light.', official: true };
const gem2 = { id: 'dmg:2', name: 'Compass', description: 'Points north.', official: true };
const ctx = { characterId: 'c1', formulas: [formula], knownSpells: [], activeCount: 0, closedIds: [] };

/** Aplica una lista de eventos y devuelve el último resultado (falla si alguno se rechaza). */
function run(events, start = createRitual(), c = ctx) {
  let res = { ritual: start, actions: [], rejected: null };
  for (const e of events) {
    res = step(res.ritual, e, c);
    if (res.rejected) throw new Error(`${e.type}: ${res.rejected}`);
  }
  return res;
}

const toComponents = [{ type: 'PLACE_ITEM', item: ring }, { type: 'OPEN_FORMULA', id: 'f1' }, { type: 'DIP_QUILL' }, { type: 'WRITE_DONE' }];

describe('borrador compartido con el diálogo 2D', () => {
  it('borrador vacío, categoría probable y nombre sugerido', () => {
    expect(emptyDraft()).toMatchObject({ name: '', category: '', rarity: 'uncommon', helpers: 0, minorProperties: [], baseItem: null });
    expect(guessCategory(ring)).toBe('ring');
    expect(guessCategory(sword)).toBe('weapon');
    expect(guessCategory({ name: 'Quarterstaff', type: 'weapon' })).toBe('staff');
    expect(guessCategory(null)).toBe('wondrous');
    expect(suggestProjectName({ baseItem: ring, formulaId: 'f1' }, [formula])).toBe('Silver Ring of Quiet Steps');
    expect(suggestProjectName({ baseItem: ring }, [])).toBe('Enchanted Silver Ring');
    expect(suggestProjectName({ category: 'tattoo' }, [])).toBe('Enchanted Tattoo');
  });
});

describe('ritual de inicio', () => {
  it('colocar, inscribir, componentes, sellar: crea el proyecto con la lógica de siempre y lo pone en marcha', () => {
    const { ritual: r1 } = run([{ type: 'PLACE_ITEM', item: ring }]);
    expect(r1.state).toBe(STATES.PLACED);
    expect(r1.draft).toMatchObject({ baseItem: ring, category: 'ring', name: 'Enchanted Silver Ring' });

    const { ritual: r2 } = run([{ type: 'OPEN_FORMULA', id: 'f1' }], r1);
    expect(r2.state).toBe(STATES.DRY);
    expect(r2.draft).toMatchObject({ effect: 'Your steps make no sound.', rarity: 'rare', formulaId: 'f1', name: 'Silver Ring of Quiet Steps' });

    const { ritual: r3 } = run([{ type: 'DIP_QUILL' }, { type: 'WRITE_DONE' }, { type: 'ADD_MINOR', prop: gem }, { type: 'PAY_GOLD' }], r2);
    expect(r3.state).toBe(STATES.COMPONENTS);
    expect(r3.paid).toBe(true);

    const { ritual: r4 } = run([{ type: 'SCROLL_ON_ITEM' }], r3);
    expect(r4.state).toBe(STATES.CHANNEL);

    const { ritual: r5, actions } = run([{ type: 'CHANNEL_FULL' }], r4);
    expect(r5).toEqual(createRitual());
    const expected = toProject({ ...r4.draft });
    expect(actions).toEqual([
      { type: 'createProject', data: expected },
      { type: 'updateProject', id: CREATED, patch: { status: 'in_progress', goldPaid: expected.goldTotal } },
    ]);
    // Mismo coste que el diálogo 2D: rara (50 días, 2000 gp) + una propiedad menor (1 día, 25 gp)
    expect(expected).toMatchObject({ characterId: 'c1', daysTotal: 51, goldTotal: 2025, category: 'ring', rarity: 'rare', baseItem: ring });
    expect(projectCost(r4.draft).goldTotal).toBe(2025);
  });

  it('sin echar las monedas, el proyecto empieza sin nada pagado', () => {
    const { actions } = run([...toComponents, { type: 'SCROLL_ON_ITEM' }, { type: 'CHANNEL_FULL' }]);
    expect(actions[1].patch).toEqual({ status: 'in_progress', goldPaid: 0 });
  });

  it('el oro pagado nunca pasa del total aunque se quiten gemas después de pagar', () => {
    const { ritual } = run([...toComponents, { type: 'ADD_MINOR', prop: gem }, { type: 'ADD_MINOR', prop: gem2 }, { type: 'PAY_GOLD' }, { type: 'REMOVE_MINOR', id: 'dmg:2' }]);
    const { actions } = run([{ type: 'SCROLL_ON_ITEM' }, { type: 'CHANNEL_FULL' }], ritual);
    expect(actions[1].patch.goldPaid).toBe(actions[0].data.goldTotal);
    expect(actions[0].data.goldTotal).toBe(2025);
  });

  it('escribir el efecto a mano y tatuajes (sin objeto base)', () => {
    const { ritual } = run([{ type: 'PLACE_ITEM', tattoo: true }, { type: 'TYPE_EFFECT', text: 'Glows in the dark.' }]);
    expect(ritual.draft).toMatchObject({ category: 'tattoo', baseItem: null, effect: 'Glows in the dark.', formulaId: null });
    expect(ritual.state).toBe(STATES.DRY);
  });

  it('la página del libro cambia rareza, ayudantes y nombre; el nombre escrito ya no se sobrescribe', () => {
    const { ritual } = run([{ type: 'PLACE_ITEM', item: ring }, { type: 'SET_DETAILS', patch: { rarity: 'common', helpers: 1, name: 'Mirela’s Ring', daysDone: 99 } }, { type: 'OPEN_FORMULA', id: 'f1' }]);
    expect(ritual.draft.helpers).toBe(1);
    expect(ritual.draft.name).toBe('Mirela’s Ring');
    expect(ritual.draft.daysDone).toBeUndefined(); // solo los campos del libro
    expect(ritual.draft.rarity).toBe('rare'); // la fórmula trae su rareza, como en el diálogo 2D
    expect(ritualCost(ritual).daysTotal).toBe(25); // 50 días entre dos
  });

  it('solo propiedades menores: el pergamino lleva sus nombres y hace falta al menos una gema', () => {
    const { ritual } = run([{ type: 'PLACE_ITEM', item: ring }, { type: 'SET_DETAILS', patch: { category: 'minor' } }, { type: 'TYPE_EFFECT', text: '' }].slice(0, 2));
    expect(step(ritual, { type: 'TYPE_EFFECT', text: '' }, ctx).rejected).toBeNull(); // hay nombre: algo que escribir
    const written = run([{ type: 'TYPE_EFFECT', text: '' }, { type: 'DIP_QUILL' }, { type: 'WRITE_DONE' }], ritual).ritual;
    expect(step(written, { type: 'SCROLL_ON_ITEM' }, ctx).rejected).toBe('Add at least one minor property.');
    expect(nextHint(written).text).toBe('Place the gems in the circle');
    const withGem = run([{ type: 'ADD_MINOR', prop: gem }], written).ritual;
    expect(inscriptionText({ ...withGem.draft, effect: '' })).toBe('Beacon');
    expect(step(withGem, { type: 'SCROLL_ON_ITEM' }, ctx).rejected).toBeNull();
  });

  it('rechaza los pasos fuera de orden y no cambia el estado', () => {
    const idle = createRitual();
    for (const type of ['OPEN_FORMULA', 'DIP_QUILL', 'WRITE_DONE', 'SCROLL_ON_ITEM', 'CHANNEL_FULL', 'ADD_MINOR', 'PAY_GOLD', 'RUNE_TRACED', 'STAMP_SEAL', 'APPLY_SKIP']) {
      const res = step(idle, { type, id: 'f1', prop: gem }, ctx);
      expect(res.rejected, type).toBeTruthy();
      expect(res.ritual).toBe(idle);
      expect(res.actions).toEqual([]);
    }
    const placed = run([{ type: 'PLACE_ITEM', item: ring }]).ritual;
    expect(step(placed, { type: 'DIP_QUILL' }, ctx).rejected).toBe('Open a formula first.');
    expect(step(placed, { type: 'SCROLL_ON_ITEM' }, ctx).rejected).toBeTruthy(); // sin escribir no se sella
    const dry = run([{ type: 'OPEN_FORMULA', id: 'f1' }], placed).ritual;
    expect(step(dry, { type: 'WRITE_DONE' }, ctx).rejected).toBe('Dip the quill in the ink first.');
    expect(step(dry, { type: 'OPEN_FORMULA', id: 'nope' }, ctx).rejected).toBe('That formula is not in the book.');
    const comp = run(toComponents).ritual;
    expect(step(comp, { type: 'PLACE_ITEM', item: sword }, ctx).rejected).toBeTruthy();
    expect(step(comp, { type: 'OPEN_FORMULA', id: 'f1' }, ctx).rejected).toBe('The scroll is already written.');
    const paid = run([{ type: 'PAY_GOLD' }], comp).ritual;
    expect(step(paid, { type: 'PAY_GOLD' }, ctx).rejected).toBeTruthy();
    const gemmed = run([{ type: 'ADD_MINOR', prop: gem }], comp).ritual;
    expect(step(gemmed, { type: 'ADD_MINOR', prop: gem }, ctx).rejected).toBe('Beacon is already in the circle.');
  });

  it('sellar pasa por validateProject (p. ej. sin nombre)', () => {
    const comp = run([...toComponents, { type: 'SET_DETAILS', patch: { name: '  ' } }]).ritual;
    expect(step(comp, { type: 'SCROLL_ON_ITEM' }, ctx).rejected).toBe('Give the project a name.');
  });

  it('cambiar de objeto en el soporte conserva la categoría elegida; mojar la pluma no se pierde al cambiar el texto', () => {
    const r = run([{ type: 'PLACE_ITEM', item: ring }, { type: 'SET_DETAILS', patch: { category: 'wondrous' } }, { type: 'PLACE_ITEM', item: sword }]).ritual;
    expect(r.draft).toMatchObject({ baseItem: sword, category: 'wondrous' });
    const wet = run([{ type: 'OPEN_FORMULA', id: 'f1' }, { type: 'DIP_QUILL' }, { type: 'TYPE_EFFECT', text: 'Hums softly.' }], r).ritual;
    expect(wet.state).toBe(STATES.WET);
  });

  it('cancelar vacía el banco; durante la canalización vuelve a los componentes', () => {
    for (const events of [[{ type: 'PLACE_ITEM', item: ring }], toComponents.slice(0, 2), toComponents.slice(0, 3), toComponents]) {
      expect(run([...events, { type: 'CANCEL' }]).ritual).toEqual(createRitual());
    }
    const channel = run([...toComponents, { type: 'SCROLL_ON_ITEM' }]).ritual;
    const back = run([{ type: 'CANCEL' }], channel).ritual;
    expect(back.state).toBe(STATES.COMPONENTS);
    expect(back.draft).toEqual(channel.draft);
  });
});

describe('tiempo', () => {
  it('girar el reloj abre el reparto y aplicar llama a applyTimeskip', () => {
    expect(step(createRitual(), { type: 'TURN_HOURGLASS' }, ctx).rejected).toBe('No project is waiting for work.');
    const c = { ...ctx, activeCount: 2 };
    const open = step(createRitual(), { type: 'TURN_HOURGLASS' }, c);
    expect(open.ritual.state).toBe(STATES.TIMESKIP);
    expect(open.actions).toEqual([{ type: 'openTimeskip' }]);
    const applied = step(open.ritual, { type: 'APPLY_SKIP', allocation: { a: 3, b: 2 }, total: 5 }, c);
    expect(applied.ritual.state).toBe(STATES.IDLE);
    expect(applied.actions).toEqual([{ type: 'applyTimeskip', allocation: { a: 3, b: 2 }, total: 5 }]);
    expect(run([{ type: 'CANCEL' }], open.ritual, c).ritual.state).toBe(STATES.IDLE);
    const busy = run([{ type: 'PLACE_ITEM', item: ring }]).ritual;
    expect(step(busy, { type: 'TURN_HOURGLASS' }, c).rejected).toBeTruthy();
  });
});

describe('ritual de cierre', () => {
  const done = { id: 'p1', name: 'Ring of Quiet Steps', status: 'done', daysDone: 10, daysTotal: 10 };
  const halfway = { id: 'p2', status: 'in_progress', daysDone: 4, daysTotal: 10 };
  const reachedNotMarked = { id: 'p3', status: 'in_progress', daysDone: 10, daysTotal: 10 };

  it('solo vibran los que han llegado a sus días y no se han cerrado', () => {
    expect(readyToClose(done)).toBe(true);
    expect(readyToClose(done, ['p1'])).toBe(false);
    expect(readyToClose(halfway)).toBe(false);
    expect(readyToClose({ ...done, status: 'abandoned' })).toBe(false);
    expect(step(createRitual(), { type: 'PLACE_FINISHED', project: halfway }, ctx).rejected).toBe('That project still needs work.');
  });

  it('runa → terminado (sin tocar datos si ya estaba "done") → sello del ojo → export', () => {
    const closing = run([{ type: 'PLACE_FINISHED', project: done }]);
    expect(closing.ritual.state).toBe(STATES.CLOSING);
    const traced = run([{ type: 'RUNE_TRACED' }], closing.ritual);
    expect(traced.ritual.state).toBe(STATES.FINISHED);
    expect(traced.actions).toEqual([{ type: 'markClosed', id: 'p1' }]);
    const sealed = run([{ type: 'STAMP_SEAL' }], traced.ritual);
    expect(sealed.ritual).toEqual(createRitual());
    expect(sealed.actions).toEqual([{ type: 'openExport', project: done }]);
  });

  it('si llegó a sus días sin marcarse, lo marca como "Mark as finished"; mantener pulsado vale igual', () => {
    const { actions } = run([{ type: 'PLACE_FINISHED', project: reachedNotMarked }, { type: 'HOLD_FULL' }]);
    expect(actions).toEqual([
      { type: 'updateProject', id: 'p3', patch: { status: 'done', daysDone: 10 } },
      { type: 'markClosed', id: 'p3' },
    ]);
  });
});

describe('línea de ayuda y botón equivalente', () => {
  it('cada paso con gesto tiene un botón que envía el mismo evento', () => {
    const states = [
      [[], STATES.IDLE, null],
      [[{ type: 'PLACE_ITEM', item: ring }], STATES.PLACED, null],
      [toComponents.slice(0, 2), STATES.DRY, 'DIP_QUILL'],
      [toComponents.slice(0, 3), STATES.WET, 'WRITE_DONE'],
      [toComponents, STATES.COMPONENTS, 'SCROLL_ON_ITEM'],
      [[...toComponents, { type: 'SCROLL_ON_ITEM' }], STATES.CHANNEL, 'CHANNEL_FULL'],
    ];
    for (const [events, state, buttonEvent] of states) {
      const { ritual } = run(events);
      expect(ritual.state).toBe(state);
      const hint = nextHint(ritual);
      expect(hint.text.length).toBeGreaterThan(5);
      expect(hint.button?.event.type ?? null).toBe(buttonEvent);
      // Pulsar el botón hace avanzar el ritual igual que el gesto
      if (buttonEvent) expect(step(ritual, hint.button.event, ctx).rejected).toBeNull();
    }
    const closing = run([{ type: 'PLACE_FINISHED', project: { id: 'x', status: 'done', daysDone: 1, daysTotal: 1 } }]).ritual;
    expect(nextHint(closing).button.event.type).toBe('HOLD_FULL');
    expect(nextHint(run([{ type: 'HOLD_FULL' }], closing).ritual).button.event.type).toBe('STAMP_SEAL');
    expect(nextHint(run(toComponents).ritual).text).toMatch(/gems.*gold.*scroll/);
    expect(nextHint(run([...toComponents, { type: 'PAY_GOLD' }]).ritual).text).toBe('Lay the scroll on the item');
  });

  it('si un proyecto terminado espera su cierre, la ayuda lo dice y su botón lo baja al soporte', () => {
    const done = { id: 'x', name: 'Ring of Quiet', status: 'done', daysDone: 3, daysTotal: 3 };
    const hint = nextHint(createRitual(), { readyProject: done });
    expect(hint.text).toMatch(/Ring of Quiet/);
    expect(hint.button.event).toEqual({ type: 'PLACE_FINISHED', project: done });
    expect(step(createRitual(), hint.button.event, ctx).ritual.state).toBe(STATES.CLOSING);
    // Ya cerrado: no se vuelve a ofrecer
    expect(step(createRitual(), hint.button.event, { ...ctx, closedIds: ['x'] }).rejected).toBeTruthy();
  });

  it('evento desconocido', () => {
    expect(step(createRitual(), { type: 'DANCE' }, ctx).rejected).toBe('Unknown step: DANCE');
  });
});
