import { useEffect, useRef, useState } from 'react';
import { CssTable, SlotDetails } from './DeckTable.jsx';
import { CardTable } from '../../lib/tarot/three-table.js';

/**
 * Mesa con cartas en 3D (Three.js). Si WebGL falla al crearse o se pierde el contexto, vuelve a la mesa CSS.
 * Debajo, cada posición con su significado: también es el texto que el lienzo no da a los lectores de pantalla.
 */
export default function Table3D(props) {
  const { spread, draws, revealed, drawCount, mode } = props;
  const stageRef = useRef(null);
  const tableRef = useRef(null);
  const canvasRef = useRef(null);
  const propsRef = useRef(props);
  propsRef.current = props;
  const [failed, setFailed] = useState(false);

  // Un <canvas> nuevo por montaje: dispose() libera el contexto WebGL y ese lienzo ya no se puede reutilizar.
  useEffect(() => {
    if (failed) return undefined;
    const canvas = document.createElement('canvas');
    canvas.setAttribute('role', 'img');
    stageRef.current.appendChild(canvas);
    canvasRef.current = canvas;
    try {
      tableRef.current = new CardTable(canvas, {
        // En modo manual, clic en una carta boca abajo para voltearla.
        onCardClick: (i) => {
          const p = propsRef.current;
          if (p.mode === 'manual' && p.draws[i] && !p.revealed[i]) p.onReveal(i);
        },
        onFail: () => setFailed(true),
      });
    } catch {
      setFailed(true);
    }
    return () => {
      tableRef.current?.dispose();
      tableRef.current = null;
      canvas.remove();
      canvasRef.current = null;
    };
  }, [failed]);

  useEffect(() => {
    const summary = spread.positions
      .map((pos, i) => `${pos.label}: ${draws[i] && revealed[i] ? draws[i].card.nombre : 'empty'}`)
      .join(', ');
    canvasRef.current?.setAttribute('aria-label', `Card table. ${summary}`);
    tableRef.current?.sync({ spreadId: spread.id, draws, revealed, drawCount, manual: mode === 'manual' });
  }, [spread, draws, revealed, drawCount, mode, failed]);

  if (failed) return <CssTable {...props} />;

  return (
    <div className="deck3d">
      <div ref={stageRef} className={`deck3d__stage deck3d__stage--${spread.id}`} />
      <SlotDetails {...props} />
    </div>
  );
}
