import { useEffect } from 'react';
import { themeById, resolveVariant, themeCss } from './themes.js';

/** Tema claro/oscuro/automático: atributo data-theme en :root. */
export function useTheme(theme) {
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'auto') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', theme);
  }, [theme]);
}

/** Fondo de biblioteca del modo oscuro: desactivado = clase bg-art-off en :root (ver body::before en styles.css). */
export function useBackgroundArt(enabled) {
  useEffect(() => {
    document.documentElement.classList.toggle('bg-art-off', !enabled);
  }, [enabled]);
}

// El CSS de cada tema (adornos) se descarga solo cuando se elige.
const SKIN_CSS = import.meta.glob('../../themes/*.css');
const loaded = new Set();

function loadSkinCss(id) {
  const load = SKIN_CSS[`../../themes/${id}.css`];
  if (!load || loaded.has(id)) return;
  loaded.add(id);
  load().catch(() => loaded.delete(id));
}

/**
 * Tema de la ficha ("skin"): `data-skin` (y `data-skin-variant`) en :root, las variables de color del tema en un
 * <style> y su CSS de adornos. Con `enabled` apagado (ajuste "Character themes") se ve siempre el clásico.
 */
export function useSkin({ enabled, skin, variant }) {
  useEffect(() => {
    const root = document.documentElement;
    const theme = themeById(enabled ? skin : 'classic');
    let style = document.getElementById('skin-tokens');
    if (theme.id === 'classic') {
      root.removeAttribute('data-skin');
      root.removeAttribute('data-skin-variant');
      style?.remove();
      return;
    }
    root.setAttribute('data-skin', theme.id);
    const v = resolveVariant(theme, variant);
    if (v) root.setAttribute('data-skin-variant', v);
    else root.removeAttribute('data-skin-variant');
    if (!style) {
      style = document.createElement('style');
      style.id = 'skin-tokens';
      document.head.appendChild(style);
    }
    style.textContent = themeCss(theme, variant);
    loadSkinCss(theme.id);
  }, [enabled, skin, variant]);
}

/** Pausa las animaciones de los temas cuando la pestaña no se ve (clase skin-paused en :root). */
export function usePauseWhenHidden() {
  useEffect(() => {
    const update = () => document.documentElement.classList.toggle('skin-paused', document.hidden);
    update();
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);
}
