import { describe, it, expect, vi } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import LoadDialog from '../components/LoadDialog.jsx';
import TopBar from '../components/TopBar.jsx';
import { suggestName, cleanName, sortEntries, sameCharacter } from '../lib/app/library.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;

function render(ui) {
  const el = document.createElement('div');
  document.body.appendChild(el);
  const root = createRoot(el);
  act(() => root.render(ui));
  return { el, root };
}

async function type(input, text) {
  await act(async () => {
    setValue.call(input, text);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

const DEC_11 = Date.UTC(2026, 11, 11, 20);
const astor = (id, name, exportedAt, source = 'cloud') => ({ id, foundryId: 'astor', name, exportedAt, source });

describe('nombres y versiones de fichas', () => {
  it('propone el nombre del personaje y, si ya lo tienes, le añade la fecha', () => {
    expect(suggestName('Astor Lautari', DEC_11, [])).toBe('Astor Lautari');
    expect(suggestName('Astor Lautari', DEC_11, [astor('a', 'Astor Lautari', 1)])).toBe('Astor Lautari · 11 Dec');
  });

  it('limpia el nombre escrito', () => {
    expect(cleanName('  Astor,   del día anterior ', 'x')).toBe('Astor, del día anterior');
    expect(cleanName('   ', 'Astor Lautari')).toBe('Astor Lautari');
    expect(cleanName('a'.repeat(200), 'x')).toHaveLength(80);
  });

  it('ordena por nombre y, con el mismo nombre, la más reciente primero', () => {
    const list = sortEntries([astor('b', 'Astor', 1), { id: 'z', name: 'Braum' }, astor('c', 'Astor', 5)]);
    expect(list.map((e) => e.id)).toEqual(['c', 'b', 'z']);
  });

  it('solo ofrece sustituir fichas propias del mismo personaje', () => {
    const entries = [astor('a', 'Astor', 1), astor('p', 'Astor', 1, 'preset'), { id: 'b', foundryId: 'braum', name: 'Braum' }];
    expect(sameCharacter(entries, 'astor').map((e) => e.id)).toEqual(['a']);
  });
});

describe('LoadDialog', () => {
  const item = { name: 'Astor Lautari', foundryId: 'astor', exportedAt: DEC_11 };

  it('guarda una ficha nueva con el nombre que escribas', async () => {
    const onConfirm = vi.fn();
    const { el, root } = render(<LoadDialog item={item} matches={[]} remaining={0} onConfirm={onConfirm} onCancel={() => {}} />);
    const input = el.querySelector('.modal__name');
    expect(input.value).toBe('Astor Lautari');
    expect(el.querySelector('.modal__choices')).toBeNull();
    await type(input, 'Astor, del día anterior');
    await act(async () => el.querySelector('form').requestSubmit());
    expect(onConfirm).toHaveBeenCalledWith({ name: 'Astor, del día anterior', replaceId: null });
    act(() => root.unmount());
  });

  it('si ya tienes al personaje, deja elegir entre quedarte las dos o sustituir', async () => {
    const onConfirm = vi.fn();
    const matches = [astor('row-1', 'Astor (session 3)', DEC_11 - 86_400_000)];
    const { el, root } = render(<LoadDialog item={item} matches={matches} remaining={1} onConfirm={onConfirm} onCancel={() => {}} />);
    expect(el.querySelector('.modal__name').value).toBe('Astor Lautari · 11 Dec');
    expect(el.textContent).toContain('1 more file');
    const replace = el.querySelector('input[value="row-1"]');
    await act(async () => replace.click());
    expect(el.querySelector('.modal__name').value).toBe('Astor (session 3)');
    await act(async () => el.querySelector('form').requestSubmit());
    expect(onConfirm).toHaveBeenCalledWith({ name: 'Astor (session 3)', replaceId: 'row-1' });
    act(() => root.unmount());
  });

  it('si falla el guardado, el diálogo sigue abierto, muestra el error y deja reintentar', async () => {
    let fail = true;
    const onConfirm = vi.fn(async () => {
      if (fail) throw new Error('This profile still allows only one sheet per character.');
    });
    const onCancel = vi.fn();
    const { el, root } = render(<LoadDialog item={item} matches={[]} remaining={0} onConfirm={onConfirm} onCancel={onCancel} />);
    await act(async () => el.querySelector('form').requestSubmit());
    expect(el.querySelector('.modal')).not.toBeNull();
    expect(el.querySelector('.modal__error').textContent).toMatch(/only one sheet per character/);
    const save = el.querySelector('button[type="submit"]');
    expect(save.disabled).toBe(false);
    expect(save.textContent).toBe('Try again');
    fail = false;
    await act(async () => el.querySelector('form').requestSubmit());
    expect(onConfirm).toHaveBeenCalledTimes(2);
    expect(el.querySelector('.modal__error')).toBeNull();
    expect(onCancel).not.toHaveBeenCalled();
    act(() => root.unmount());
  });

  it('mientras guarda, Save y Cancel están deshabilitados', async () => {
    let finish;
    const onConfirm = vi.fn(() => new Promise((resolve) => (finish = resolve)));
    const { el, root } = render(<LoadDialog item={item} matches={[]} remaining={0} onConfirm={onConfirm} onCancel={() => {}} />);
    await act(async () => el.querySelector('form').requestSubmit());
    const [cancel, save] = el.querySelectorAll('.modal__actions button');
    expect(save.textContent).toBe('Saving…');
    expect(save.disabled && cancel.disabled).toBe(true);
    await act(async () => finish());
    act(() => root.unmount());
  });

  it('Escape cancela', async () => {
    const onCancel = vi.fn();
    const { root } = render(<LoadDialog item={item} matches={[]} remaining={0} onConfirm={() => {}} onCancel={onCancel} />);
    await act(async () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));
    expect(onCancel).toHaveBeenCalled();
    act(() => root.unmount());
  });
});

describe('TopBar', () => {
  const settings = { theme: 'auto', houseCrit: true };
  const props = { onSelect() {}, onUpload() {}, onDelete() {}, settings, onSettings() {} };

  it('renombra la ficha actual desde el lápiz', async () => {
    const onRename = vi.fn();
    const entries = [astor('row-1', 'Astor Lautari', DEC_11)];
    const { el, root } = render(<TopBar {...props} entries={entries} currentId="row-1" onRename={onRename} />);
    await act(async () => el.querySelector('[aria-label="Rename this sheet"]').click());
    const input = el.querySelector('.picker--rename input');
    await type(input, 'Astor, before the heist');
    await act(async () => el.querySelector('.picker--rename').requestSubmit());
    expect(onRename).toHaveBeenCalledWith(entries[0], 'Astor, before the heist');
    expect(el.querySelector('select')).not.toBeNull();
    act(() => root.unmount());
  });

  it('borra la ficha actual tras confirmar', async () => {
    const onDelete = vi.fn();
    const entries = [astor('row-1', 'Astor Lautari', DEC_11)];
    const { el, root } = render(<TopBar {...props} entries={entries} currentId="row-1" onDelete={onDelete} onRename={() => {}} />);
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    const button = el.querySelector('[aria-label="Delete this sheet"]');
    await act(async () => button.click());
    expect(onDelete).not.toHaveBeenCalled();
    await act(async () => button.click());
    expect(onDelete).toHaveBeenCalledWith(entries[0]);
    confirm.mockRestore();
    act(() => root.unmount());
  });

  it('las fichas precargadas sin tocar no se renombran ni se borran', () => {
    const entries = [astor('p', 'Astor', 1, 'preset')];
    const { el, root } = render(<TopBar {...props} entries={entries} currentId="p" onRename={() => {}} />);
    expect(el.querySelector('[aria-label="Rename this sheet"]')).toBeNull();
    expect(el.querySelector('[aria-label="Delete this sheet"]')).toBeNull();
    act(() => root.unmount());
  });
});
