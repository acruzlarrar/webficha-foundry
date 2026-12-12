import { describe, it, expect } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { ItemImage } from '../components/Icons.jsx';
import SheetHeader from '../components/SheetHeader.jsx';
import { derive } from '../lib/foundry/derive.js';
import braum from '../../fixtures/braum.json';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

function render(ui) {
  const el = document.createElement('div');
  document.body.appendChild(el);
  const root = createRoot(el);
  act(() => root.render(ui));
  return { el, root };
}

describe('imágenes externas', () => {
  it('si la imagen de un objeto no carga, enseña el icono de su tipo', async () => {
    const item = { img: 'https://cdn.5e.tools/img/items/warhammer.webp', icon: 'weapon' };
    const { el, root } = render(<ItemImage item={item} />);
    const img = el.querySelector('img.item-img');
    expect(img).not.toBeNull();
    await act(async () => img.dispatchEvent(new Event('error')));
    expect(el.querySelector('img')).toBeNull();
    expect(el.querySelector('.item-img--weapon svg')).not.toBeNull();
    act(() => root.unmount());
  });

  it('si el retrato no carga, enseña la inicial', async () => {
    const sheet = { ...derive(braum), img: 'https://example.invalid/braum.png' };
    const { el, root } = render(<SheetHeader sheet={sheet} portrait={null} onPortrait={() => {}} onOpen={() => {}} />);
    await act(async () => el.querySelector('.portrait__frame img').dispatchEvent(new Event('error')));
    expect(el.querySelector('.portrait__frame img')).toBeNull();
    expect(el.querySelector('.portrait__initial').textContent).toBe('B');
    act(() => root.unmount());
  });
});
