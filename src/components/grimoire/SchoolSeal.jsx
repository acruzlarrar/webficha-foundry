// Sellos de las 8 escuelas de magia: SVG propios (un lacre redondo con su símbolo), coloreados por CSS (--seal).

const GLYPHS = {
  // Abjuración: un escudo con una runa de guarda
  abj: 'M12 3.5 18.5 6v5c0 4.3-2.8 7.3-6.5 8.7C8.3 18.3 5.5 15.3 5.5 11V6Z M12 8v7.5M8.8 11.5h6.4',
  // Conjuración: una espiral que abre un portal
  con: 'M13 12a1 1 0 1 1-2 0 3 3 0 0 1 6 0 5 5 0 0 1-10 0 7 7 0 0 1 14 0',
  // Adivinación: el ojo
  div: 'M3.5 12s3.3-5.5 8.5-5.5 8.5 5.5 8.5 5.5-3.3 5.5-8.5 5.5S3.5 12 3.5 12Z M12 9.6a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 0 0 0-4.8Z',
  // Encantamiento: un corazón atado con un hilo
  enc: 'M12 18.5s-6.5-4-6.5-8.7A3.6 3.6 0 0 1 12 7.6a3.6 3.6 0 0 1 6.5 2.2c0 4.7-6.5 8.7-6.5 8.7Z M4 15.5c3 1.4 5.5-2.4 8-2.4s5 3.8 8 2.4',
  // Evocación: un estallido
  evo: 'M12 3l1.6 5.6L19 6.3l-3.6 4.5 5.6 1.2-5.6 1.6L19 18l-5.4-2.9L12 21l-1.6-5.9L5 18l3.6-4.4L3 12l5.6-1.2L5 6.3l5.4 2.3Z',
  // Ilusión: una máscara con una media luna
  ill: 'M4.5 8c2.6-1 5-1 7.5 0 2.5-1 4.9-1 7.5 0 0 5.6-3 9.5-7.5 9.5S4.5 13.6 4.5 8Z M8.2 11.4c.8-.6 1.7-.6 2.4 0M13.4 11.4c.8-.6 1.7-.6 2.4 0M10.5 14.8c1 .5 2 .5 3 0',
  // Nigromancia: una calavera
  nec: 'M12 4a6.8 6.8 0 0 0-4.3 12V19h8.6v-3A6.8 6.8 0 0 0 12 4Z M9.6 11.2h.01M14.4 11.2h.01M10.6 19v-2M13.4 19v-2M11.2 14h1.6',
  // Transmutación: el triángulo alquímico que cambia
  trs: 'M12 4.5 19.5 17.5h-15Z M12 10.2v5M9.6 12.7h4.8M6.8 7.5c1.5-1.6 3.2-2.5 5.2-2.5',
};

export const SCHOOL_KEYS = Object.keys(GLYPHS);

/** Un sello de lacre con el símbolo de la escuela. */
export default function SchoolSeal({ school, size = 34, title }) {
  const glyph = GLYPHS[school];
  if (!glyph) return null;
  return (
    <svg className={`seal seal--${school}`} width={size} height={size} viewBox="0 0 40 40" role={title ? 'img' : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      <defs>
        <radialGradient id={`seal-${school}`} cx="38%" cy="32%" r="70%">
          <stop offset="0" stopColor="var(--seal-light)" />
          <stop offset="1" stopColor="var(--seal)" />
        </radialGradient>
      </defs>
      {/* Borde irregular del lacre */}
      <path
        className="seal__wax"
        fill={`url(#seal-${school})`}
        d="M20 1.8c2 0 2.6 1.5 4.4 1.9s3.2-.5 4.8.6.9 2.8 2.1 4.2 3 1.3 3.6 3.1-.8 3 0 4.7 2.3 2 2.3 3.7-1.6 2.3-2 4.1.6 3-.5 4.5-2.8.9-4 2.2-1 3.1-2.7 3.8-2.9-.5-4.7 0S22 39 20 39s-2.6-1.5-4.4-1.9-3.2.5-4.8-.6-.9-2.8-2.1-4.2-3-1.3-3.6-3.1.8-3 0-4.7S2.8 22.5 2.8 20.8s1.6-2.3 2-4.1-.6-3 .5-4.5 2.8-.9 4-2.2 1-3.1 2.7-3.8 2.9.5 4.7 0S18 1.8 20 1.8Z"
      />
      <circle cx="20" cy="20" r="13.2" fill="none" stroke="rgba(255,248,235,0.55)" strokeWidth="0.9" strokeDasharray="1.4 1.6" />
      <g transform="translate(8 8)" fill="none" stroke="rgba(255,250,240,0.95)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d={glyph} />
      </g>
    </svg>
  );
}
