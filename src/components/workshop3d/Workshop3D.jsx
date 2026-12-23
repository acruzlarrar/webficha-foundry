import { useEffect, useRef, useState } from 'react';
import { loadWorkshopModels, disposeTemplates } from '../../lib/enchant/workshop3d/loader.js';
import { WorkshopScene } from '../../lib/enchant/workshop3d/scene.js';

// Fase 0: tres objetos de prueba para ver la mesa y la iluminación.
const SAMPLES = [
  { id: 'sword', kind: 'long', label: 'Sword' },
  { id: 'ring', kind: 'ring', label: 'Ring' },
  { id: 'staff', kind: 'long', label: 'Staff' },
];

const showFps = () => new URLSearchParams(globalThis.location?.search ?? '').has('fps');
const reducedMotion = () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Taller en 3D. Descarga los modelos (con barra de progreso real) solo al montarse, crea la escena y lo libera
 * todo al desmontarse. Si WebGL falla, avisa con onFail para volver a la versión 2D.
 */
export default function Workshop3D({ onFail = () => {} }) {
  const stageRef = useRef(null);
  const sceneRef = useRef(null);
  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);
  const [item, setItem] = useState(SAMPLES[0].id);
  const [stats, setStats] = useState(null);
  // onFail llega nuevo en cada render: se lee de una ref para no recrear la escena al pulsar un botón
  const onFailRef = useRef(onFail);
  onFailRef.current = onFail;

  useEffect(() => {
    const abort = new AbortController();
    let templates = null;
    const canvas = document.createElement('canvas');
    canvas.className = 'ws3d__canvas';
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', "Enchanter's workbench in 3D");
    (async () => {
      try {
        ({ templates } = await loadWorkshopModels({ onProgress: setProgress, signal: abort.signal }));
        if (abort.signal.aborted) return;
        stageRef.current.appendChild(canvas);
        sceneRef.current = new WorkshopScene(canvas, { templates, reducedMotion: reducedMotion(), onFail: () => onFailRef.current() });
        sceneRef.current.showItem(SAMPLES[0].id, SAMPLES[0].kind);
        if (import.meta.env?.DEV) globalThis.__ws3d = sceneRef.current; // para medir en desarrollo
        setReady(true);
      } catch (e) {
        if (!abort.signal.aborted) {
          console.error(e);
          onFailRef.current();
        }
      }
    })();
    // El acento y el terciopelo siguen al tema de la ficha
    const observer = new MutationObserver(() => sceneRef.current?.syncTheme());
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-skin', 'data-skin-variant', 'data-theme'] });
    return () => {
      abort.abort();
      observer.disconnect();
      sceneRef.current?.dispose();
      sceneRef.current = null;
      if (templates) disposeTemplates(templates);
      canvas.remove();
    };
  }, []);

  // Contador de rendimiento con ?fps en la dirección (para medirlo en un ordenador con GPU de verdad)
  useEffect(() => {
    if (!ready || !showFps()) return undefined;
    const id = setInterval(() => setStats(sceneRef.current?.stats() ?? null), 500);
    return () => clearInterval(id);
  }, [ready]);

  const choose = (sample) => {
    setItem(sample.id);
    sceneRef.current?.showItem(sample.id, sample.kind);
  };

  return (
    <div className="ws3d">
      <div ref={stageRef} className="ws3d__stage">
        {!ready && (
          <div className="ws3d__loading" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)} aria-label="Loading the workshop">
            <span className="ws3d__loading-label">Lighting the candles…</span>
            <span className="ws3d__bar">
              <span style={{ width: `${Math.round(progress * 100)}%` }} />
            </span>
          </div>
        )}
        {stats && (
          <span className="ws3d__fps" aria-hidden="true">
            {stats.fps} fps · {stats.calls} draws · {Math.round(stats.triangles / 1000)}k tris · dpr {stats.dpr}
          </span>
        )}
      </div>
      {ready && (
        <div className="ws3d__samples" role="group" aria-label="Test item on the stand">
          {SAMPLES.map((s) => (
            <button key={s.id} type="button" className={`wk-btn ${item === s.id ? 'wk-btn--primary' : ''}`} aria-pressed={item === s.id} onClick={() => choose(s)}>
              {s.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
