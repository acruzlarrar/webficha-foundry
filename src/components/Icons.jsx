import { useState } from 'react';

const base = {
  width: 24,
  height: 24,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.6,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
};

const PATHS = {
  weapon: (
    <>
      <path d="M14.5 3.5 20.5 3.5 20.5 9.5 10 20" />
      <path d="M6.5 13.5 10.5 17.5" />
      <path d="M8 16 4 20" />
      <path d="M3.5 18.5 5.5 20.5" />
    </>
  ),
  armor: (
    <>
      <path d="M12 3 19 5.5V11c0 4.6-3 8-7 10-4-2-7-5.4-7-10V5.5Z" />
      <path d="M12 7v10" />
      <path d="M8.5 10.5h7" />
    </>
  ),
  consumable: (
    <>
      <path d="M10 3h4" />
      <path d="M10.5 3v4.2a6.5 6.5 0 1 0 3 0V3" />
      <path d="M6.8 14h10.4" />
    </>
  ),
  feat: (
    <>
      <path d="m12 3 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8-4.3-4.1 5.9-.9Z" />
    </>
  ),
  spell: (
    <>
      <path d="M12 3v4M12 17v4M3 12h4M17 12h4" />
      <path d="m12 8 1.3 2.7L16 12l-2.7 1.3L12 16l-1.3-2.7L8 12l2.7-1.3Z" />
      <path d="m5.6 5.6 1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8" />
    </>
  ),
  loot: (
    <>
      <path d="M9 4h6l-1.5 3h-3Z" />
      <path d="M10.5 7C6 9 4.5 13 5 16.5 5.5 19.5 8 21 12 21s6.5-1.5 7-4.5c.5-3.5-1-7.5-5.5-9.5" />
      <path d="M10 14.5c0 1 1 1.5 2 1.5s2-.5 2-1.5-1-1.2-2-1.5-2-.6-2-1.5 1-1.5 2-1.5 2 .5 2 1.5M12 9.5v1M12 16v1" />
    </>
  ),
  tool: (
    <>
      <path d="M14 4.5a4 4 0 0 0 5.5 5.5L11 18.5a2.1 2.1 0 1 1-3-3Z" />
      <path d="m4 20 3-3" />
    </>
  ),
  container: (
    <>
      <path d="M8 7V5.5a4 4 0 0 1 8 0V7" />
      <path d="M5 8h14l-1 12H6Z" />
      <path d="M9 12h6" />
    </>
  ),
  gear: (
    <>
      <circle cx="12" cy="12" r="7.5" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  upload: (
    <>
      <path d="M12 15V4" />
      <path d="m7.5 8.5 4.5-4.5 4.5 4.5" />
      <path d="M5 15v4h14v-4" />
    </>
  ),
  trash: (
    <>
      <path d="M4.5 7h15" />
      <path d="M9.5 7V4.5h5V7" />
      <path d="M6.5 7 7.5 20h9l1-13" />
    </>
  ),
  edit: (
    <>
      <path d="M4 20h4L19 9l-4-4L4 16Z" />
      <path d="m13.5 6.5 4 4" />
    </>
  ),
  close: (
    <>
      <path d="M6 6l12 12M18 6 6 18" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
    </>
  ),
  moon: <path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10Z" />,
  settings: (
    <>
      <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
      <circle cx="16" cy="7" r="2" />
      <circle cx="10" cy="17" r="2" />
    </>
  ),
  camera: (
    <>
      <path d="M4 8h3l1.5-2.5h7L17 8h3v11H4Z" />
      <circle cx="12" cy="13" r="3.5" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8.5" r="4" />
      <path d="M4.5 20c1.2-3.6 4-5.5 7.5-5.5s6.3 1.9 7.5 5.5" />
    </>
  ),
  heart: <path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.6 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z" />,
  d20: (
    <>
      <path d="M12 2.5 20.5 7.3v9.4L12 21.5l-8.5-4.8V7.3Z" />
      <path d="M12 2.5 7.5 15h9Z" />
      <path d="M3.5 7.3 7.5 15M20.5 7.3 16.5 15M7.5 15 12 21.5 16.5 15" />
    </>
  ),
};

export function Icon({ name, size = 20, className, title }) {
  return (
    <svg {...base} width={size} height={size} className={className} role={title ? 'img' : undefined} aria-hidden={!title}>
      {title && <title>{title}</title>}
      {PATHS[name] ?? PATHS.gear}
    </svg>
  );
}

// Las imágenes vienen de fuera (p. ej. cdn.5e.tools): si no cargan, se usa el icono del tipo de objeto
// y se recuerda el fallo para no reintentarlo en cada render.
export function ItemImage({ item, size = 40 }) {
  const [failed, setFailed] = useState(null);
  if (item.img && failed !== item.img) {
    return (
      <img
        className="item-img"
        src={item.img}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        onError={() => setFailed(item.img)}
      />
    );
  }
  return (
    <span className={`item-img item-img--icon item-img--${item.icon}`} style={{ width: size, height: size }}>
      <Icon name={item.icon} size={Math.round(size * 0.55)} />
    </span>
  );
}

export function Divider({ className = '' }) {
  return (
    <svg className={`divider ${className}`} viewBox="0 0 240 12" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 6h104M136 6h104" stroke="currentColor" strokeWidth="1" />
      <path d="m120 1 5 5-5 5-5-5Z" fill="currentColor" />
      <path d="m108 6 3-3 3 3-3 3ZM126 6l3-3 3 3-3 3Z" fill="none" stroke="currentColor" strokeWidth="1" />
    </svg>
  );
}

/** Marca de competencia: vacía, media, competente o pericia. */
export function ProfMark({ value }) {
  const level = value >= 2 ? 'expert' : value >= 1 ? 'prof' : value > 0 ? 'half' : 'none';
  const title = { expert: 'Expertise', prof: 'Proficient', half: 'Half proficiency', none: 'Not proficient' }[level];
  return <span className={`prof-mark prof-mark--${level}`} title={title} aria-label={title} />;
}

export function ModeBadge({ mode }) {
  if (!mode) return null;
  const adv = mode > 0;
  return (
    <span className={`mode-badge ${adv ? 'mode-badge--adv' : 'mode-badge--dis'}`} title={adv ? 'Advantage' : 'Disadvantage'}>
      {adv ? 'A' : 'D'}
    </span>
  );
}
