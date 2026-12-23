import { useEffect, useMemo, useRef, useState } from 'react';
import { currentEnv, effectsFor } from '../../lib/app/effects.js';

// Cuántas partículas CSS usa cada fondo (pocas: son elementos del DOM animados con CSS).
const AMBIENT_PARTICLES = { stars: 46, embers: 18, seasons: 16, hearth: 0, fog: 3 };

// Generador determinista: las partículas quedan siempre en el mismo sitio (nada salta al volver a pintar).
function seeded(n) {
  let s = n * 9301 + 49297;
  return () => ((s = (s * 9301 + 49297) % 233280) / 233280);
}

/** Fondo animado del tema: una capa fija detrás de la ficha con partículas CSS (se pausa con la pestaña oculta). */
function Ambient({ kind, variant }) {
  const particles = useMemo(() => {
    const rand = seeded(kind.length * 31 + (variant ?? '').length);
    return Array.from({ length: AMBIENT_PARTICLES[kind] ?? 0 }, (_, i) => ({
      '--x': `${(rand() * 100).toFixed(2)}%`,
      '--y': `${(rand() * 100).toFixed(2)}%`,
      '--s': (0.5 + rand()).toFixed(2),
      '--d': `${(-rand() * 30).toFixed(2)}s`,
      '--t': `${(16 + rand() * 22).toFixed(1)}s`,
      '--r': `${Math.round(rand() * 360)}deg`,
      key: i,
    }));
  }, [kind, variant]);
  return (
    <div className={`skin-ambient skin-ambient--${kind}`} data-variant={variant ?? undefined} aria-hidden="true">
      {particles.map(({ key, ...style }) => (
        <span key={key} className="skin-ambient__p" style={style} />
      ))}
    </div>
  );
}

/** Rastro del cursor: un único canvas encima de todo, sin eventos, con pocas partículas que se apagan en <1 s. */
function CursorTrail({ kind }) {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext?.('2d');
    if (!ctx) return undefined;
    const MAX = 36;
    const LIFE = 750;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const parts = [];
    let raf = 0;
    let last = 0;

    const resize = () => {
      canvas.width = innerWidth * dpr;
      canvas.height = innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const draw = (now) => {
      raf = 0;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        const age = (now - p.born) / LIFE;
        if (age >= 1) {
          parts.splice(i, 1);
          continue;
        }
        const a = 1 - age;
        p.x += p.vx;
        p.y += p.vy;
        ctx.globalAlpha = a * 0.9;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        // Estrellita de cuatro puntas
        const r = p.size * (0.6 + a * 0.4);
        ctx.moveTo(p.x, p.y - r);
        ctx.quadraticCurveTo(p.x, p.y, p.x + r, p.y);
        ctx.quadraticCurveTo(p.x, p.y, p.x, p.y + r);
        ctx.quadraticCurveTo(p.x, p.y, p.x - r, p.y);
        ctx.quadraticCurveTo(p.x, p.y, p.x, p.y - r);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (parts.length) raf = requestAnimationFrame(draw);
    };

    const colors = kind === 'stardust' ? ['#e6c77c', '#f6e7b8', '#c9a8f0'] : ['#ffffff'];
    const onMove = (e) => {
      const now = performance.now();
      if (now - last < 24) return;
      last = now;
      for (let i = 0; i < 2 && parts.length < MAX; i++) {
        parts.push({
          x: e.clientX + (Math.random() - 0.5) * 6,
          y: e.clientY + (Math.random() - 0.5) * 6,
          vx: (Math.random() - 0.5) * 0.4,
          vy: Math.random() * 0.5 + 0.15,
          size: 2 + Math.random() * 3,
          color: colors[(Math.random() * colors.length) | 0],
          born: now,
        });
      }
      if (!raf) raf = requestAnimationFrame(draw);
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('resize', resize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('resize', resize);
    };
  }, [kind]);
  return <canvas ref={ref} className="skin-cursor" aria-hidden="true" />;
}

/** Efectos animados del tema activo, solo si los ajustes y "reducir movimiento" lo permiten. */
export default function ThemeEffects({ theme, variant, settings }) {
  const [env, setEnv] = useState(currentEnv);
  useEffect(() => {
    const queries = ['(prefers-reduced-motion: reduce)', '(hover: none), (pointer: coarse)'].map((q) => globalThis.matchMedia?.(q)).filter(Boolean);
    const update = () => setEnv(currentEnv());
    queries.forEach((m) => m.addEventListener?.('change', update));
    return () => queries.forEach((m) => m.removeEventListener?.('change', update));
  }, []);
  const fx = effectsFor(theme, settings, env);
  return (
    <>
      {fx.ambient && <Ambient kind={fx.ambient} variant={variant} />}
      {fx.cursor && <CursorTrail kind={fx.cursor} />}
    </>
  );
}
