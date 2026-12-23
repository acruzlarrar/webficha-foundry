import { useState } from 'react';
import { EyeMark } from './EyeMark.jsx';
import { SYMBOLS, symbolFor } from '../../lib/tarot/symbols.js';

// Ilustraciones propias opcionales en public/tarot/<id>.webp. Las que no existen se recuerdan para no volver a pedirlas.
const missingArt = new Set();

export function CardFace({ card }) {
  const [, rerender] = useState(0);
  const showArt = !missingArt.has(card.id);
  return (
    <span className="tcard__art">
      {showArt && (
        <img
          className="tcard__img"
          src={`/tarot/${card.id}.webp`}
          alt=""
          loading="lazy"
          onError={() => {
            missingArt.add(card.id);
            rerender((n) => n + 1);
          }}
        />
      )}
      {!showArt && (
        <svg className="tcard__symbol" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d={SYMBOLS[symbolFor(card)]} />
        </svg>
      )}
      <span className="tcard__name">{card.nombre}</span>
      <span className="tcard__name-en">{card.nombreIngles}</span>
    </span>
  );
}

/**
 * Carta en CSS (versión 2D y reserva de la 3D): dorso con el ojo, cara generada, volteo con transform.
 * Las invertidas muestran la cara girada 180°.
 */
export default function TarotCard({ card, revealed, reversed, onClick, label }) {
  const classes = ['tcard', revealed && card ? 'is-revealed' : '', reversed ? 'is-reversed' : '', card ? '' : 'is-empty'].filter(Boolean).join(' ');
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag className={classes} onClick={onClick} aria-label={label} type={onClick ? 'button' : undefined}>
      <span className="tcard__inner">
        <span className="tcard__face tcard__back">
          <EyeMark size={46} />
        </span>
        <span className="tcard__face tcard__front">{card && <CardFace card={card} />}</span>
      </span>
    </Tag>
  );
}
