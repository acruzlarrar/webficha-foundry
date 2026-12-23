import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const mounted = [];
function render(ui) {
  const el = document.createElement('div');
  document.body.appendChild(el);
  const root = createRoot(el);
  act(() => root.render(ui));
  const handle = { container: el, unmount: () => act(() => root.unmount()) };
  mounted.push(handle);
  return handle;
}
function cleanup() {
  while (mounted.length) {
    const m = mounted.pop();
    try { m.unmount(); } catch {}
    m.container.remove();
  }
}
const byButton = (re) => [...document.querySelectorAll('button')].find((b) => re.test(b.textContent));
const byLabel = (re) => [...document.querySelectorAll('label')].find((l) => re.test(l.textContent.trim()))?.querySelector('input');

const memory = new Map();
vi.stubGlobal('localStorage', {
  getItem: (k) => (memory.has(k) ? memory.get(k) : null),
  setItem: (k, v) => memory.set(k, String(v)),
  removeItem: (k) => memory.delete(k),
  clear: () => memory.clear(),
});

const rpc = vi.fn();
vi.mock('../lib/app/supabase.js', () => ({ supabase: { rpc: (...args) => rpc(...args) } }));

const { THEMES, REQUIRED_TOKENS, themeById, themeLook, themeCss, contrast, allLooks, resolveVariant, seasonFor } = await import('../lib/app/themes.js');
const { effectsFor } = await import('../lib/app/effects.js');
const { storage } = await import('../lib/app/storage.js');
const cloud = await import('../lib/app/cloud.js');
const { default: ThemePicker } = await import('../components/themes/ThemePicker.jsx');
const { default: ThemeEffects } = await import('../components/themes/ThemeEffects.jsx');

beforeEach(() => {
  cleanup();
  rpc.mockReset();
  localStorage.clear();
});

