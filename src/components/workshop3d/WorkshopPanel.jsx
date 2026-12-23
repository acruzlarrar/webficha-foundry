import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import './workshop3d.css';
import Workshop3D from './Workshop3D.jsx';
import { Icon } from '../Icons.jsx';

/**
 * El taller en 3D a pantalla completa, como la baraja: se abre desde la pestaña Workshop y, al cerrarlo,
 * se libera todo (escena, modelos y WebGL). Escape cierra y el fondo no se desplaza mientras está abierto.
 */
export default function WorkshopPanel({ ctx, onClose, onFail = onClose }) {
  const closeRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    closeRef.current?.focus();
    document.body.classList.add('no-scroll');
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      // Con un diálogo abierto encima (reparto de días, export), Escape es para él
      if (document.querySelector('.ws3d-panel .modal-backdrop')) return;
      e.preventDefault();
      onCloseRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.classList.remove('no-scroll');
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  // En el body: la pestaña tiene transformaciones que atraparían el position: fixed
  return createPortal(
    <div className="ws3d-panel" role="dialog" aria-modal="true" aria-labelledby="ws3d-title">
      <header className="ws3d-panel__head">
        <h2 id="ws3d-title" className="ws3d-panel__title">
          The Enchanter's <span>Workshop</span>
        </h2>
        <button ref={closeRef} type="button" className="ws3d-panel__close" onClick={onClose} aria-label="Close the workshop">
          <Icon name="close" size={20} />
        </button>
      </header>
      <Workshop3D ctx={ctx} onFail={onFail} />
    </div>,
    document.body,
  );
}
