import { withBonus } from './roll.js';

/** Peticiones de tirada de un arma: ataque (con daño y crítico como acciones de seguimiento), daño, versátil y crítico. */
export function attackRequests(attack) {
  const damage = attack.damage?.formula
    ? { label: `${attack.name} · damage`, formula: attack.damage.formula, kind: 'damage', types: attack.damage.types }
    : null;
  const versatile = attack.versatile?.formula
    ? { label: `${attack.name} · two-handed`, formula: attack.versatile.formula, kind: 'damage', types: attack.versatile.types }
    : null;
  const crit = attack.damage?.critRoll
    ? { label: `${attack.name} · critical`, formula: attack.damage.critRoll, kind: 'damage', types: attack.damage.types }
    : null;
  const followUps = [
    damage && { label: 'Damage', request: damage },
    versatile && { label: 'Two-handed', request: versatile },
    crit && { label: 'Critical', request: crit, crit: true },
  ].filter(Boolean);
  return {
    attack: { label: `${attack.name} · attack`, formula: withBonus('1d20', attack.attack), kind: 'attack', followUps },
    damage,
    versatile,
    crit,
  };
}

/** Peticiones a partir de las actividades de un rasgo, objeto o conjuro (`item.rolls`). */
export function itemRequests(item) {
  const rolls = item.rolls ?? [];
  const toRequest = (r) => ({
    label: `${item.name} · ${r.label.toLowerCase()}`,
    formula: r.formula,
    kind: r.kind === 'custom' ? 'custom' : r.kind,
    types: r.types,
  });
  const damage = rolls.filter((r) => r.kind === 'damage' || r.kind === 'healing').map(toRequest);
  return rolls.map((r) => {
    if (r.kind === 'dc') return { ...r, request: null };
    const request = toRequest(r);
    if (r.kind === 'attack') request.followUps = damage.map((d) => ({ label: d.label.split(' · ').pop(), request: d }));
    return { ...r, request };
  });
}
