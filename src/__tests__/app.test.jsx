// Monta la aplicación entera (modo solo navegador) para cazar errores de arranque que los tests por componente no ven.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import wizard from '../../fixtures/wizard-sample.json';

vi.mock('../lib/app/supabase.js', () => ({ supabase: null }));

const memory = new Map();
vi.stubGlobal('localStorage', {
  getItem: (k) => (memory.has(k) ? memory.get(k) : null),
  setItem: (k, v) => memory.set(k, String(v)),
  removeItem: (k) => memory.delete(k),
  clear: () => memory.clear(),
});

const { default: App } = await import('../App.jsx');

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

async function until(check, tries = 60) {
  for (let i = 0; i < tries; i++) {
    const found = check();
    if (found) return found;
    await act(async () => new Promise((r) => setTimeout(r, 15)));
  }
  throw new Error('timed out');
}

beforeEach(() => {
  memory.clear();
  // Sin fichas precargadas: la de prueba va en la biblioteca del navegador.
  vi.stubGlobal('fetch', vi.fn(async () => new Response('[]', { headers: { 'content-type': 'application/json' } })));
  localStorage.setItem('fichas:library', JSON.stringify({ wiz: { foundryId: 'wiz', name: wizard.name, json: wizard, exportedAt: Date.now() } }));
  localStorage.setItem('fichas:last', JSON.stringify('wiz'));
});

afterEach(() => {
  document.body.innerHTML = '';
});

function mount() {
  const el = document.createElement('div');
  document.body.appendChild(el);
  const root = createRoot(el);
  act(() => root.render(<App />));
  return { el, root };
}

const tabs = (el) => [...el.querySelectorAll('[role="tab"]')].map((t) => t.textContent);

describe('App', () => {
  it('arranca y enseña la ficha guardada en el navegador', async () => {
    const { el, root } = mount();
    await until(() => el.querySelector('.sheet-name'));
    expect(el.querySelector('.sheet-name').textContent).toBe('Mirela Vantis');
    expect(tabs(el)).not.toContain('Workshop');
    expect(el.querySelector('.deck-fab')).toBeNull();
    act(() => root.unmount());
  });

  it('con el taller y la baraja activados en ajustes aparecen su pestaña y su botón', async () => {
    localStorage.setItem('fichas:settings', JSON.stringify({ enchanting: true, tarot: true, dice3d: false }));
    const { el, root } = mount();
    await until(() => el.querySelector('.sheet-name'));
    expect(tabs(el)).toContain('Workshop');
    expect(el.querySelector('.deck-fab')).not.toBeNull();
    act(() => root.unmount());
  });
});
