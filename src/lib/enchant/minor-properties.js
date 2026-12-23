// Propiedades menores de la DMG 2024 (tabla d20). Solo nombres, tiradas y un resumen escrito por nosotros:
// el texto oficial no se copia. Lista tomada de una referencia de la DMG 2024; si el DM usa otra, se cambia aquí.
// Diferencias con la de 2014: ya no están Conscientious, Gleaming, Illusion, Language ni Wicked;
// "Hidden Message" pasa a "Secret Message" y "Song Craft" a "Songcraft".

export const MINOR_PROPERTY_DIE = 20;

export const OFFICIAL_MINOR_PROPERTIES = [
  { id: 'beacon', name: 'Beacon', roll: [1, 2], summary: 'As a Bonus Action, make the item shed light or put it out.' },
  { id: 'compass', name: 'Compass', roll: [3, 3], summary: 'As an action, learn which way is north.' },
  { id: 'delver', name: 'Delver', roll: [4, 4], summary: 'Underground, you know how deep you are and the way to the nearest stairs or ramp up or down.' },
  { id: 'guardian', name: 'Guardian', roll: [5, 6], summary: '+2 to Initiative rolls while you are not Incapacitated.' },
  { id: 'harmonious', name: 'Harmonious', roll: [7, 8], summary: 'Attuning to the item takes only 1 minute.' },
  { id: 'key', name: 'Key', roll: [9, 9], summary: 'The item unlocks one particular container, room, vault or door.' },
  { id: 'secret-message', name: 'Secret Message', roll: [10, 10], summary: 'A hidden message shows up on the item under a certain condition (a moon phase, a place…).' },
  { id: 'sentinel', name: 'Sentinel', roll: [11, 12], summary: 'Glows faintly when creatures of a type the DM chooses are within 120 feet.' },
  { id: 'songcraft', name: 'Songcraft', roll: [13, 13], summary: 'When it strikes a foe or is used against one, you hear a snatch of an old song.' },
  { id: 'strange-material', name: 'Strange Material', roll: [14, 15], summary: 'Made of a material odd for its purpose, with no loss of durability.' },
  { id: 'temperate', name: 'Temperate', roll: [16, 16], summary: 'Its bearer is unharmed by temperatures down to 0 °F or up to 100 °F.' },
  { id: 'unbreakable', name: 'Unbreakable', roll: [17, 17], summary: "Can't be broken without some special means." },
  { id: 'war-leader', name: 'War Leader', roll: [18, 18], summary: 'As an action, your voice or signal carries up to 600 feet until the end of your next turn.' },
  { id: 'waterborne', name: 'Waterborne', roll: [19, 19], summary: 'Floats on liquids and gives Advantage on Strength (Athletics) checks to swim.' },
];

const byRoll = (n) => OFFICIAL_MINOR_PROPERTIES.find((p) => n >= p.roll[0] && n <= p.roll[1]) ?? null;

/** La propiedad como se guarda en un proyecto (copia del nombre y del resumen, como las del libro). */
export const asMinorProperty = (p) => ({ id: `dmg:${p.id}`, name: p.name, description: p.summary, official: true });

/**
 * Tira en la tabla (d20). Con un 20 se tira dos veces y se vuelven a tirar los 20 siguientes.
 * Devuelve { rolls: [números], properties: [propiedades distintas] }. `rand(max)` devuelve un entero en [0, max).
 */
export function rollMinorProperty(rand = (max) => Math.floor(Math.random() * max)) {
  const d20 = () => 1 + rand(MINOR_PROPERTY_DIE);
  const rolls = [d20()];
  const found = [];
  let pending = rolls[0] === 20 ? 2 : 0;
  if (rolls[0] !== 20) found.push(byRoll(rolls[0]));
  let guard = 0;
  while (pending > 0 && guard++ < 50) {
    const n = d20();
    rolls.push(n);
    if (n === 20) continue;
    const p = byRoll(n);
    if (!found.includes(p)) found.push(p);
    pending -= 1;
  }
  return { rolls, properties: found };
}