describe('registro de temas', () => {
  it('empieza por el clásico, sin nombres de personaje y con ids únicos', () => {
    expect(THEMES[0].id).toBe('classic');
    expect(new Set(THEMES.map((t) => t.id)).size).toBe(THEMES.length);
    expect(themeById('no-existe').id).toBe('classic');
    const text = JSON.stringify(THEMES).toLowerCase();
    for (const name of ['hilda', 'braum', 'vanya', 'astor', 'myrrith', 'rynnara']) expect(text).not.toContain(name);
  });

  it('cada tema (y cada estación) trae todos los tokens en claro y oscuro, y color de dados', () => {
    for (const theme of THEMES) {
      for (const look of allLooks(theme)) {
        for (const key of REQUIRED_TOKENS) expect(look.tokens[key], `${theme.id} ${look.variant ?? ''} ${look.mode} ${key}`).toMatch(/^#[0-9a-f]{6}$/i);
        expect(look.dice.color).toMatch(/^#[0-9a-f]{6}$/i);
      }
    }
  });

  it('el texto se lee (WCAG AA) sobre el papel en todos los temas, en claro y oscuro', () => {
    for (const theme of THEMES) {
      for (const { tokens: t, mode, variant } of allLooks(theme)) {
        const where = `${theme.id} ${variant ?? ''} ${mode}`;
        for (const key of ['ink', 'inkSoft', 'heading', 'accent']) {
          expect(contrast(t[key], t.paper), `${where} ${key}`).toBeGreaterThanOrEqual(4.5);
        }
        expect(contrast(t.bubbleInk, t.paper), `${where} bubbleInk`).toBeGreaterThanOrEqual(4.5);
        expect(contrast(t.glaucousInk, t.paper), `${where} glaucousInk`).toBeGreaterThanOrEqual(4.5);
        expect(contrast(t.inkFaint, t.paper), `${where} inkFaint`).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('las estaciones siguen la fecha real si se elige "auto"', () => {
    const seasons = themeById('seasons');
    expect(seasonFor(new Date('2026-04-10'))).toBe('spring');
    expect(seasonFor(new Date('2026-12-23'))).toBe('winter');
    expect(resolveVariant(seasons, 'auto', new Date('2026-10-01'))).toBe('autumn');
    expect(resolveVariant(seasons, 'summer')).toBe('summer');
    expect(themeLook(seasons, 'auto', 'light', new Date('2026-07-15')).variant).toBe('summer');
  });

  it('el CSS generado va con el atributo del tema y no toca el clásico', () => {
    expect(themeCss(themeById('classic'))).toBe('');
    const css = themeCss(themeById('forge'));
    expect(css).toContain(":root[data-skin='forge']");
    expect(css).toContain('--paper:');
    expect(css).toMatch(/data-theme='dark'|prefers-color-scheme: dark/);
  });
});

describe('tema guardado con la ficha', () => {
  it('en el navegador: por ficha, y vacío lo borra', () => {
    expect(storage.appearance('a')).toEqual({});
    storage.saveAppearance('a', { skin: 'forge' });
    storage.saveAppearance('b', { skin: 'seasons', variant: 'winter' });
    expect(storage.appearance('a')).toEqual({ skin: 'forge' });
    expect(storage.appearance('b')).toEqual({ skin: 'seasons', variant: 'winter' });
    storage.saveAppearance('a', null);
    expect(storage.appearance('a')).toEqual({});
  });

  it('"Character themes" viene apagado por defecto', () => {
    expect(storage.settings().skins).toBe(false);
  });

  it('en Supabase: se lee con la ficha y se guarda con update_appearance', async () => {
    const row = { id: 'r1', profile: 'p', foundry_id: 'f', name: 'N', data: {}, exported_at: null, portrait: null, toggles: [], appearance: { skin: 'arcane' } };
    rpc.mockResolvedValueOnce({ data: [row], error: null });
    const { entries } = await cloud.listCharacters({ id: 'p', code: 'c' });
    expect(entries[0].appearance).toEqual({ skin: 'arcane' });

    rpc.mockResolvedValueOnce({ data: { ...row, appearance: { skin: 'grave' } }, error: null });
    const saved = await cloud.updateAppearance({ id: 'p', code: 'c' }, 'r1', { skin: 'grave' });
    expect(rpc).toHaveBeenLastCalledWith('update_appearance', { p_profile: 'p', p_code: 'c', p_id: 'r1', p_appearance: { skin: 'grave' } });
    expect(saved.appearance).toEqual({ skin: 'grave' });
  });
});

describe('efectos animados', () => {
  const arcane = themeById('arcane');
  const on = { skins: true, themeEffects: true, ambient: true, cursorTrail: true };
  const desk = { reducedMotion: false, touch: false };

  it('salen con todo activado', () => {
    expect(effectsFor(arcane, on, desk)).toEqual({ ambient: 'stars', cursor: 'stardust' });
  });

  it('nada si los temas están apagados, con el interruptor general o con "reducir movimiento"', () => {
    const none = { ambient: null, cursor: null };
    expect(effectsFor(arcane, { ...on, skins: false }, desk)).toEqual(none);
    expect(effectsFor(arcane, { ...on, themeEffects: false }, desk)).toEqual(none);
    expect(effectsFor(arcane, on, { ...desk, reducedMotion: true })).toEqual(none);
  });

  it('cada efecto por separado, y el cursor nunca en táctil', () => {
    expect(effectsFor(arcane, { ...on, ambient: false }, desk)).toEqual({ ambient: null, cursor: 'stardust' });
    expect(effectsFor(arcane, { ...on, cursorTrail: false }, desk)).toEqual({ ambient: 'stars', cursor: null });
    expect(effectsFor(arcane, on, { ...desk, touch: true })).toEqual({ ambient: 'stars', cursor: null });
  });

  it('el componente no pinta nada con los temas apagados', () => {
    const { container } = render(<ThemeEffects theme={arcane} settings={{ ...on, skins: false }} />);
    expect(container.querySelector('.skin-ambient, .skin-cursor')).toBeNull();
  });
});

describe('selector de temas', () => {
  it('previsualiza al pasar, guarda al pulsar y limpia la vista previa al cerrar', () => {
    const onChange = vi.fn();
    const onPreview = vi.fn();
    const onClose = vi.fn();
    const { unmount } = render(<ThemePicker appearance={{}} themeSetting="light" onChange={onChange} onPreview={onPreview} onClose={onClose} />);

    const forge = byButton(/forge/i);
    act(() => forge.focus()); // al enfocar (o pasar el ratón) se previsualiza
    expect(onPreview).toHaveBeenLastCalledWith(expect.objectContaining({ skin: 'forge' }));
    act(() => forge.click());
    expect(onChange).toHaveBeenLastCalledWith({ skin: 'forge' });

    act(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));
    expect(onClose).toHaveBeenCalled();
    unmount();
    expect(onPreview).toHaveBeenLastCalledWith(null);
  });

  it('las estaciones ofrecen seguir la estación real o fijar una', () => {
    const onChange = vi.fn();
    render(<ThemePicker appearance={{ skin: 'seasons', variant: 'auto' }} themeSetting="dark" onChange={onChange} onPreview={() => {}} onClose={() => {}} />);
    expect(byLabel(/follow real season/i).checked).toBe(true);
    act(() => byLabel(/^winter$/i).click());
    expect(onChange).toHaveBeenLastCalledWith({ skin: 'seasons', variant: 'winter' });
  });
});

describe('color de los dados', () => {
  it('el del tema, uno propio o los de siempre', async () => {
    const { diceColorFor } = await import('../lib/app/themes.js');
    expect(diceColorFor(false, { skin: 'forge' })).toBeNull();
    expect(diceColorFor(true, {})).toBeNull();
    expect(diceColorFor(true, { skin: 'forge' })).toBe(themeById('forge').dice.color);
    expect(diceColorFor(true, { skin: 'seasons', variant: 'winter' })).toBe(themeById('seasons').variants.winter.dice.color);
    expect(diceColorFor(true, { skin: 'classic', dice: '#8c2232' })).toBe('#8c2232');
    expect(diceColorFor(true, { skin: 'forge', dice: 'theme' })).toBe(themeById('forge').dice.color);
  });

  it('el 20 y el 1 (números blancos) se leen con cualquier color, también uno propio muy claro', async () => {
    const { readableDice, DICE_SWATCHES } = await import('../lib/app/themes.js');
    for (const c of [...DICE_SWATCHES, '#ffffff', '#fff3b8', '#a8e6cf']) {
      expect(contrast(readableDice(c), '#ffffff'), c).toBeGreaterThanOrEqual(3);
    }
    expect(readableDice('rojo')).toBeNull();
  });

  it('el selector guarda el color elegido y "Theme" lo quita', () => {
    const onChange = vi.fn();
    render(<ThemePicker appearance={{ skin: 'forge' }} themeSetting="light" onChange={onChange} onPreview={() => {}} onClose={() => {}} />);
    const swatch = document.querySelector('.tp__dice input[type=radio]:not(:checked)');
    act(() => swatch.click());
    expect(onChange.mock.lastCall[0]).toMatchObject({ skin: 'forge', dice: expect.stringMatching(/^#/) });
    cleanup();
    render(<ThemePicker appearance={{ skin: 'forge', dice: '#8c2232' }} themeSetting="light" onChange={onChange} onPreview={() => {}} onClose={() => {}} />);
    act(() => byLabel(/^theme$/i).click());
    expect(onChange).toHaveBeenLastCalledWith({ skin: 'forge' });
  });
});

describe('vista previa con el padre volviendo a pintar', () => {
  it('no se borra sola cuando el padre pasa funciones nuevas en cada render', async () => {
    const { useState } = await import('react');
    const seen = [];
    function Host() {
      const [preview, setPreview] = useState(null);
      seen.push(preview?.skin ?? null);
      // onClose y onPreview nuevos en cada render, como en App
      return <ThemePicker appearance={{ skin: 'forge' }} themeSetting="light" onChange={() => {}} onPreview={(p) => setPreview(p)} onClose={() => {}} />;
    }
    render(<Host />);
    act(() => byButton(/grave/i).focus());
    expect(seen.at(-1)).toBe('grave');
  });
});
