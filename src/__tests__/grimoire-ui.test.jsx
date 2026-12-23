import { describe, it, expect, vi, afterEach } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import wizard from '../../fixtures/wizard-sample.json';
import braum from '../../fixtures/braum.json';
import { derive } from '../lib/foundry/derive.js';

const memory = new Map();
vi.stubGlobal('localStorage', {
  getItem: (k) => (memory.has(k) ? memory.get(k) : null),
  setItem: (k, v) => memory.set(k, String(v)),
  removeItem: (k) => memory.delete(k),
  clear: () => memory.clear(),
});

const { default: Sheet } = await import('../components/Sheet.jsx');
const { default: SpellbookTab } = await import('../components/grimoire/SpellbookTab.jsx');

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const setTextarea = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;

function render(ui) {
  const el = document.createElement('div');
  document.body.appendChild(el);
  const root = createRoot(el);
  act(() => root.render(ui));
  return { el, root };
}

const button = (root, text) => [...root.querySelectorAll('button')].find((b) => b.textContent.trim() === text);
const mage = derive(wizard);

afterEach(() => {
  document.body.innerHTML = '';
  memory.clear();
});

describe('Spellbook', () => {
  it('la pestaña aparece en las fichas con conjuros, justo después de Spells', () => {
    const tabs = (el) => [...el.querySelectorAll('[role="tab"]')].map((t) => t.textContent);
    const withSpells = render(<Sheet sheet={mage} portrait={null} onPortrait={() => {}} onToggle={() => {}} />);
    const list = tabs(withSpells.el);
    expect(list.indexOf('Spellbook')).toBe(list.indexOf('Spells') + 1);
    act(() => withSpells.root.unmount());
    const noSpells = derive({ ...braum, items: braum.items.filter((i) => i.type !== 'spell') });
    const without = render(<Sheet sheet={noSpells} portrait={null} onPortrait={() => {}} onToggle={() => {}} />);
    expect(tabs(without.el)).not.toContain('Spellbook');
    act(() => without.root.unmount());
  });

  it('el libro se hojea, destaca preparados e Ilusión y abre el conjuro al tocarlo', async () => {
    const onOpen = vi.fn();
    const { el, root } = render(<SpellbookTab sheet={mage} onOpen={onOpen} />);
    expect(el.querySelector('.gb-chapter__title').textContent).toBe('Cantrips');
    expect(el.querySelector('.gb-nav__where').textContent).toMatch(/^1\s*\/\s*\d+$|^1–2\s*\/\s*\d+$/);

    // Pasar páginas con el teclado hasta los conjuros de nivel 2.
    const book = el.querySelector('.gb-book');
    const find = () => [...el.querySelectorAll('.gb-spell')].find((b) => b.textContent.includes('Invisibility'));
    for (let i = 0; i < 12 && !find(); i++) await act(async () => book.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })));
    const invisibility = find();
    expect(invisibility).toBeTruthy();
    expect(invisibility.classList.contains('is-illusion')).toBe(true);
    expect(invisibility.classList.contains('is-prepared')).toBe(true);
    expect(invisibility.querySelector('[title="Concentration"]')).not.toBeNull();
    expect(invisibility.textContent).toContain('1 hour');
    await act(async () => invisibility.click());
    expect(onOpen.mock.calls[0][0].name).toBe('Invisibility');
    act(() => root.unmount());
  });

  it('los filtros dejan solo lo que se busca', async () => {
    const { el, root } = render(<SpellbookTab sheet={mage} onOpen={() => {}} />);
    await act(async () => button(el, 'Ritual').click());
    expect(el.querySelector('.gb-filters__count').textContent).toMatch(/^2 of 13/);
    const names = [...el.querySelectorAll('.gb-index__name')].map((n) => n.textContent);
    expect(names).toEqual(['Detect Magic', 'Find Familiar']);
    act(() => root.unmount());
  });

  it('la mesa de copista solo para magos, con el total y los ya conocidos', async () => {
    const { el, root } = render(<SpellbookTab sheet={mage} onOpen={() => {}} />);
    await act(async () => button(el, 'Copying').click());
    const paste = el.querySelector('.gb-calc__paste textarea');
    await act(async () => {
      setTextarea.call(paste, 'Counterspell, 3\nFireball, 3');
      paste.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => button(el, 'Add to the list').click());
    expect(el.querySelector('.gb-copylist .is-known').textContent).toContain('Fireball');
    expect(el.querySelector('.gb-totals').textContent).toContain('6hours');
    expect(el.querySelector('.gb-totals').textContent).toContain('150 gp');
    expect(JSON.parse(memory.get(`fichas:grimoire:pending:${mage.id}`))).toHaveLength(2); // pendientes en este dispositivo
    act(() => root.unmount());

    const cleric = derive({ ...wizard, items: wizard.items.map((i) => (i.type === 'class' ? { ...i, name: 'Cleric', system: { ...i.system, identifier: 'cleric' } } : i)) });
    const other = render(<SpellbookTab sheet={cleric} onOpen={() => {}} />);
    expect(button(other.el, 'Copying')).toBeUndefined();
    expect(other.el.querySelector('.gb-head__title').textContent).toBe('Grimoire');
    act(() => other.root.unmount());
  });
});
