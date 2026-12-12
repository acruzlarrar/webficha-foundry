import { useEffect, useLayoutEffect, useRef, useState } from 'react';

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Número que cuenta hasta su nuevo valor cuando cambia (estilo NumberTicker). */
export function NumberTicker({ value, format = (n) => String(n), duration = 520 }) {
  const [shown, setShown] = useState(value);
  const [flash, setFlash] = useState(null);
  const prev = useRef(value);

  useEffect(() => {
    const from = prev.current;
    prev.current = value;
    if (typeof value !== 'number' || typeof from !== 'number' || from === value || reducedMotion()) {
      setShown(value);
      return undefined;
    }
    setFlash(value > from ? 'up' : 'down');
    const start = performance.now();
    let raf;
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - (1 - t) ** 3;
      setShown(Math.round(from + (value - from) * eased));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    const clear = setTimeout(() => setFlash(null), 1200);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(clear);
    };
  }, [value, duration]);

  return <span className={flash ? `ticker ticker--${flash}` : 'ticker'}>{typeof shown === 'number' ? format(shown) : shown}</span>;
}

/** Texto que destella brevemente cuando cambia (para fórmulas de daño). */
export function ChangeFlash({ children, watch }) {
  const [on, setOn] = useState(false);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return undefined;
    }
    setOn(true);
    const t = setTimeout(() => setOn(false), 1200);
    return () => clearTimeout(t);
  }, [watch]);
  return <span className={on ? 'change-flash change-flash--on' : 'change-flash'}>{children}</span>;
}

/** Brillo que sigue al puntero sobre una tarjeta (estilo MagicCard / Spotlight). */
export function useSpotlight() {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !window.matchMedia?.('(hover: hover)').matches) return undefined;
    const move = (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--spot-x', `${e.clientX - r.left}px`);
      el.style.setProperty('--spot-y', `${e.clientY - r.top}px`);
    };
    el.addEventListener('pointermove', move);
    return () => el.removeEventListener('pointermove', move);
  }, []);
  return ref;
}

export function SpotlightCard({ as: Tag = 'section', className = '', children, ...rest }) {
  const ref = useSpotlight();
  return (
    <Tag ref={ref} className={`card spotlight ${className}`} {...rest}>
      {children}
    </Tag>
  );
}

/** Inclinación 3D suave al pasar el puntero (estilo TiltedCard). */
export function Tilt({ children, max = 8, className = '' }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion() || !window.matchMedia?.('(hover: hover)').matches) return undefined;
    const move = (e) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      el.style.transform = `perspective(600px) rotateX(${-y * max}deg) rotateY(${x * max}deg) scale(1.03)`;
      el.style.setProperty('--glare-x', `${(x + 0.5) * 100}%`);
      el.style.setProperty('--glare-y', `${(y + 0.5) * 100}%`);
    };
    const leave = () => {
      el.style.transform = '';
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    return () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerleave', leave);
    };
  }, [max]);
  return (
    <div ref={ref} className={`tilt ${className}`}>
      {children}
    </div>
  );
}

/** Indicador deslizante bajo la pestaña activa. */
export function useSlidingIndicator(activeKey) {
  const navRef = useRef(null);
  const [style, setStyle] = useState({ opacity: 0 });
  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav) return undefined;
    const update = () => {
      const active = nav.querySelector('[aria-selected="true"]');
      if (!active) return;
      setStyle({ width: active.offsetWidth, transform: `translateX(${active.offsetLeft}px)`, opacity: 1 });
      const left = active.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2;
      nav.scrollTo?.({ left, behavior: reducedMotion() ? 'auto' : 'smooth' });
    };
    update();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    ro?.observe(nav);
    return () => ro?.disconnect();
  }, [activeKey]);
  return [navRef, style];
}

/** Gesto de deslizar en horizontal (móvil) para cambiar de pestaña. */
export function useSwipe(onLeft, onRight) {
  const start = useRef(null);
  return {
    onTouchStart: (e) => {
      const t = e.touches[0];
      start.current = { x: t.clientX, y: t.clientY, at: Date.now() };
    },
    onTouchEnd: (e) => {
      if (!start.current) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - start.current.x;
      const dy = t.clientY - start.current.y;
      const fast = Date.now() - start.current.at < 600;
      start.current = null;
      if (fast && Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.8) (dx < 0 ? onLeft : onRight)();
    },
  };
}
