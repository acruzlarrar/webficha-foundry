import DOMPurify from 'dompurify';
import { ABILITIES, DAMAGE_TYPES } from './labels.js';

const LINK_TAGS = 'UUID|Compendium|variantrule|item|feat|action|status|itemProperty|spell|condition|sense|skill|class|subclass|race|background|creature|optfeature|deity|hazard|table|book|quickref|filter|5et|adventure|vehicle|disease|reward|psionic|object|trap|language|card|deck|boon|cult|recipe|facility|charoption|legroup|itemMastery|skillCheck|dice|damage|hit|d20|scaledice|scaledamage|chance|recharge|atk|atkr';

function argsOf(params) {
  const tokens = params.trim().split(/\s+/);
  const named = {};
  const positional = [];
  for (const t of tokens) {
    const m = t.match(/^(\w+)=(.*)$/);
    if (m) named[m[1].toLowerCase()] = m[2];
    else if (t) positional.push(t);
  }
  return { named, positional };
}

function abilityAbbr(key) {
  return ABILITIES[key?.toLowerCase()]?.abbr ?? key?.toUpperCase();
}

function inlineRoll(command, params) {
  const cmd = command.toLowerCase();
  const { named, positional } = argsOf(params);
  if (cmd === 'damage' || cmd === 'dmg') {
    const formula = named.formula ?? positional.filter((p) => !(p.toLowerCase() in DAMAGE_TYPES)).join(' ');
    const typeKey = named.type ?? positional.find((p) => p.toLowerCase() in DAMAGE_TYPES);
    const types = typeKey ? typeKey.split(/[|,]/).map((t) => DAMAGE_TYPES[t.toLowerCase()] ?? t).join(' o ') : '';
    return [formula, types].filter(Boolean).join(' ');
  }
  if (cmd === 'save' || cmd === 'check' || cmd === 'skill' || cmd === 'tool') {
    const ability = named.ability ?? positional.find((p) => p.toLowerCase() in ABILITIES);
    const dc = named.dc ?? positional.find((p) => /^\d+$/.test(p));
    const kind = cmd === 'save' ? 'salvación' : 'prueba';
    return [kind, ability ? `de ${ability.split(/[|,]/).map(abilityAbbr).join(' o ')}` : '', dc ? `CD ${dc}` : '']
      .filter(Boolean)
      .join(' ');
  }
  if (cmd === 'heal' || cmd === 'healing') return `${named.formula ?? positional[0] ?? ''} de curación`.trim();
  if (cmd === 'item' || cmd === 'lookup') return positional.join(' ');
  return named.formula ?? positional.join(' ');
}

/** Sustituye la sintaxis de enrichers de Foundry y 5etools por texto plano. */
export function cleanSyntax(html) {
  if (!html) return '';
  let out = String(html);

  out = out.replace(/@UUID\[([^\]]*)\](?:\{([^}]*)\})?/g, (_, uuid, lbl) => lbl ?? uuid.split('.').pop());
  out = out.replace(/@Embed\[[^\]]*\](?:\{[^}]*\})?/g, '');
  out = out.replace(/&(?:amp;)?Reference\[([^\]]*)\](?:\{([^}]*)\})?/g, (_, ref, lbl) => {
    if (lbl) return lbl;
    const value = ref.includes('=') ? ref.split('=').pop() : ref;
    return value.replace(/([a-z])([A-Z])/g, '$1 $2');
  });
  out = out.replace(/\[\[\/(\w+)\s*([^\]]*)\]\](?:\{([^}]*)\})?/g, (_, cmd, params, lbl) => lbl ?? inlineRoll(cmd, params));
  out = out.replace(/\[\[([^\]]*)\]\](?:\{([^}]*)\})?/g, (_, expr, lbl) => lbl ?? expr.trim());
  out = out.replace(new RegExp(`@(?:${LINK_TAGS})\\[([^\\]]*)\\](?:\\{([^}]*)\\})?`, 'g'), (_, inner, lbl) => {
    if (lbl) return lbl;
    const parts = inner.split('|');
    return (parts[2] || parts[0]).trim();
  });
  // Etiquetas 5etools con formato {@tag texto|fuente|mostrado}
  out = out.replace(/\{@\w+ ([^}]*)\}/g, (_, inner) => {
    const parts = inner.split('|');
    return (parts[2] || parts[0]).trim();
  });
  return out;
}

const isAbsolute = (src) => /^(https?:)?\/\//i.test(src) || /^data:image\//i.test(src);

/** Limpia y sanea una descripción HTML para mostrarla. */
export function enrichHTML(html) {
  const cleaned = cleanSyntax(html);
  if (!cleaned) return '';
  const fragment = DOMPurify.sanitize(cleaned, {
    RETURN_DOM_FRAGMENT: true,
    FORBID_TAGS: ['style', 'script', 'iframe', 'form', 'input', 'button'],
    FORBID_ATTR: ['style', 'onerror', 'onclick'],
  });
  for (const a of fragment.querySelectorAll('a')) {
    a.replaceWith(...a.childNodes);
  }
  for (const img of fragment.querySelectorAll('img')) {
    const src = img.getAttribute('src') ?? '';
    if (!isAbsolute(src)) {
      img.remove();
      continue;
    }
    img.setAttribute('loading', 'lazy');
    img.removeAttribute('width');
    img.removeAttribute('height');
  }
  for (const el of fragment.querySelectorAll('[class]')) el.removeAttribute('class');
  const div = document.createElement('div');
  div.appendChild(fragment);
  return div.innerHTML.replace(/(<p>\s*<\/p>)+$/g, '').trim();
}
