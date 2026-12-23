// Temas por ficha ("skins"). Nombres de estética, nunca de personaje (el repo es público).
// Cada tema sustituye las variables de color de la paleta (claro y oscuro), y puede traer fuentes de títulos,
// color de dados, efectos animados opcionales y un CSS propio con adornos (src/themes/<id>.css).

/** Variables de styles.css que un tema puede sustituir (clave → variable CSS). */
export const TOKEN_VARS = {
  bubble: '--bubble',
  blush: '--blush',
  glaucous: '--glaucous',
  velvet: '--velvet',
  petal: '--petal',
  bg: '--bg',
  bgTintA: '--bg-tint-a',
  bgTintB: '--bg-tint-b',
  paper: '--paper',
  paper2: '--paper-2',
  paper3: '--paper-3',
  line: '--line',
  lineStrong: '--line-strong',
  ink: '--ink',
  inkSoft: '--ink-soft',
  inkFaint: '--ink-faint',
  heading: '--heading',
  accent: '--accent',
  accentSoft: '--accent-soft',
  bubbleInk: '--bubble-ink',
  glaucousInk: '--glaucous-ink',
  success: '--success',
  spot: '--spot',
};

export const REQUIRED_TOKENS = ['bg', 'paper', 'paper2', 'paper3', 'line', 'lineStrong', 'ink', 'inkSoft', 'inkFaint', 'heading', 'accent', 'bubble', 'blush', 'glaucous', 'velvet', 'petal', 'bubbleInk', 'glaucousInk', 'success'];

const CLASSIC = {
  light: {
    bubble: '#ef798a', blush: '#f7a9a8', glaucous: '#7d82b8', velvet: '#613f75', petal: '#e5c3d1',
    bg: '#faf3f6', bgTintA: 'rgba(247, 169, 168, 0.18)', bgTintB: 'rgba(125, 130, 184, 0.12)',
    paper: '#fffbfc', paper2: '#fbf1f5', paper3: '#f5e6ed', line: '#ecdbe3', lineStrong: '#dcc0ce',
    ink: '#34213f', inkSoft: '#6b5577', inkFaint: '#9a87a3', heading: '#613f75', accent: '#613f75',
    accentSoft: 'rgba(97, 63, 117, 0.08)', bubbleInk: '#b8435a', glaucousInk: '#4f5592', success: '#5f8f7a', spot: 'rgba(239, 121, 138, 0.1)',
  },
  dark: {
    bubble: '#ef798a', blush: '#f7a9a8', glaucous: '#7d82b8', velvet: '#613f75', petal: '#e5c3d1',
    bg: '#1b1322', bgTintA: 'rgba(239, 121, 138, 0.07)', bgTintB: 'rgba(125, 130, 184, 0.09)',
    paper: '#251a2e', paper2: '#2c2036', paper3: '#352840', line: '#3b2c47', lineStrong: '#4f3b5e',
    ink: '#f2e7ee', inkSoft: '#c8b5cf', inkFaint: '#8e7b98', heading: '#e5c3d1', accent: '#c9a6dc',
    accentSoft: 'rgba(229, 195, 209, 0.08)', bubbleInk: '#f7a9a8', glaucousInk: '#aeb2e0', success: '#8cc1a8', spot: 'rgba(229, 195, 209, 0.07)',
  },
};

const palette = (light, dark) => ({ light, dark });

/**
 * Registro de temas. `effects`: ambient (fondo animado, CSS), cursor (rastro, canvas), ornaments (adornos SVG/CSS),
 * bgArt: qué hace con el fondo de biblioteca ('keep', 'tint' o 'replace').
 * `variants` (opcional): paletas alternativas que se eligen en el selector (p. ej. las estaciones).
 */
