import { describe, it, expect, afterEach } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import wizard from '../../fixtures/wizard-sample.json';
import { derive } from '../lib/foundry/derive.js';
import Sheet from '../components/Sheet.jsx';
import WorkshopTab from '../components/workshop/WorkshopTab.jsx';
import { localWorkshop } from '../lib/enchant/store.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const setInput = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;

function render(ui) {
  const el = document.createElement('div');
  document.body.appendChild(el);
  const root = createRoot(el);
  act(() => root.render(ui));
  return { el, root };
}

function memoryStore() {
  let data = { projects: [], formulas: [] };
  return localWorkshop({ workshop: () => data, saveWorkshop: (next) => ((data = next), true) });
}

async function until(check, tries = 50) {
  for (let i = 0; i < tries; i++) {
    const found = check();
    if (found) return found;
    await act(async () => new Promise((r) => setTimeout(r, 15)));
  }
  throw new Error('timed out');
}

const button = (root, text) => [...root.querySelectorAll('button')].find((b) => b.textContent.trim() === text);
const sheet = derive(wizard);

afterEach(() => {
  document.body.innerHTML = '';
});

describe('Workshop', () => {
  it('la pestaña solo aparece con el taller activado', () => {
    const tabs = (el) => [...el.querySelectorAll('[role="tab"]')].map((t) => t.textContent);
    const without = render(<Sheet sheet={sheet} portrait={null} onPortrait={() => {}} onToggle={() => {}} />);
    expect(tabs(without.el)).not.toContain('Workshop');
    act(() => without.root.unmount());
    const workshop = { store: memoryStore(), characterId: null, actorJson: wizard };
    const withIt = render(<Sheet sheet={sheet} portrait={null} onPortrait={() => {}} onToggle={() => {}} workshop={workshop} />);
    expect(tabs(withIt.el)).toContain('Workshop');
    act(() => withIt.root.unmount());
  });

  it('crea un proyecto con un objeto del inventario, reparte un salto de tiempo y lo termina', async () => {
    const store = memoryStore();
    const { el, root } = render(<WorkshopTab sheet={sheet} workshop={{ store, characterId: null, actorJson: wizard }} />);
    await until(() => el.querySelector('.wk-blank'));
    expect(el.querySelector('.wk-head__meta').textContent).toContain("Enchanter's Supplies");
    expect(el.querySelector('.wk-ledger').textContent).toContain('361.54 gp'); // 2 pp (20 gp) + 340 gp + 15 sp + 4 cp

    // Nuevo proyecto: el anillo de plata, poco común.
    await act(async () => button(el, '+ New project').click());
    const dialog = document.querySelector('.wk-dialog');
    expect(dialog.textContent).not.toMatch(/Potion\b(?! of)/); // la categoría poción no se ofrece
    const ring = [...dialog.querySelectorAll('.wk-items button')].find((b) => b.textContent.includes('Silver Ring'));
    await act(async () => ring.click());
    expect(button(dialog, 'Ring').getAttribute('aria-pressed')).toBe('true');
    expect(dialog.querySelector('.wk-input--name').value).toBe('Enchanted Silver Ring');
    expect(dialog.querySelector('.wk-summary__big').textContent).toContain('10');
    expect(dialog.querySelector('.wk-summary__gold').textContent).toBe('200 gp');

    // Con un ayudante, la mitad de días.
    await act(async () => dialog.querySelector('[aria-label="One more helper"]').click());
    expect(dialog.querySelector('.wk-summary__big').textContent).toContain('5');

    // Conjuro que no está en la ficha: aviso, pero se puede guardar.
    const spell = dialog.querySelector('[aria-label="Spell it casts"]');
    await act(async () => {
      setInput.call(spell, 'Teleport');
      spell.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(dialog.querySelector('.wk-summary__warn').textContent).toMatch(/Teleport/);
    await act(async () => button(dialog, 'Start project').click());
    await until(() => el.querySelector('.wk-card'));
    expect(el.querySelector('.wk-card h4').textContent).toBe('Enchanted Silver Ring');
    expect(el.querySelector('.wk-card__stats').textContent).toContain('0 / 5');

    // Salto de tiempo de 3 días.
    await act(async () => button(el, 'Time skip').click());
    const skip = document.querySelector('.wk-dialog--skip');
    const days = skip.querySelector('.wk-skip__days input');
    await act(async () => {
      setInput.call(days, '3');
      days.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => button(skip, 'Work 3 days').click());
    await until(() => !document.querySelector('.wk-dialog--skip'));
    expect(el.querySelector('.wk-card__stats').textContent).toContain('3 / 5');

    // Terminarlo: pasa a "Finished" y celebra.
    await act(async () => button(el, 'Finish').click());
    await until(() => el.querySelector('.wk-card--done'));
    expect(el.querySelector('.wk-card--done').classList.contains('is-celebrating')).toBe(true);
    expect(el.querySelector('.wk-section--done .section-title').textContent).toContain('Finished');
    expect((await store.listProjects())[0]).toMatchObject({ status: 'done', daysDone: 5 });
    act(() => root.unmount());
  });

  it('los tatuajes no piden objeto y el libro de fórmulas guarda entradas', async () => {
    const store = memoryStore();
    const { el, root } = render(<WorkshopTab sheet={sheet} workshop={{ store, characterId: null, actorJson: wizard }} />);
    await until(() => el.querySelector('.wk-blank'));
    await act(async () => button(el, 'Formula book').click());
    await act(async () => button(el, '+ New enchantment').click());
    const form = document.querySelector('.wk-dialog--formula');
    const name = form.querySelector('[aria-label="Name"]');
    await act(async () => {
      setInput.call(name, 'Whispering Ink');
      name.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => button(form, 'Save to the book').click());
    await until(() => el.querySelector('.wk-formula'));
    expect(el.querySelector('.wk-formula__head strong').textContent).toBe('Whispering Ink');

    await act(async () => button(el, 'Projects').click());
    await act(async () => button(el, '+ New project').click());
    const dialog = document.querySelector('.wk-dialog');
    await act(async () => dialog.querySelector('.wk-tattoo-pick').click());
    expect(dialog.querySelector('.wk-summary__errors')?.textContent ?? '').not.toMatch(/Choose the item/);
    act(() => root.unmount());
  });
});
