import TarotCard from './TarotCard.jsx';

/** Herramientas del modo manual para una posición: invertir y quitar. */
function SlotTools({ index, draw, allowReversed, onToggleReversed, onClear }) {
  return (
    <span className="deck-slot__tools">
      {allowReversed && (
        <button onClick={() => onToggleReversed(index)} aria-pressed={draw.reversed}>
          {draw.reversed ? 'Upright' : 'Reverse'}
        </button>
      )}
      <button onClick={() => onClear(index)} aria-label={`Remove ${draw.card.nombre}`}>
        ×
      </button>
    </span>
  );
}

function Meaning({ draw, focus }) {
  return (
    <div className="deck-slot__meaning">
      <strong>
        {draw.card.nombre}
        {draw.reversed && <em> · invertida</em>}
      </strong>
      <p>{draw.card.significados[focus.key]}</p>
    </div>
  );
}

/** Mesa en CSS: posiciones con su nombre, carta y significado según el enfoque. También es la reserva de la 3D. */
export function CssTable({ spread, focus, draws, revealed, mode, allowReversed, onToggleReversed, onClear }) {
  return (
    <ol className={`deck-spread deck-spread--${spread.id}`}>
      {spread.positions.map((pos, i) => {
        const d = draws[i];
        const shown = d && revealed[i];
        return (
          <li key={pos.key} className={`deck-slot deck-slot--${pos.key}`}>
            <span className="deck-slot__label">
              {pos.label} <small>{pos.hint}</small>
            </span>
            <TarotCard card={d?.card} revealed={!!shown} reversed={!!d?.reversed} />
            {mode === 'manual' && d && (
              <SlotTools index={i} draw={d} allowReversed={allowReversed} onToggleReversed={onToggleReversed} onClear={onClear} />
            )}
            {shown && <Meaning draw={d} focus={focus} />}
          </li>
        );
      })}
    </ol>
  );
}

/** Debajo de la mesa 3D: cada posición con su significado (y el texto que el lienzo no puede dar a los lectores de pantalla). */
export function SlotDetails({ spread, focus, draws, revealed, mode, allowReversed, onToggleReversed, onClear }) {
  return (
    <ol className={`deck-details deck-details--${spread.id}`}>
      {spread.positions.map((pos, i) => {
        const d = draws[i];
        const shown = d && revealed[i];
        return (
          <li key={pos.key} className="deck-details__item">
            <span className="deck-slot__label">
              {pos.label} <small>{pos.hint}</small>
            </span>
            {!d && <span className="deck-details__empty">{mode === 'manual' ? 'Pick a card below' : '—'}</span>}
            {d && !shown && <span className="deck-details__empty">{mode === 'manual' ? 'Click the card to turn it over' : 'Face down'}</span>}
            {shown && <Meaning draw={d} focus={focus} />}
            {mode === 'manual' && d && (
              <SlotTools index={i} draw={d} allowReversed={allowReversed} onToggleReversed={onToggleReversed} onClear={onClear} />
            )}
          </li>
        );
      })}
    </ol>
  );
}