export const THEMES = [
  {
    id: 'classic',
    name: 'Classic',
    blurb: 'The pastel codex.',
    tokens: CLASSIC,
    dice: { color: '#7d82b8' },
    effects: { ambient: null, cursor: null, ornaments: false, bgArt: 'keep' },
  },
  {
    id: 'arcane',
    name: 'Arcane',
    blurb: 'Tarot, cosmic and folk horror: stars, candles, a red thread and the eye.',
    fonts: { heading: "'Nodesto Caps Condensed', Georgia, serif" },
    tokens: palette(
      {
        bubble: '#9e2a3a', blush: '#c9a45c', glaucous: '#6b5aa0', velvet: '#4b2d63', petal: '#dccbae',
        bg: '#f4eee2', bgTintA: 'rgba(201, 164, 92, 0.16)', bgTintB: 'rgba(97, 63, 117, 0.12)',
        paper: '#fdfaf2', paper2: '#f6efe0', paper3: '#ede2cc', line: '#e0d2b6', lineStrong: '#c9b48c',
        ink: '#2a1c38', inkSoft: '#56446a', inkFaint: '#7e6e88', heading: '#4b2d63', accent: '#56347a',
        accentSoft: 'rgba(86, 52, 122, 0.08)', bubbleInk: '#8f2436', glaucousInk: '#4a3f88', success: '#4a7a5f', spot: 'rgba(201, 164, 92, 0.12)',
      },
      {
        bubble: '#c4495e', blush: '#d9b46a', glaucous: '#9d8fd6', velvet: '#7a52a3', petal: '#3a2b4a',
        bg: '#110b18', bgTintA: 'rgba(217, 180, 106, 0.06)', bgTintB: 'rgba(122, 82, 163, 0.12)',
        paper: '#1b1325', paper2: '#22192e', paper3: '#2b2039', line: '#352846', lineStrong: '#4e3c63',
        ink: '#efe6f5', inkSoft: '#c6b6d8', inkFaint: '#9282a6', heading: '#e3c98e', accent: '#c9a8f0',
        accentSoft: 'rgba(201, 168, 240, 0.08)', bubbleInk: '#f08a9c', glaucousInk: '#b8adf0', success: '#7fbf9f', spot: 'rgba(217, 180, 106, 0.08)',
      },
    ),
    dice: { color: '#56347a' },
    effects: { ambient: 'stars', cursor: 'stardust', ornaments: true, bgArt: 'tint' },
  },
  {
    id: 'twin',
    name: 'Twin',
    blurb: 'A Vistani tragedy in crimson and silver: curtains, masks and a silver thread.',
    tokens: palette(
      {
        bubble: '#b3273b', blush: '#b9c0ca', glaucous: '#8a93a3', velvet: '#6b1a26', petal: '#e6d3d6',
        bg: '#f6f2f2', bgTintA: 'rgba(179, 39, 59, 0.08)', bgTintB: 'rgba(138, 147, 163, 0.14)',
        paper: '#fefcfc', paper2: '#f7f0f0', paper3: '#eee3e4', line: '#e3d6d8', lineStrong: '#cbb6ba',
        ink: '#2a1418', inkSoft: '#5c4247', inkFaint: '#85707a', heading: '#7a1e2c', accent: '#8c2232',
        accentSoft: 'rgba(140, 34, 50, 0.07)', bubbleInk: '#9b1f32', glaucousInk: '#4f5866', success: '#4f7d64', spot: 'rgba(179, 39, 59, 0.08)',
      },
      {
        bubble: '#d94a5d', blush: '#c8ced8', glaucous: '#aab3c2', velvet: '#a32a3b', petal: '#3a2228',
        bg: '#130a0c', bgTintA: 'rgba(217, 74, 93, 0.07)', bgTintB: 'rgba(200, 206, 216, 0.06)',
        paper: '#1e1114', paper2: '#26161a', paper3: '#301c21', line: '#3c242a', lineStrong: '#5a3a42',
        ink: '#f3e9ea', inkSoft: '#cfbcbf', inkFaint: '#9a8790', heading: '#dfe3ea', accent: '#ec7584',
        accentSoft: 'rgba(236, 117, 132, 0.08)', bubbleInk: '#f08a96', glaucousInk: '#c3cad6', success: '#7fbf9f', spot: 'rgba(200, 206, 216, 0.06)',
      },
    ),
    dice: { color: '#8c2232' },
    effects: { ambient: null, cursor: null, ornaments: true, bgArt: 'tint' },
  },
  {
    id: 'forge',
    name: 'Forge',
    blurb: 'A dwarven forge: dark iron, copper, rising embers and riveted plates.',
    tokens: palette(
      {
        bubble: '#c8551f', blush: '#cf884c', glaucous: '#6f7a84', velvet: '#5b3a26', petal: '#e3d3c2',
        bg: '#f1eee9', bgTintA: 'rgba(200, 85, 31, 0.08)', bgTintB: 'rgba(111, 122, 132, 0.12)',
        paper: '#fbf9f6', paper2: '#f2eee8', paper3: '#e7e0d6', line: '#dbd2c5', lineStrong: '#c1b4a1',
        ink: '#26201b', inkSoft: '#574c42', inkFaint: '#7f7368', heading: '#7a3f1d', accent: '#8f4519',
        accentSoft: 'rgba(143, 69, 25, 0.07)', bubbleInk: '#a23f12', glaucousInk: '#4a545d', success: '#557a55', spot: 'rgba(207, 136, 76, 0.1)',
      },
      {
        bubble: '#ff7a33', blush: '#d9935a', glaucous: '#8f9aa5', velvet: '#b5653a', petal: '#3b2f27',
        bg: '#121011', bgTintA: 'rgba(255, 122, 51, 0.06)', bgTintB: 'rgba(143, 154, 165, 0.06)',
        paper: '#1c1a1a', paper2: '#242120', paper3: '#2d2927', line: '#393330', lineStrong: '#554a43',
        ink: '#f1ebe5', inkSoft: '#cbbfb4', inkFaint: '#958a7e', heading: '#f2a660', accent: '#f39149',
        accentSoft: 'rgba(243, 145, 73, 0.08)', bubbleInk: '#ffa166', glaucousInk: '#b3bcc6', success: '#8fbf8f', spot: 'rgba(255, 122, 51, 0.07)',
      },
    ),
    dice: { color: '#8f4519' },
    effects: { ambient: 'embers', cursor: null, ornaments: true, bgArt: 'replace' },
  },
  {
    id: 'seasons',
    name: 'Seasons',
    blurb: 'Spirits of the seasons: petals, sun, falling leaves or snow.',
    defaultVariant: 'auto',
    variants: {
      spring: {
        name: 'Spring',
        dice: { color: '#4a7a3f' },
        tokens: palette(
          {
            bubble: '#e07a9a', blush: '#f0b6c6', glaucous: '#7fa37a', velvet: '#3f6b3a', petal: '#f4dbe3',
            bg: '#f4f7ef', bgTintA: 'rgba(224, 122, 154, 0.12)', bgTintB: 'rgba(127, 163, 122, 0.12)',
            paper: '#fdfef9', paper2: '#f3f6ec', paper3: '#e8eedc', line: '#dbe3cc', lineStrong: '#c0cdab',
            ink: '#23301f', inkSoft: '#4d5c46', inkFaint: '#74816c', heading: '#3a6535', accent: '#44723a',
            accentSoft: 'rgba(68, 114, 58, 0.08)', bubbleInk: '#a8395c', glaucousInk: '#3e6a3a', success: '#4f7d4a', spot: 'rgba(224, 122, 154, 0.1)',
          },
          {
            bubble: '#f08fae', blush: '#f5bccb', glaucous: '#9cc48f', velvet: '#6fa860', petal: '#2f3a2b',
            bg: '#10150f', bgTintA: 'rgba(240, 143, 174, 0.06)', bgTintB: 'rgba(156, 196, 143, 0.07)',
            paper: '#1a2118', paper2: '#212a1f', paper3: '#293426', line: '#33402f', lineStrong: '#4b5d45',
            ink: '#eef4ea', inkSoft: '#c3d0bd', inkFaint: '#8d9b86', heading: '#f2b8c9', accent: '#a8d48f',
            accentSoft: 'rgba(168, 212, 143, 0.08)', bubbleInk: '#f5a3bd', glaucousInk: '#b5dba5', success: '#9fd08f', spot: 'rgba(240, 143, 174, 0.07)',
          },
        ),
      },
      summer: {
        name: 'Summer',
        dice: { color: '#a85a00' },
        tokens: palette(
          {
            bubble: '#e0702b', blush: '#f2b84b', glaucous: '#3f8fa6', velvet: '#8a4f00', petal: '#f6e3b5',
            bg: '#faf6ea', bgTintA: 'rgba(242, 184, 75, 0.16)', bgTintB: 'rgba(63, 143, 166, 0.1)',
            paper: '#fffdf6', paper2: '#fbf4e3', paper3: '#f3e8cc', line: '#e9dcb8', lineStrong: '#d4bf8a',
            ink: '#2c2310', inkSoft: '#5a4c2c', inkFaint: '#7f7250', heading: '#8f5200', accent: '#975800',
            accentSoft: 'rgba(151, 88, 0, 0.08)', bubbleInk: '#a34510', glaucousInk: '#2a6d80', success: '#4f7d4a', spot: 'rgba(242, 184, 75, 0.12)',
          },
          {
            bubble: '#ff8a4c', blush: '#f5c463', glaucous: '#6fc2d9', velvet: '#c98a2a', petal: '#3a3020',
            bg: '#15120a', bgTintA: 'rgba(245, 196, 99, 0.07)', bgTintB: 'rgba(111, 194, 217, 0.06)',
            paper: '#201b10', paper2: '#2a2314', paper3: '#342b19', line: '#3f3420', lineStrong: '#5e4e2e',
            ink: '#f7f0e0', inkSoft: '#d7c9a8', inkFaint: '#9f9273', heading: '#ffc95c', accent: '#ffb347',
            accentSoft: 'rgba(255, 179, 71, 0.08)', bubbleInk: '#ffa877', glaucousInk: '#8fd4e6', success: '#9fd08f', spot: 'rgba(245, 196, 99, 0.07)',
          },
        ),
      },
      autumn: {
        name: 'Autumn',
        dice: { color: '#9c4415' },
        tokens: palette(
          {
            bubble: '#c2491d', blush: '#d99a3d', glaucous: '#7a6a3a', velvet: '#6e2f12', petal: '#ecd2b8',
            bg: '#f6f0e8', bgTintA: 'rgba(217, 154, 61, 0.14)', bgTintB: 'rgba(194, 73, 29, 0.08)',
            paper: '#fdf9f4', paper2: '#f6eee4', paper3: '#ede0d0', line: '#e0d0bc', lineStrong: '#c7af8f',
            ink: '#2e1d12', inkSoft: '#5f4532', inkFaint: '#84705f', heading: '#843812', accent: '#923f12',
            accentSoft: 'rgba(146, 63, 18, 0.08)', bubbleInk: '#9c3810', glaucousInk: '#5a4d22', success: '#5d7a3f', spot: 'rgba(217, 154, 61, 0.1)',
          },
          {
            bubble: '#f06a3a', blush: '#e8b25a', glaucous: '#c4b06a', velvet: '#b5602a', petal: '#3a2a1f',
            bg: '#150e0a', bgTintA: 'rgba(232, 178, 90, 0.07)', bgTintB: 'rgba(240, 106, 58, 0.06)',
            paper: '#211710', paper2: '#2a1d14', paper3: '#34251a', line: '#402e21', lineStrong: '#604634',
            ink: '#f5ebe1', inkSoft: '#d4bfa9', inkFaint: '#9e8976', heading: '#f2a65a', accent: '#eb8c45',
            accentSoft: 'rgba(235, 140, 69, 0.08)', bubbleInk: '#ff9a6e', glaucousInk: '#d9c88a', success: '#a8c47f', spot: 'rgba(232, 178, 90, 0.07)',
          },
        ),
      },
      winter: {
        name: 'Winter',
        dice: { color: '#33598a' },
        tokens: palette(
          {
            bubble: '#5a8fc2', blush: '#a9c7e3', glaucous: '#6f8fb0', velvet: '#2f4f73', petal: '#dbe6f0',
            bg: '#f1f4f8', bgTintA: 'rgba(169, 199, 227, 0.2)', bgTintB: 'rgba(111, 143, 176, 0.1)',
            paper: '#fbfcfe', paper2: '#f0f4f8', paper3: '#e3eaf1', line: '#d6dfe8', lineStrong: '#b6c4d2',
            ink: '#17222e', inkSoft: '#435365', inkFaint: '#6d7d8e', heading: '#2f4f73', accent: '#33598a',
            accentSoft: 'rgba(51, 89, 138, 0.08)', bubbleInk: '#2d5f91', glaucousInk: '#2f4f73', success: '#4f7d6a', spot: 'rgba(169, 199, 227, 0.14)',
          },
          {
            bubble: '#7fb3e6', blush: '#b8d4ee', glaucous: '#9db7d1', velvet: '#5f88b5', petal: '#243040',
            bg: '#0c1118', bgTintA: 'rgba(184, 212, 238, 0.06)', bgTintB: 'rgba(127, 179, 230, 0.06)',
            paper: '#151c26', paper2: '#1b2430', paper3: '#222d3b', line: '#2b3847', lineStrong: '#415366',
            ink: '#eaf1f8', inkSoft: '#bccada', inkFaint: '#8899ac', heading: '#cfe3f7', accent: '#8fbbe8',
            accentSoft: 'rgba(143, 187, 232, 0.08)', bubbleInk: '#a9cdf2', glaucousInk: '#b8cfe6', success: '#8fcfb5', spot: 'rgba(184, 212, 238, 0.06)',
          },
        ),
      },
    },
    effects: { ambient: 'seasons', cursor: null, ornaments: true, bgArt: 'replace' },
  },
  {
    id: 'hearth',
    name: 'Hearth',
    blurb: 'Home and kitchen: warm wood, cream, sage and wheat by a breathing fire.',
    tokens: palette(
      {
        bubble: '#c0763a', blush: '#e0b860', glaucous: '#7f9a74', velvet: '#6b4423', petal: '#e9dcc0',
        bg: '#f7f1e6', bgTintA: 'rgba(224, 184, 96, 0.16)', bgTintB: 'rgba(127, 154, 116, 0.1)',
        paper: '#fffcf5', paper2: '#f7f0e2', paper3: '#eee3cd', line: '#e3d6bd', lineStrong: '#cbb792',
        ink: '#2b2117', inkSoft: '#5a4a39', inkFaint: '#817162', heading: '#6b4423', accent: '#74502e',
        accentSoft: 'rgba(116, 80, 46, 0.08)', bubbleInk: '#95521f', glaucousInk: '#4e6b45', success: '#5a7f4f', spot: 'rgba(224, 184, 96, 0.12)',
      },
      {
        bubble: '#e8904a', blush: '#e8c675', glaucous: '#a3bf96', velvet: '#b07a45', petal: '#3a2f22',
        bg: '#15110c', bgTintA: 'rgba(232, 144, 74, 0.07)', bgTintB: 'rgba(163, 191, 150, 0.05)',
        paper: '#201a13', paper2: '#292118', paper3: '#33291e', line: '#3e3224', lineStrong: '#5c4a35',
        ink: '#f5ede0', inkSoft: '#d3c3a8', inkFaint: '#9e8e76', heading: '#f0c987', accent: '#e3ab63',
        accentSoft: 'rgba(227, 171, 99, 0.08)', bubbleInk: '#f5ad78', glaucousInk: '#bcd6b0', success: '#a3c896', spot: 'rgba(232, 144, 74, 0.07)',
      },
    ),
    dice: { color: '#74502e' },
    effects: { ambient: 'hearth', cursor: null, ornaments: true, bgArt: 'replace' },
  },
  {
    id: 'grave',
    name: 'Grave',
    blurb: 'Undeath and ashes: ash grey, spectral green, bone and low fog.',
    tokens: palette(
      {
        bubble: '#4f8f6f', blush: '#d8d0bd', glaucous: '#6f7f78', velvet: '#2f4f40', petal: '#e3e0d6',
        bg: '#eeefed', bgTintA: 'rgba(79, 143, 111, 0.1)', bgTintB: 'rgba(111, 127, 120, 0.1)',
        paper: '#fafaf8', paper2: '#f0f1ee', paper3: '#e4e6e2', line: '#d7dad5', lineStrong: '#b7bcb4',
        ink: '#1e2220', inkSoft: '#4a504c', inkFaint: '#717874', heading: '#2f4f40', accent: '#2f6b52',
        accentSoft: 'rgba(47, 107, 82, 0.08)', bubbleInk: '#2c6b4f', glaucousInk: '#3f4f48', success: '#3f7d5f', spot: 'rgba(79, 143, 111, 0.08)',
      },
      {
        bubble: '#6fd6a0', blush: '#d9d1bd', glaucous: '#9aaba3', velvet: '#3f8f6a', petal: '#262b29',
        bg: '#0d0f0e', bgTintA: 'rgba(111, 214, 160, 0.05)', bgTintB: 'rgba(217, 209, 189, 0.04)',
        paper: '#171a19', paper2: '#1d2120', paper3: '#242928', line: '#2d3331', lineStrong: '#46504c',
        ink: '#ecefe9', inkSoft: '#c0c7c0', inkFaint: '#8a948e', heading: '#a3e8c4', accent: '#7fdcaa',
        accentSoft: 'rgba(127, 220, 170, 0.08)', bubbleInk: '#9fe8c2', glaucousInk: '#b5c4bc', success: '#8fd6b0', spot: 'rgba(111, 214, 160, 0.05)',
      },
    ),
    dice: { color: '#2f6b52' },
    effects: { ambient: 'fog', cursor: null, ornaments: true, bgArt: 'tint' },
  },
  {
    id: 'regal',
    name: 'Regal',
    blurb: 'High fantasy: velvet banners, gold trim and Cinzel lettering.',
    tokens: palette(
      {
        ...CLASSIC.light,
        bg: '#f6ecf0', paper: '#fffaf6', paper2: '#fbf2f2', paper3: '#f4e5ea', line: '#ead8d8', lineStrong: '#d8bfa0', heading: '#4e2f60', accent: '#4e2f60',
      },
      {
        ...CLASSIC.dark,
        bg: '#150c1b', paper: '#221629', paper2: '#2a1c33', paper3: '#33243d', line: '#3d2c45', lineStrong: '#6b5333', heading: '#ecd9a4',
      },
    ),
    dice: { color: '#4e2f60' },
    effects: { ambient: null, cursor: null, ornaments: true, bgArt: 'keep' },
  },
];

