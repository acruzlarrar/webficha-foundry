const FUNCTIONS = {
  floor: Math.floor,
  ceil: Math.ceil,
  round: Math.round,
  min: Math.min,
  max: Math.max,
  abs: Math.abs,
};

function getPath(obj, path) {
  return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
}

function lookup(rollData, path) {
  const value = getPath(rollData, path);
  if (typeof value === 'number' || typeof value === 'string') return value;
  return undefined;
}

// "@scale.barbarian.rage-damage" incluye guiones, pero "@mod-2" no; se prueba
// el tramo más largo y se va recortando por los guiones hasta encontrar la ruta.
export function substitute(formula, rollData = {}) {
  if (formula == null) return '';
  let failed = false;
  const out = String(formula).replace(/@([a-zA-Z_][\w.-]*)/g, (match, raw) => {
    let path = raw.replace(/[.-]+$/, '');
    while (path) {
      const value = lookup(rollData, path);
      if (value !== undefined) return `(${value === '' ? 0 : value})${raw.slice(path.length)}`;
      const cut = path.lastIndexOf('-');
      if (cut <= 0) break;
      path = path.slice(0, cut);
    }
    failed = true;
    return match;
  });
  return failed ? null : out;
}

function tokenize(src) {
  const tokens = [];
  const re = /\s*(?:(\d*)d(\d+)|(\d+(?:\.\d+)?|\.\d+)|([a-z]+)|([-+*/(),]))/gy;
  let pos = 0;
  src = src.trim();
  while (pos < src.length) {
    re.lastIndex = pos;
    const m = re.exec(src);
    if (!m) throw new Error(`Token inválido en "${src}"`);
    if (m[2] !== undefined) tokens.push({ t: 'dice', n: m[1] === '' ? 1 : Number(m[1]), d: Number(m[2]) });
    else if (m[3] !== undefined) tokens.push({ t: 'num', v: Number(m[3]) });
    else if (m[4] !== undefined) tokens.push({ t: 'fn', v: m[4] });
    else tokens.push({ t: 'op', v: m[5] });
    pos = re.lastIndex;
    while (pos < src.length && /\s/.test(src[pos])) pos++;
  }
  return tokens;
}

const flat = (v) => ({ flat: v, dice: [] });
const isFlat = (x) => x.dice.length === 0;

function add(a, b, sign = 1) {
  return {
    flat: a.flat + sign * b.flat,
    dice: [...a.dice, ...b.dice.map((d) => ({ ...d, n: d.n * sign }))],
  };
}

function scale(a, k) {
  return { flat: a.flat * k, dice: a.dice.map((d) => ({ ...d, n: d.n * k })) };
}

function parse(tokens) {
  let i = 0;
  const peek = () => tokens[i];
  const next = () => tokens[i++];
  const expectOp = (v) => {
    const tok = next();
    if (!tok || tok.t !== 'op' || tok.v !== v) throw new Error(`Se esperaba "${v}"`);
  };

  function expr() {
    let left = term();
    while (peek()?.t === 'op' && (peek().v === '+' || peek().v === '-')) {
      const op = next().v;
      left = add(left, term(), op === '+' ? 1 : -1);
    }
    return left;
  }

  function term() {
    let left = unary();
    while (peek()?.t === 'op' && (peek().v === '*' || peek().v === '/')) {
      const op = next().v;
      const right = unary();
      if (op === '*') {
        if (isFlat(right)) left = scale(left, right.flat);
        else if (isFlat(left)) left = scale(right, left.flat);
        else throw new Error('Producto de dados');
      } else {
        if (!isFlat(left) || !isFlat(right) || right.flat === 0) throw new Error('División no válida');
        left = flat(left.flat / right.flat);
      }
    }
    return left;
  }

  function unary() {
    const tok = peek();
    if (tok?.t === 'op' && (tok.v === '+' || tok.v === '-')) {
      next();
      const v = unary();
      return tok.v === '-' ? scale(v, -1) : v;
    }
    return primary();
  }

  function primary() {
    const tok = next();
    if (!tok) throw new Error('Fórmula incompleta');
    if (tok.t === 'num') return flat(tok.v);
    if (tok.t === 'dice') return { flat: 0, dice: [{ n: tok.n, d: tok.d }] };
    if (tok.t === 'op' && tok.v === '(') {
      const v = expr();
      expectOp(')');
      return v;
    }
    if (tok.t === 'fn') {
      const fn = Object.hasOwn(FUNCTIONS, tok.v) ? FUNCTIONS[tok.v] : null;
      if (!fn) throw new Error(`Función desconocida: ${tok.v}`);
      expectOp('(');
      const args = [expr()];
      while (peek()?.t === 'op' && peek().v === ',') {
        next();
        args.push(expr());
      }
      expectOp(')');
      if (!args.every(isFlat)) throw new Error('Dados dentro de una función');
      return flat(fn(...args.map((a) => a.flat)));
    }
    throw new Error('Token inesperado');
  }

  const result = expr();
  if (i < tokens.length) throw new Error('Sobran tokens');
  return result;
}

function mergeDice(dice) {
  const byFaces = new Map();
  for (const { n, d } of dice) byFaces.set(d, (byFaces.get(d) ?? 0) + n);
  return [...byFaces.entries()]
    .filter(([, n]) => n !== 0)
    .sort((a, b) => b[0] - a[0])
    .map(([d, n]) => ({ n, d }));
}

/** Evalúa una expresión que puede contener dados. Devuelve { flat, dice } o null. */
export function evaluateDice(formula, rollData = {}) {
  if (typeof formula === 'number') return Number.isFinite(formula) ? flat(formula) : null;
  if (formula == null || String(formula).trim() === '') return flat(0);
  const src = substitute(formula, rollData);
  if (src == null) return null;
  try {
    const result = parse(tokenize(src));
    if (!Number.isFinite(result.flat)) return null;
    return { flat: result.flat, dice: mergeDice(result.dice) };
  } catch {
    return null;
  }
}

/** Evalúa una fórmula numérica. Devuelve un número o null si no se puede resolver. */
export function resolveFormula(formula, rollData = {}) {
  const result = evaluateDice(formula, rollData);
  if (!result || result.dice.length) return null;
  return result.flat;
}

export function formatDice({ flat: f = 0, dice = [] } = {}) {
  const parts = dice.map(({ n, d }, idx) => {
    const term = `${Math.abs(n)}d${d}`;
    if (n < 0) return `-${term}`;
    return idx === 0 ? term : `+${term}`;
  });
  let out = parts.join('');
  if (f !== 0 || !out) {
    if (!out) out = String(f);
    else out += f > 0 ? `+${f}` : `-${Math.abs(f)}`;
  }
  return out;
}

export function formatMod(n) {
  if (n == null || Number.isNaN(n)) return '—';
  return n >= 0 ? `+${n}` : `−${Math.abs(n)}`;
}
