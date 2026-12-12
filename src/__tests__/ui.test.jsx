import { describe, it, expect } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import braum from '../../fixtures/braum.json';
import { derive } from '../lib/foundry/derive.js';
import Sheet from '../components/Sheet.jsx';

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
});
