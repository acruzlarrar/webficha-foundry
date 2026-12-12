import { describe, it, expect } from 'vitest';
import braum from '../../fixtures/braum.json';
import { derive } from '../lib/foundry/derive.js';

const sheet = derive(braum);
const raged = derive(braum, { activeToggles: ['Rage'] });
const skill = (s, key) => s.skills.find((k) => k.key === key);
const save = (s, key) => s.saves.find((k) => k.key === key);
const attack = (s, name) => s.attacks.find((a) => a.name === name);
const feature = (s, name) => s.features.flatMap((g) => g.features).find((f) => f.name === name);

describe('Braum: datos generales', () => {
  it('clase, especie, trasfondo, nivel, competencia y PX', () => {
    expect(sheet.header.classes).toHaveLength(1);
    expect(sheet.header.classes[0]).toMatchObject({ name: 'Barbarian', levels: 6, subclass: 'Path of the Battlerager' });
    expect(sheet.header.species).toBe('Dwarf');
    expect(sheet.header.background).toBe('Farmer');
    expect(sheet.level).toBe(6);
    expect(sheet.prof).toBe(3);
    expect(sheet.header.xp).toBe(14000);
  });
});

describe('Braum: características', () => {
  it.each([
    ['str', 18, 4],
    ['dex', 14, 2],
    ['con', 16, 3],
    ['int', 8, -1],
    ['wis', 8, -1],
    ['cha', 10, 0],
  ])('%s = %i (%i)', (key, value, mod) => {
    expect(sheet.abilities[key].value).toBe(value);
    expect(sheet.abilities[key].mod).toBe(mod);
  });
});

describe('Braum: salvaciones', () => {
  it.each([
    ['str', 7, true, 0],
    ['dex', 2, false, 1],
    ['con', 6, true, 0],
    ['int', -1, false, 0],
    ['wis', -1, false, 0],
    ['cha', 0, false, 0],
  ])('%s %i (competente: %s, modo %i)', (key, total, proficient, mode) => {
    expect(save(sheet, key)).toMatchObject({ total, proficient, mode });
  });
});

describe('Braum: habilidades', () => {
  it.each([
    ['acr', 5, 1],
    ['ath', 7, 1],
    ['itm', 7, 1],
    ['prc', 2, 1],
    ['prf', 3, 1],
    ['slt', 5, 1],
  ])('competente en %s: %i', (key, total, value) => {
    expect(skill(sheet, key)).toMatchObject({ total, value });
  });

  it('Intimidación usa FUE', () => {
    expect(skill(sheet, 'itm').ability).toBe('str');
  });

  it('Sigilo +2 con desventaja por la armadura', () => {
    expect(skill(sheet, 'ste')).toMatchObject({ total: 2, mode: -1, value: 0 });
  });

  it('Trato con animales y Naturaleza sin competencia aunque el trasfondo la conceda', () => {
    expect(skill(sheet, 'ani')).toMatchObject({ total: -1, value: 0 });
    expect(skill(sheet, 'nat')).toMatchObject({ total: -1, value: 0 });
  });

  it.each([
    ['arc', -1],
    ['dec', 0],
    ['his', -1],
    ['ins', -1],
    ['inv', -1],
    ['med', -1],
    ['per', 0],
    ['rel', -1],
    ['sur', -1],
  ])('sin competencia en %s: %i', (key, total) => {
    expect(skill(sheet, key)).toMatchObject({ total, value: 0, mode: 0 });
  });

  it('Percepción pasiva 12', () => {
    expect(sheet.passives.perception).toBe(12);
  });
});

describe('Braum: combate', () => {
  it('CA 17 con armadura media', () => {
    expect(sheet.ac.value).toBe(17);
    expect(sheet.ac.calc).toBe('default');
    expect(sheet.ac.armor).toBe('Spiked Armor Ramstone');
  });

  it('iniciativa +2', () => {
    expect(sheet.initiative.total).toBe(2);
  });

  it('velocidad 40 ft y visión en la oscuridad 120 ft', () => {
    expect(sheet.movement.find((m) => m.key === 'walk').value).toBe(40);
    expect(sheet.senses.find((s) => s.key === 'darkvision').value).toBe(120);
    expect(sheet.senses.find((s) => s.key === 'tremorsense')).toBeUndefined();
  });

  it('PG 83/83 y 6d12', () => {
    expect(sheet.hp.max).toBe(83);
    expect(sheet.hp.value).toBe(83);
    expect(sheet.hitDice).toEqual([{ class: 'Barbarian', denomination: 'd12', max: 6, value: 6 }]);
  });

  it('resistencia a veneno', () => {
    expect(sheet.traits.dr).toEqual(['veneno']);
  });
});