export const themeById = (id) => THEMES.find((t) => t.id === id) ?? THEMES[0];

/** Estación del hemisferio norte para una fecha (para "Follow real season"). */
export function seasonFor(date = new Date()) {
  const m = new Date(date).getMonth(); // 0 = enero
  if (m >= 2 && m <= 4) return 'spring';
  if (m >= 5 && m <= 7) return 'summer';
  if (m >= 8 && m <= 10) return 'autumn';
  return 'winter';
}

/** Variante efectiva: 'auto' sigue la fecha; sin variantes, null. */
export function resolveVariant(theme, variant, date = new Date()) {
  if (!theme.variants) return null;
  const v = variant && variant !== 'auto' ? variant : theme.defaultVariant ?? 'auto';
  return v === 'auto' ? seasonFor(date) : theme.variants[v] ? v : seasonFor(date);
}

/** Tokens y dados de un tema (y su variante) para un modo ('light' | 'dark'). */
export function themeLook(theme, variant, mode, date) {
  const v = resolveVariant(theme, variant, date);
  const source = v ? theme.variants[v] : theme;
  return { tokens: source.tokens[mode], dice: source.dice ?? theme.dice, variant: v };
}

const toCss = (tokens) =>
  Object.entries(tokens)
    .filter(([k]) => TOKEN_VARS[k])
    .map(([k, v]) => `  ${TOKEN_VARS[k]}: ${v};`)
    .join('\n');

