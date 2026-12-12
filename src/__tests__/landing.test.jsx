import { describe, it, expect, vi } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';

vi.mock('../lib/app/cloud.js', () => ({
  profileExists: vi.fn(async (id) => id === 'braum'),
}));

const { default: Landing } = await import('../components/Landing.jsx');

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;

async function enterName(el, name) {
  const input = el.querySelector('.landing__name');
  await act(async () => {
    setValue.call(input, name);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await act(async () => el.querySelector('form').requestSubmit());
}

function mount(onEnter) {
  const el = document.createElement('div');
  document.body.appendChild(el);
  const root = createRoot(el);
  act(() => root.render(<Landing onEnter={onEnter} />));
  return { el, root };
}

describe('Landing', () => {
  it('pide el nombre sin enseñar las opciones y entra con un nombre válido', async () => {
    const onEnter = vi.fn();
    const { el, root } = mount(onEnter);
    expect(el.textContent).not.toMatch(/Hilda|Vanya|Rynnara|Myrrith/);
    await enterName(el, '  Braúm ');
    expect(onEnter).toHaveBeenCalledWith('braum');
    act(() => root.unmount());
  });

  it('rechaza un nombre que no está en el grupo', async () => {
    const onEnter = vi.fn();
    const { el, root } = mount(onEnter);
    await enterName(el, 'Gandalf');
    expect(onEnter).not.toHaveBeenCalled();
    expect(el.querySelector('.auth-form__message').textContent).toMatch(/No adventurer/);
    act(() => root.unmount());
  });
});
