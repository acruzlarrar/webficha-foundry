import { Suspense, lazy, useCallback, useRef, useState } from 'react';
import { DeckIcon } from './EyeMark.jsx';

// El panel (cartas, datos y estilos) solo se descarga al abrirlo.
const DeckPanel = lazy(() => import('./DeckPanel.jsx'));

/** Botón flotante de la baraja. Sin `store` (el perfil no tiene la baraja) no se pinta nada. */
export default function DeckLauncher({ store, cards3d = true, interpreter = null }) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef(null);
  const close = useCallback(() => {
    setOpen(false);
    requestAnimationFrame(() => buttonRef.current?.focus());
  }, []);

  if (!store) return null;
  return (
    <>
      <button ref={buttonRef} className="deck-fab" onClick={() => setOpen(true)} aria-label="Open the Deck of Many Things" title="The Deck of Many Things">
        <DeckIcon size={24} />
      </button>
      {open && (
        <Suspense
          fallback={
            <div className="deck-loading" role="status">
              Shuffling the deck…
            </div>
          }
        >
          <DeckPanel store={store} onClose={close} cards3d={cards3d} interpreter={interpreter} />
        </Suspense>
      )}
    </>
  );
}
