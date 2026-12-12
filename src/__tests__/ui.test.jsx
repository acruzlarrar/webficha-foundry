import { describe, it, expect } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import braum from '../../fixtures/braum.json';
import { derive } from '../lib/foundry/derive.js';
import Sheet from '../components/Sheet.jsx';
import { DiceProvider } from '../components/dice/DiceProvider.jsx';
import TopBar from '../components/TopBar.jsx';
import { useBackgroundArt } from '../lib/app/appearance.js';
import { useState } from 'react';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

function render(ui) {
  const el = document.createElement('div');
  document.body.appendChild(el);
  const root = createRoot(el);
  act(() => root.render(ui));
  return { el, root };
}

describe('Sheet', () => {
  it('renderiza a Braum y recorre todas las pestañas', () => {
    const sheet = derive(braum);
    const { el, root } = render(<Sheet sheet={sheet} portrait={null} onPortrait={() => {}} onToggle={() => {}} />);
    expect(el.textContent).toContain('Braum');
    expect(el.textContent).toContain('1d12+12');
    for (const tab of el.querySelectorAll('[role="tab"]')) {
      act(() => tab.click());
      expect(el.querySelector('.tab-panel, .empty')).not.toBeNull();
    }
    act(() => el.querySelectorAll('[role="tab"]')[1].click());
    act(() => el.querySelector('.row').click());
    expect(document.querySelector('.panel')).not.toBeNull();
    act(() => root.unmount());
  });

  it('al pulsar una salvación se tira el dado y aparece el resultado', async () => {
    const sheet = derive(braum);
    const { el, root } = render(
      <DiceProvider enabled3D={false} onToggle3D={() => {}}>
        <Sheet sheet={sheet} portrait={null} onPortrait={() => {}} onToggle={() => {}} />
      </DiceProvider>,
    );
    const strSave = [...el.querySelectorAll('button.check')].find((b) => b.textContent.includes('Strength'));
    await act(async () => strSave.click());
    const card = el.querySelector('.roll-card');
    expect(card.textContent).toContain('Strength save');
    const total = Number(card.querySelector('.roll-card__total').textContent);
    expect(total).toBeGreaterThanOrEqual(8);
    expect(total).toBeLessThanOrEqual(27);

    const toHit = el.querySelector('.attack__to-hit');
    await act(async () => toHit.click());
    expect(el.querySelector('.roll-card').textContent).toContain('Damage');
    act(() => root.unmount());
  });

  it('crea sticky notes sobre la ficha y las guarda', async () => {
    const saved = [];
    const store = { key: 'mem', where: 'browser', load: async () => ({ todos: [{ id: 'x', text: 'Old task', done: false }] }), save: async (d) => saved.push(d) };
    const sheet = derive(braum);
    const { el, root } = render(<Sheet sheet={sheet} portrait={null} onPortrait={() => {}} onToggle={() => {}} notesStore={store} />);
    await act(async () => {});
    expect(el.querySelector('[role="tab"][aria-selected]')).not.toBeNull();
    expect([...el.querySelectorAll('[role="tab"]')].some((t) => t.textContent === 'Notes')).toBe(false);
    expect(el.querySelector('.sticky-layer .sticky__item-text').textContent).toBe('Old task');

    await act(async () => el.querySelector('.notes-pad__fab').click());
    const addList = [...el.querySelectorAll('.notes-pad__item')].find((b) => b.textContent.includes('to-do'));
    await act(async () => addList.click());
    const lists = el.querySelectorAll('.sticky-layer .sticky--list');
    expect(lists).toHaveLength(2);
    const input = lists[1].querySelector('.sticky__add input');
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    await act(async () => {
      setValue.call(input, 'Buy potions');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => lists[1].querySelector('.sticky__add').requestSubmit());
    expect(lists[1].querySelector('.sticky__item-text').textContent).toBe('Buy potions');

    // Redimensionar con el teclado desde la esquina; doble clic vuelve al tamaño normal.
    const corner = lists[1].querySelector('.sticky__resize');
    await act(async () => corner.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })));
    expect(lists[1].classList.contains('sticky--sized')).toBe(true);
    expect(lists[1].style.width).toBe('140px');
    await act(async () => corner.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })));
    expect(lists[1].classList.contains('sticky--sized')).toBe(false);

    const foldButton = lists[1].querySelector('[aria-label="Fold note"]');
    await act(async () => foldButton.click());
    expect(el.querySelectorAll('.sticky--folded')).toHaveLength(1);

    await act(async () => new Promise((r) => setTimeout(r, 700)));
    const last = saved.at(-1);
    expect(last.stickies).toHaveLength(2);
    expect(last.stickies[1]).toMatchObject({ anchor: 'page', folded: true });
    expect(last.stickies[1].items[0].text).toBe('Buy potions');
    act(() => root.unmount());
  });
});

describe('Background art', () => {
  // Igual que en App: el ajuste bgArt controla la clase bg-art-off de :root.
  function Harness() {
    const [settings, setSettings] = useState({ theme: 'dark', houseCrit: true, bgArt: true });
    useBackgroundArt(settings.bgArt);
    return <TopBar entries={[]} currentId={null} onSelect={() => {}} onUpload={() => {}} onDelete={() => {}} settings={settings} onSettings={setSettings} />;
  }

  it('el interruptor de ajustes quita y vuelve a poner el fondo', async () => {
    const { el, root } = render(<Harness />);
    const rootClass = document.documentElement.classList;
    expect(rootClass.contains('bg-art-off')).toBe(false);
    await act(async () => el.querySelector('[aria-label="Settings"]').click());
    const toggle = [...el.querySelectorAll('.menu__check')].find((l) => l.textContent.includes('Background art')).querySelector('input');
    expect(toggle.checked).toBe(true);
    await act(async () => toggle.click());
    expect(rootClass.contains('bg-art-off')).toBe(true);
    await act(async () => toggle.click());
    expect(rootClass.contains('bg-art-off')).toBe(false);
    act(() => root.unmount());
  });
});