describe('Braum: usos limitados', () => {
  it('Rage 4/4 y Rage Damage +2', () => {
    expect(feature(sheet, 'Rage').uses).toMatchObject({ max: 4, value: 4 });
    expect(sheet.scale.barbarian.rages).toBe(4);
    expect(sheet.scale.barbarian['rage-damage']).toBe(2);
  });

  it('Stonecunning 3/3', () => {
    expect(feature(sheet, 'Stonecunning').uses).toMatchObject({ max: 3, value: 3, recovery: 'descanso largo' });
  });
});

describe('Braum: ataques', () => {
  it('Greataxe +2: +9, 1d12+6 cortante, crítico 1d12+12', () => {
    const a = attack(sheet, 'Greataxe +2');
    expect(a.attack).toBe(9);
    expect(a.damage).toMatchObject({ formula: '1d12+6', crit: '1d12+12', types: 'cortante' });
  });

  it('Warhammer: +7, 1d8+4 contundente, versátil 1d10+4, maestría Push', () => {
    const a = attack(sheet, 'Warhammer');
    expect(a.attack).toBe(7);
    expect(a.damage).toMatchObject({ formula: '1d8+4', types: 'contundente' });
    expect(a.versatile.formula).toBe('1d10+4');
    expect(a.mastery).toBe('Empujar');
  });

  it('Dûrmangar: +7, 1d8+4 cortante, versátil 1d10+4, sin bonus mágico', () => {
    const a = attack(sheet, 'Dûrmangar');
    expect(a.attack).toBe(7);
    expect(a.damage).toMatchObject({ formula: '1d8+4', types: 'cortante' });
    expect(a.versatile.formula).toBe('1d10+4');
    expect(a.magicalBonus).toBeNull();
  });

  it('Unarmed Strike: +7, 5 contundente', () => {
    const a = attack(sheet, 'Unarmed Strike');
    expect(a.attack).toBe(7);
    expect(a.damage).toMatchObject({ formula: '5', types: 'contundente' });
  });

  it('spiked armor ramnstone: +7, 1d6+4 perforante', () => {
    const a = attack(sheet, 'spiked armor ramnstone');
    expect(a.attack).toBe(7);
    expect(a.damage).toMatchObject({ formula: '1d6+4', types: 'perforante' });
  });

  it('las armas equipadas van primero', () => {
    const firstUnequipped = sheet.attacks.findIndex((a) => !a.equipped);
    expect(sheet.attacks.slice(firstUnequipped).every((a) => !a.equipped)).toBe(true);
  });

  it('el crítico de la casa se puede desactivar', () => {
    const plain = derive(braum, { houseCrit: false });
    expect(attack(plain, 'Greataxe +2').damage.crit).toBeNull();
  });
});

describe('Braum: conjuros', () => {
  it('Create or Destroy alcohol a voluntad, CON, CD 14, 1/descanso largo', () => {
    const spell = sheet.spells.list.find((s) => s.name === 'Create or Destroy alcohol');
    expect(spell).toMatchObject({ method: 'atwill', ability: 'con', dc: 14 });
    expect(spell.uses).toMatchObject({ max: 1, value: 1, recovery: 'descanso largo' });
    expect(sheet.spells.slots).toEqual([]);
  });
});

describe('Braum: inventario', () => {
  it('100 po, 121.1 lb de 270 lb', () => {
    expect(sheet.inventory.currency.gp).toBe(100);
    expect(sheet.inventory.weight).toBe(121.1);
    expect(sheet.inventory.capacity).toBe(270);
  });
});

describe('Braum: con Furia activada', () => {
  it('daño cuerpo a cuerpo +2', () => {
    expect(attack(raged, 'Greataxe +2').damage.formula).toBe('1d12+8');
    expect(attack(raged, 'Warhammer').damage.formula).toBe('1d8+6');
  });

  it('resistencia a contundente, perforante y cortante', () => {
    expect(raged.traits.dr).toEqual(expect.arrayContaining(['veneno', 'contundente', 'perforante', 'cortante']));
  });

  it('ventaja en pruebas y salvaciones de FUE', () => {
    expect(save(raged, 'str').mode).toBe(1);
    expect(raged.abilities.str.checkMode).toBe(1);
    expect(skill(raged, 'ath').mode).toBe(1);
  });

  it('el toggle aparece y no altera la ficha sin activar', () => {
    expect(sheet.toggles.map((t) => t.id)).toContain('Rage');
    expect(save(sheet, 'str').mode).toBe(0);
    expect(sheet.traits.dr).toEqual(['veneno']);
  });
});
