// El ojo de la baraja: dorso de las cartas y botón flotante.
export function EyeMark({ size = 48, className = '' }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <g stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
        <path strokeWidth="1.6" d="M4 24s7.5-12 20-12 20 12 20 12-7.5 12-20 12S4 24 4 24Z" />
        <circle strokeWidth="1.6" cx="24" cy="24" r="7" />
        <circle cx="24" cy="24" r="3" fill="currentColor" stroke="none" />
        <path strokeWidth="1.2" d="M24 4v4M24 40v4M10 9l2.5 3M38 9l-2.5 3M10 39l2.5-3M38 39l-2.5-3" opacity="0.75" />
      </g>
    </svg>
  );
}

/** Icono del botón flotante: una carta con el ojo. */
export function DeckIcon({ size = 24 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
      <rect x="5" y="2.5" width="14" height="19" rx="2" />
      <path d="M7.5 12s1.8-3 4.5-3 4.5 3 4.5 3-1.8 3-4.5 3-4.5-3-4.5-3Z" />
      <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" />
    </svg>
  );
}