/**
 * CSS con las variables del tema en claro y oscuro, con los mismos selectores que styles.css pero más específicos
 * (`:root[data-skin=…]`), así que siempre ganan a la paleta base.
 */
export function themeCss(theme, variant, date) {
  if (theme.id === 'classic') return '';
  const sel = `:root[data-skin='${theme.id}']`;
  const light = themeLook(theme, variant, 'light', date).tokens;
  const dark = themeLook(theme, variant, 'dark', date).tokens;
  const font = theme.fonts?.heading ? `  --font-name: ${theme.fonts.heading};\n` : '';
  return `${sel} {\n${toCss(light)}\n${font}}\n@media (prefers-color-scheme: dark) {\n  ${sel}:not([data-theme='light']) {\n${toCss(dark)}\n  }\n}\n${sel}[data-theme='dark'] {\n${toCss(dark)}\n}\n`;
}

// ---------- Contraste (WCAG) ----------

function rgb(hex) {
  const h = hex.replace('#', '');
  const n = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  return [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) / 255);
}

const lum = (hex) => {
  const [r, g, b] = rgb(hex).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** Relación de contraste entre dos colores hex (1 a 21). */
export function contrast(a, b) {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/** Todas las paletas (tema y variante) de un tema, para revisarlas o enseñarlas en el selector. */
export function allLooks(theme) {
  const variants = theme.variants ? Object.keys(theme.variants) : [null];
  return variants.flatMap((v) => ['light', 'dark'].map((mode) => ({ theme: theme.id, variant: v, mode, tokens: (v ? theme.variants[v] : theme).tokens[mode], dice: (v && theme.variants[v].dice) || theme.dice })));
}

// ---------- Dados ----------

/** Colores que se ofrecen para los dados en el selector (los de los temas, sin repetir). */
export const DICE_SWATCHES = [...new Set(THEMES.flatMap((th) => [th.dice?.color, ...Object.values(th.variants ?? {}).map((v) => v.dice?.color)]).filter(Boolean))];

function shade(hex, amount) {
  const n = hex.replace('#', '');
  const c = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16));
  const mixed = c.map((v) => Math.round(amount < 0 ? v * (1 + amount) : v + (255 - v) * amount));
  return `#${mixed.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/**
 * Oscurece un color hasta que los números blancos del dado 3D se lean bien (contraste >= 3, texto grande).
 * Así un color propio muy claro no deja el 20 o el 1 ilegibles.
 */
export function readableDice(hex) {
  if (!/^#[0-9a-f]{6}$/i.test(hex ?? '')) return null;
  let c = hex.toLowerCase();
  for (let i = 0; i < 12 && contrast(c, '#ffffff') < 3; i++) c = shade(c, -0.12);
  return c;
}

/**
 * Color de los dados de la ficha: el propio si se eligió uno (appearance.dice), si no el del tema.
 * null = los colores de siempre (tema clásico o temas apagados).
 */
export function diceColorFor(enabled, appearance = {}) {
  if (!enabled) return null;
  const theme = themeById(appearance.skin);
  if (appearance.dice && appearance.dice !== 'theme') return readableDice(appearance.dice);
  if (theme.id === 'classic') return null;
  return readableDice(themeLook(theme, appearance.variant, 'light').dice.color);
}

/** Variante más oscura del color de los dados (para las salvaciones de muerte). */
export const darkerDice = (hex) => shade(hex, -0.35);
