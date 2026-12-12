import { useEffect } from 'react';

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
