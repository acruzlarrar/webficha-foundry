import { describe, it, expect, vi } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import TopBar from '../components/TopBar.jsx';
import { WorkshopSound } from '../lib/enchant/workshop3d/sound.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

function render(ui) {
  const el = document.createElement('div');
  document.body.appendChild(el);
  const root = createRoot(el);
  act(() => root.render(ui));
  return { el, unmount: () => act(() => root.unmount()) };
}
const check = (el, re) => [...el.querySelectorAll('label')].find((l) => re.test(l.textContent))?.querySelector('input');

describe('ajustes del taller 3D', () => {
  const base = { entries: [], onSelect() {}, onUpload() {}, onDelete() {} };

  it('"3D workshop" viene activado; "Workshop sounds" y "Quick enchant", apagados', async () => {
    const onSettings = vi.fn();
    const { el, unmount } = render(<TopBar {...base} settings={{ theme: 'auto' }} onSettings={onSettings} showWorkshopToggles />);
    await act(async () => el.querySelector('[aria-label="Settings"]').click());
    expect(check(el, /3D workshop/).checked).toBe(true);
    expect(check(el, /Workshop sounds/).checked).toBe(false);
    expect(check(el, /Quick enchant/).checked).toBe(false);
    await act(async () => check(el, /Workshop sounds/).click());
    expect(onSettings).toHaveBeenLastCalledWith(expect.objectContaining({ workshopSounds: true }));
    unmount();
  });

  it('con el 3D apagado no se ofrecen sus opciones, y sin taller no sale nada', async () => {
    const off = render(<TopBar {...base} settings={{ theme: 'auto', workshop3d: false }} onSettings={() => {}} showWorkshopToggles />);
    await act(async () => off.el.querySelector('[aria-label="Settings"]').click());
    expect(check(off.el, /3D workshop/).checked).toBe(false);
    expect(check(off.el, /Workshop sounds/)).toBeUndefined();
    off.unmount();

    const none = render(<TopBar {...base} settings={{ theme: 'auto' }} onSettings={() => {}} />);
    await act(async () => none.el.querySelector('[aria-label="Settings"]').click());
    expect(check(none.el, /3D workshop/)).toBeUndefined();
    none.unmount();
  });
});

describe('sonidos del taller', () => {
  it('apagados no hacen nada, y sin Web Audio (o sin permiso) no rompen nada', () => {
    const off = new WorkshopSound(false);
    expect(() => {
      off.play('coins');
      off.scratch(true);
      off.scratch(false);
      off.chord();
    }).not.toThrow();
    expect(off.ctx).toBeNull();

    const on = new WorkshopSound(true); // jsdom no tiene AudioContext
    expect(() => {
      on.play('gem');
      on.scratch(true);
      on.chord();
      on.dispose();
    }).not.toThrow();
  });
});
