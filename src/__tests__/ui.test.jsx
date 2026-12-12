import { describe, it, expect } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import braum from '../../fixtures/braum.json';
import { derive } from '../lib/foundry/derive.js';
import Sheet from '../components/Sheet.jsx';
import { DiceProvider } from '../components/dice/DiceProvider.jsx';
import Landing from '../components/Landing.jsx';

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

  it('el inicio pide email y permite seguir sin cuenta', () => {
    let guest = false;
    const { el, root } = render(<Landing account={{ status: 'signedOut' }} onRefresh={() => {}} onGuest={() => (guest = true)} />);
    expect(el.querySelector('input[type="email"]')).not.toBeNull();
    expect(el.querySelector('input[type="password"]')).not.toBeNull();
    expect(el.textContent).not.toContain('Invite code');
    const createTab = [...el.querySelectorAll('[role="tab"]')].find((b) => b.textContent === 'Create account');
    act(() => createTab.click());
    expect(el.textContent).toContain('Invite code');
    act(() => el.querySelector('.landing__guest').click());
    expect(guest).toBe(true);
    act(() => root.unmount());
  });

  it('el inicio pide el código de invitación tras entrar', () => {
    const { el, root } = render(<Landing account={{ status: 'needsInvite', user: { email: 'a@b.c' } }} onRefresh={() => {}} onGuest={() => {}} />);
    expect(el.textContent).toContain('Join the party');
    expect(el.textContent).toContain('a@b.c');
    act(() => root.unmount());
  });
});
