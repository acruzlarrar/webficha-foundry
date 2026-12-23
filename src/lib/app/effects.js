// Qué efectos animados de un tema se pueden mostrar. Todo se apaga con "reducir movimiento" o con los ajustes,
// y el rastro del cursor nunca en pantallas táctiles.

export function currentEnv() {
  const mq = (q) => !!globalThis.matchMedia?.(q).matches;
  return { reducedMotion: mq('(prefers-reduced-motion: reduce)'), touch: mq('(hover: none), (pointer: coarse)') };
}

/**
 * { ambient, cursor }: el fondo animado y el rastro del cursor que tocan, o null.
 * `settings`: skins (Character themes), themeEffects (interruptor general), ambient, cursorTrail.
 */
export function effectsFor(theme, settings, env = currentEnv()) {
  const none = { ambient: null, cursor: null };
  if (!theme || !settings.skins || settings.themeEffects === false || env.reducedMotion) return none;
  return {
    ambient: settings.ambient !== false ? theme.effects?.ambient ?? null : null,
    cursor: settings.cursorTrail !== false && !env.touch ? theme.effects?.cursor ?? null : null,
  };
}
