import { describe, it, expect, vi } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';

vi.mock('../lib/app/cloud.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    enter: vi.fn(async (id, code) => {
      if (id === 'braum' && code === 'moss lantern') return true;
      throw new actual.AccessError();
    }),
  };
});

const { default: Landing } = await import('../components/Landing.jsx');

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;

async function type(input, text) {
  await act(async () => {
    setValue.call(input, text);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

async function enterWith(el, name, code) {
  if (name != null) await type(el.querySelector('.landing__name'), name);
  await type(el.querySelector('.landing__code'), code);
  await act(async () => el.querySelector('form').requestSubmit());
}

function mount(props) {
  const el = document.createElement('div');
  document.body.appendChild(el);
  const root = createRoot(el);
  act(() => root.render(<Landing {...props} />));
  return { el, root };
}

describe('Landing', () => {
  it('pide nombre y código sin enseñar los perfiles, y entra si los dos son válidos', async () => {
    const onEnter = vi.fn();
    const { el, root } = mount({ onEnter });
    expect(el.textContent).not.toMatch(/Hilda|Vanya|Rynnara|Myrrith/);
    expect(el.querySelector('.landing__code').type).toBe('password');
    await enterWith(el, '  Braúm ', ' moss lantern ');
    expect(onEnter).toHaveBeenCalledWith('braum', 'moss lantern');
    act(() => root.unmount());
  });

  it('rechaza un nombre o un código que no encajan', async () => {
    const onEnter = vi.fn();
    const { el, root } = mount({ onEnter });
    await enterWith(el, 'Braum', 'wrong code');
    expect(onEnter).not.toHaveBeenCalled();
    expect(el.querySelector('.auth-form__message').textContent).toMatch(/don't match/);
    act(() => root.unmount());
  });

  it('si el código ha cambiado, recuerda el nombre y muestra el aviso', async () => {
    const onEnter = vi.fn();
    const { el, root } = mount({ onEnter, initialName: 'braum', notice: 'The party code changed. Ask your DM for the new one.' });
    expect(el.querySelector('.landing__name').value).toBe('Braum');
    expect(el.querySelector('.auth-form__message').textContent).toMatch(/party code changed/);
    await enterWith(el, null, 'moss lantern');
    expect(onEnter).toHaveBeenCalledWith('braum', 'moss lantern');
    act(() => root.unmount());
  });
});
