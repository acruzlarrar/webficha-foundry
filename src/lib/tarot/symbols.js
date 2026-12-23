// Un símbolo sencillo por carta (trazos en una caja de 24×24) para la cara generada por código.
// Se usa en las cartas CSS (como SVG) y en las texturas de las cartas 3D (dibujado en un canvas con Path2D).

export const SYMBOLS = {
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  star: 'M12 2.5l2.8 6.3 6.9.6-5.2 4.6 1.6 6.8L12 17.2l-6.1 3.6 1.6-6.8-5.2-4.6 6.9-.6Z',
  moon: 'M19.5 14.5A8 8 0 1 1 9.5 4.5a6.2 6.2 0 0 0 10 10Z',
  sun: 'M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9Z M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3M4.6 4.6l2.1 2.1M17.3 17.3l2.1 2.1M4.6 19.4l2.1-2.1M17.3 6.7l2.1-2.1',
  key: 'M7 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7Z M10.5 12H21.5M18 12v3.5M21 12v2.5',
  crown: 'M3 19h18M4 19 3 7.5l5 4 4-6.5 4 6.5 5-4-1 11.5Z',
  sword: 'M14.5 3.5h6v6L10 20M6.5 13.5l4 4M8 16l-4.5 4.5',
  shield: 'M12 2.5 20 5.5V11c0 4.8-3.2 8.3-8 10.5-4.8-2.2-8-5.7-8-10.5V5.5Z M12 7v10M8.5 11h7',
  skull: 'M12 3a8 8 0 0 0-5 14.2V20.5h10v-3.3A8 8 0 0 0 12 3Z M9 11.5h.01M15 11.5h.01M10.5 20.5v-2.5M13.5 20.5v-2.5',
  flame: 'M12 21.5c3.9 0 6.5-2.8 6.5-6.5 0-4.6-3.6-6.6-4.6-11.5-1.9 2.8-1 4.8-2.9 6.6-1-1-1.8-2-1.8-3.8-2.8 2.8-3.7 5.6-3.7 8.7 0 3.7 2.6 6.5 6.5 6.5Z',
  tower: 'M7 21.5V8.5l-1-4.5h12l-1 4.5v13Z M10 21.5v-4h4v4M10 11h1M13 11h1',
  scales: 'M12 3v18M7.5 21h9M4 7h16M6 7l-3 6.5h6Z M18 7l-3 6.5h6Z',
  wave: 'M2 8c3-3 5-3 8 0s5 3 8 0 3-2 4-2M2 13c3-3 5-3 8 0s5 3 8 0 3-2 4-2M2 18c3-3 5-3 8 0s5 3 8 0 3-2 4-2',
  tree: 'M12 22v-7 M12 15c-4 0-7-2.5-7-6a7 7 0 0 1 14 0c0 3.5-3 6-7 6Z M9 22h6',
  door: 'M6 21.5V5a6 6 0 0 1 12 0v16.5Z M4 21.5h16 M14.5 13h.01',
  gem: 'M6.5 3.5h11L21 9l-9 11.5L3 9Z M3 9h18M9.5 3.5 12 9l2.5-5.5M12 9v11.5',
  path: 'M4 21.5c2-6 8-5 8-10S8 6 10 2.5M20 21.5c-2-6-6-4-6-9',
  ring: 'M12 9a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13Z M9.5 2.5h5l1.5 3-4 3.5-4-3.5Z',
  book: 'M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17H6.5A2.5 2.5 0 0 0 4 21.5Z M4 21.5A2.5 2.5 0 0 1 6.5 19H20M8 7h8',
  beast: 'M4 10 3 4l5 3h8l5-3-1 6c1 4-2 10-8 10S3 14 4 10Z M9 12h.01M15 12h.01M10.5 16h3',
  stairs: 'M3 21.5h5v-5h5v-5h5v-5h4',
  void: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z',
};

// Palabras del nombre en inglés que eligen un símbolo con sentido; si ninguna encaja, se elige uno por el id.
const BY_NAME = [
  [/balance/i, 'scales'],
  [/sun/i, 'sun'],
  [/moon/i, 'moon'],
  [/star|comet|celestial/i, 'star'],
  [/key/i, 'key'],
  [/throne|fates/i, 'crown'],
  [/knight|warrior|lance/i, 'sword'],
  [/shield|statue/i, 'shield'],
  [/skull|corpse|undead|tomb/i, 'skull'],
  [/flame|campfire|fiend/i, 'flame'],
  [/tower|donjon|temple|ruin/i, 'tower'],
  [/ship|ooze|elemental/i, 'wave'],
  [/tree|plant|fey/i, 'tree'],
  [/door|tavern/i, 'door'],
  [/gem|mine/i, 'gem'],
  [/path|crossroads|bridge|map|maze/i, 'path'],
  [/ring/i, 'ring'],
  [/book|sage|mage|priest|expert|puzzle/i, 'book'],
  [/beast|talons|dragon|monstrosity|giant/i, 'beast'],
  [/stairway|pit|well|cavern/i, 'stairs'],
  [/void|aberration/i, 'void'],
];

const NAMES = Object.keys(SYMBOLS);

export function symbolFor(card) {
  const hit = BY_NAME.find(([re]) => re.test(card.nombreIngles));
  if (hit) return hit[1];
  let h = 0;
  for (const ch of card.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return NAMES[h % NAMES.length];
}
