import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import DeckLauncher from '../components/tarot/DeckLauncher.jsx';
import { localReadings } from '../lib/tarot/history.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const setTextarea = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;

function render(ui) {
  const el = document.createElement('div');
  document.body.appendChild(el);
  const root = createRoot(el);
  act(() => root.render(ui));
  return { el, root };
}

function memoryStore() {
  let list = [];
  return localReadings({ readings: () => list, saveReadings: (next) => ((list = next), true) });
}

async function until(check, tries = 50) {
  for (let i = 0; i < tries; i++) {
    const found = check();
    if (found) return found;
    await act(async () => new Promise((r) => setTimeout(r, 20)));
  }
  throw new Error('timed out');
}

const button = (el, text) => [...el.querySelectorAll('button')].find((b) => b.textContent.trim() === text);

let writeText;
beforeEach(() => {
  writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
});
afterEach(() => {
  document.body.innerHTML = '';
  document.body.className = '';
});

describe('The Deck', () => {
  it('sin el permiso de la baraja no aparece el botón', () => {
    const { el, root } = render(<DeckLauncher store={null} />);
    expect(el.querySelector('.deck-fab')).toBeNull();
    act(() => root.unmount());
  });

  it('con la baraja se saca una tirada de 3, se copia la nota y se guarda', async () => {
    const store = memoryStore();
    const { el, root } = render(<DeckLauncher store={store} />);
    await act(async () => el.querySelector('.deck-fab').click());
    const panel = await until(() => el.querySelector('.deck[role="dialog"]'));
    expect(document.activeElement).toBe(panel.querySelector('.deck__close'));

    const question = panel.querySelector('textarea');
    await act(async () => {
      setTextarea.call(question, '¿Encontraremos la cripta?');
      question.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(button(panel, 'Three cards').getAttribute('aria-pressed')).toBe('true');
    await act(async () => panel.querySelector('.deck__actions .deck-btn--primary').click());
    expect(panel.querySelectorAll('.deck-slot .tcard:not(.is-empty)')).toHaveLength(3);

    await act(async () => button(panel, 'Copy as Obsidian note').click());
    expect(writeText).toHaveBeenCalledTimes(1);
    const note = writeText.mock.calls[0][0];
    expect(note).toContain('**Pregunta:** ¿Encontraremos la cripta?');
    expect(note).toContain('| Posición | Carta |');
    expect(note).toMatch(/\| Pasado \| .+ \|/);
    expect(note).toContain('**¿Se cumplió?:**');

    await act(async () => button(panel, 'Save reading').click());
    expect(button(panel, 'Saved')).toBeTruthy();
    expect(await store.list()).toHaveLength(1);

    await act(async () => button(panel, 'History').click());
    await until(() => panel.querySelector('.deck-history__item'));
    expect(panel.querySelector('.deck-history__question').textContent).toBe('¿Encontraremos la cripta?');
    act(() => root.unmount());
  });

  it('en modo manual cada clic llena la siguiente posición y Escape cierra', async () => {
    const { el, root } = render(<DeckLauncher store={memoryStore()} />);
    await act(async () => el.querySelector('.deck-fab').click());
    const panel = await until(() => el.querySelector('.deck[role="dialog"]'));
    await act(async () => button(panel, 'One card').click());
    await act(async () => button(panel, 'Cards from the table').click());
    const search = panel.querySelector('.deck-picker__search');
    const setInput = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    await act(async () => {
      setInput.call(search, 'balance');
      search.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const options = panel.querySelectorAll('.deck-picker__grid button');
    expect(options).toHaveLength(1);
    await act(async () => options[0].click());
    expect(panel.querySelector('.deck-slot__meaning strong').textContent).toContain('Equilibrio');

    await act(async () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));
    expect(el.querySelector('.deck')).toBeNull();
    act(() => root.unmount());
  });

  it('con 3D activado pero sin WebGL usa la mesa CSS', async () => {
    const { el, root } = render(<DeckLauncher store={memoryStore()} cards3d />);
    await act(async () => el.querySelector('.deck-fab').click());
    const panel = await until(() => el.querySelector('.deck[role="dialog"]'));
    expect(panel.querySelector('.deck-spread')).not.toBeNull();
    expect(panel.querySelector('canvas')).toBeNull();
    act(() => root.unmount());
  });

  it('Copy prompt copia el prompt del oráculo; sin intérprete no hay botón Interpret', async () => {
    const { el, root } = render(<DeckLauncher store={memoryStore()} />);
    await act(async () => el.querySelector('.deck-fab').click());
    const panel = await until(() => el.querySelector('.deck[role="dialog"]'));
    expect(button(panel, 'Interpret')).toBeUndefined();
    const question = panel.querySelector('textarea');
    await act(async () => {
      setTextarea.call(question, '¿Quién nos traiciona?');
      question.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => panel.querySelector('.deck__actions .deck-btn--primary').click());
    await act(async () => button(panel, 'Copy prompt').click());
    expect(writeText.mock.calls[0][0]).toContain('Eres un oráculo experto en la Baraja de Muchas Cosas');
    expect(writeText.mock.calls[0][0]).toContain('¿Quién nos traiciona?');
    act(() => root.unmount());
  });

  it('Interpret va mostrando el texto y al terminar guarda la lectura', async () => {
    const store = memoryStore();
    const interpreter = {
      run: vi.fn(async (record, onText) => {
        onText('## Pasado: X\n');
        onText('Algo.\n\n## Síntesis\nVe al norte.');
        return { text: '## Pasado: X\nAlgo.\n\n## Síntesis\nVe al norte.', stop: 'end_turn' };
      }),
    };
    const { el, root } = render(<DeckLauncher store={store} interpreter={interpreter} />);
    await act(async () => el.querySelector('.deck-fab').click());
    const panel = await until(() => el.querySelector('.deck[role="dialog"]'));
    const question = panel.querySelector('textarea');
    await act(async () => {
      setTextarea.call(question, '¿Saldrá bien?');
      question.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => panel.querySelector('.deck__actions .deck-btn--primary').click());
    await act(async () => button(panel, 'Interpret').click());
    expect(interpreter.run).toHaveBeenCalledTimes(1);
    expect(interpreter.run.mock.calls[0][0]).toMatchObject({ question: '¿Saldrá bien?', spread: 'three' });
    expect(panel.querySelector('.deck-reading').textContent).toContain('Ve al norte.');
    const saved = await store.list();
    expect(saved).toHaveLength(1);
    expect(saved[0].interpretation).toContain('## Síntesis');
    expect(button(panel, 'Saved')).toBeTruthy();
    act(() => root.unmount());
  });

  it('si el portapapeles falla, enseña el texto para copiarlo a mano', async () => {
    writeText.mockRejectedValue(new Error('denied'));
    const { el, root } = render(<DeckLauncher store={memoryStore()} />);
    await act(async () => el.querySelector('.deck-fab').click());
    const panel = await until(() => el.querySelector('.deck[role="dialog"]'));
    const question = panel.querySelector('textarea');
    await act(async () => {
      setTextarea.call(question, 'x');
      question.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => panel.querySelector('.deck__actions .deck-btn--primary').click());
    await act(async () => button(panel, 'Copy as Obsidian note').click());
    expect(panel.querySelector('.deck-copy textarea').value).toContain('| Posición | Carta |');
    act(() => root.unmount());
  });
});
