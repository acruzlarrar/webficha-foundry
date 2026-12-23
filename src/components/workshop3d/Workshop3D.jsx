import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { loadWorkshopModels, disposeTemplates } from '../../lib/enchant/workshop3d/loader.js';
import { WorkshopScene } from '../../lib/enchant/workshop3d/scene.js';
import { shelfItems } from '../../lib/enchant/workshop3d/models.js';
import { STATES, createRitual, step, nextHint } from '../../lib/enchant/ritual.js';
import { isActive, progress } from '../../lib/enchant/projects.js';
import { inventoryItems, rawItem } from '../../lib/enchant/items.js';
import { OFFICIAL_MINOR_PROPERTIES, asMinorProperty } from '../../lib/enchant/minor-properties.js';
import RitualBook from './RitualBook.jsx';

const showFps = () => new URLSearchParams(globalThis.location?.search ?? '').has('fps');
const reducedMotion = () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const RITUAL_FONT = "'Zatanna Misdirection', 'Segoe Script', cursive";

/** Carga la fuente manuscrita del pergamino (si falla, se escribe con una de reserva). */
async function loadRitualFont() {
  if (typeof FontFace === 'undefined') return;
  try {
    const face = new FontFace('Zatanna Misdirection', "url('/fonts/zatanna-misdirection.otf') format('opentype')");
    await face.load();
    document.fonts.add(face);
  } catch {
    /* se queda la de reserva */
  }
}

/** Objeto de la estantería o del libro → el objeto tal cual viene de Foundry (lo que se guarda en el proyecto). */
function baseItemFor(actorJson, item) {
  return rawItem(actorJson, item.id) ?? { _id: item.id, name: item.name, type: item.type, img: item.img, system: {} };
}

/**
 * Taller en 3D: descarga los modelos (con barra de progreso real), crea la escena y lleva el ritual.
 * La máquina de estados (lib/enchant/ritual.js) decide; la escena solo la sigue y avisa de los gestos.
 * Las acciones que salen del ritual (crear, actualizar…) las ejecuta `ctx.run` con el mismo store que la pestaña.
 */
export default function Workshop3D({ ctx, onFail = () => {} }) {
  const stageRef = useRef(null);
  const sceneRef = useRef(null);
  const [progressLoad, setProgressLoad] = useState(0);
  const [ready, setReady] = useState(false);
  const [stats, setStats] = useState(null);
  const [ritual, setRitual] = useState(createRitual);
  const ritualRef = useRef(ritual);
  const [book, setBook] = useState(null); // página abierta del libro, o null
  const [hover, setHover] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const onFailRef = useRef(onFail);
  onFailRef.current = onFail;

  const { sheet, actorJson, characterId, projects = [], formulas = [], knownSpells = [], purse = 0, run } = ctx;
  const inventory = useMemo(() => inventoryItems(sheet), [sheet]);
  const minorProps = useMemo(
    () => [...OFFICIAL_MINOR_PROPERTIES.map(asMinorProperty), ...formulas.filter((f) => f.kind === 'minor_property').map((f) => ({ id: f.id, name: f.name, description: f.description }))],
    [formulas],
  );
  const activeCount = projects.filter(isActive).length;
  const stepCtx = useMemo(() => ({ characterId, knownSpells, formulas, activeCount }), [characterId, knownSpells, formulas, activeCount]);
  const stepCtxRef = useRef(stepCtx);
  stepCtxRef.current = stepCtx;

  const notify = useCallback((text, kind = 'info') => setNotice({ text, kind, at: Date.now() }), []);
  useEffect(() => {
    if (!notice) return undefined;
    const id = setTimeout(() => setNotice(null), 3200);
    return () => clearTimeout(id);
  }, [notice]);

  // Ejecuta las acciones del ritual con el store de la pestaña
  const runRef = useRef(run);
  runRef.current = run;
  const perform = useCallback(
    async (actions) => {
      setBusy(true);
      try {
        const result = await runRef.current(actions);
        if (actions.some((a) => a.type === 'createProject')) notify(`${result?.created?.name ?? 'The project'} is on the shelf. The work has begun.`, 'ok');
      } catch (e) {
        notify(`Couldn't save: ${e.message}`, 'error');
      } finally {
        setBusy(false);
      }
    },
    [notify],
  );

  /** Envía un evento al ritual. Devuelve { ok, reason } (la escena lo usa para aceptar o devolver el objeto). */
  const send = useCallback(
    (event) => {
      let e = event;
      if (e.type === 'PLACE_ITEM' && e.itemId) {
        const item = inventory.find((i) => i.id === e.itemId);
        if (!item) return { ok: false, reason: 'That item is not in the inventory.' };
        e = { type: 'PLACE_ITEM', item: baseItemFor(actorJson, item) };
      }
      const res = step(ritualRef.current, e, stepCtxRef.current);
      if (res.rejected) {
        notify(res.rejected);
        return { ok: false, reason: res.rejected };
      }
      ritualRef.current = res.ritual;
      setRitual(res.ritual);
      sceneRef.current?.setRitual(res.ritual);
      if (res.actions.length) perform(res.actions);
      return { ok: true };
    },
    [inventory, actorJson, notify, perform],
  );
  const sendRef = useRef(send);
  sendRef.current = send;

  // Escena: se crea una vez (los datos y el estado le llegan después)
  useEffect(() => {
    const abort = new AbortController();
    let templates = null;
    const canvas = document.createElement('canvas');
    canvas.className = 'ws3d__canvas';
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', "Enchanter's workbench in 3D. Every step can also be done with the buttons below.");
    (async () => {
      try {
        const [loaded] = await Promise.all([loadWorkshopModels({ onProgress: setProgressLoad, signal: abort.signal }), loadRitualFont()]);
        ({ templates } = loaded);
        if (abort.signal.aborted) return;
        stageRef.current.appendChild(canvas);
        sceneRef.current = new WorkshopScene(canvas, {
          templates,
          reducedMotion: reducedMotion(),
          fontFamily: RITUAL_FONT,
          onFail: () => onFailRef.current(),
          onEvent: (ev) => sendRef.current(ev),
          onHover: (info) => setHover(info?.label ? info : null),
          onBook: () => setBook((b) => (b ? null : 'items')),
        });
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
      if (import.meta.env?.DEV) delete globalThis.__ws3d;
      if (templates) disposeTemplates(templates);
      canvas.remove();
    };
  }, []);

  // Datos de la ficha → estantería, proyectos y gemas
  useEffect(() => {
    if (!ready) return;
    const shelf = shelfItems(inventory).map((i) => ({ id: i.id, name: i.name, item: i }));
    const onShelf = projects
      .filter((p) => p.status === 'planned' || p.status === 'in_progress' || p.status === 'done')
      .sort((a, b) => (a.status === 'done') - (b.status === 'done'))
      .map((p) => ({ ...p, progress: progress(p).percent / 100 }));
    sceneRef.current?.setData({ shelfItems: shelf, projects: onShelf, minorProps });
  }, [ready, inventory, projects, minorProps]);

  // Contador de rendimiento con ?fps en la dirección (para medirlo en un ordenador con GPU de verdad)
  useEffect(() => {
    if (!ready || !showFps()) return undefined;
    const id = setInterval(() => setStats(sceneRef.current?.stats() ?? null), 500);
    return () => clearInterval(id);
  }, [ready]);

  // Escape: primero cierra el libro (el panel se cierra con el siguiente)
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape' || !book) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      setBook(null);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [book]);

  const hint = nextHint(ritual);
  const active = ritual.state !== STATES.IDLE;
  // Pasos que se hacen eligiendo en el libro: el botón abre la página adecuada
  const bookFor = { [STATES.IDLE]: 'items', [STATES.PLACED]: 'formulas', [STATES.COMPONENTS]: 'components' }[ritual.state];

  return (
    <div className="ws3d">
      <div ref={stageRef} className="ws3d__stage">
        {!ready && (
          <div className="ws3d__loading" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progressLoad * 100)} aria-label="Loading the workshop">
            <span className="ws3d__loading-label">Lighting the candles…</span>
            <span className="ws3d__bar">
              <span style={{ width: `${Math.round(progressLoad * 100)}%` }} />
            </span>
          </div>
        )}
        {stats && (
          <span className="ws3d__fps" aria-hidden="true">
            {stats.fps} fps · {stats.calls} draws · {Math.round(stats.triangles / 1000)}k tris · dpr {stats.dpr}
          </span>
        )}
        {hover && (
          <span className="ws3d__tip" style={{ left: hover.x, top: hover.y }} aria-hidden="true">
            {hover.label}
          </span>
        )}
      </div>

      {ready && book && (
        <RitualBook
          page={book}
          onPage={setBook}
          onClose={() => setBook(null)}
          ritual={ritual}
          send={send}
          inventory={inventory}
          formulas={formulas}
          minorProps={minorProps}
          knownSpells={knownSpells}
          purse={purse}
          onDragItem={(item, e) => sceneRef.current?.dragFromBook(item, e)}
        />
      )}

      {ready && (
        <div className="ws3d__hint" role="group" aria-label="Ritual step">
          <p className="ws3d__hint-text" role="status" aria-live="polite">
            {busy ? 'The magic settles…' : hint.text}
          </p>
          <div className="ws3d__hint-actions">
            {hint.button && (
              <button type="button" className="wk-btn wk-btn--gold" onClick={() => send(hint.button.event)} disabled={busy}>
                {hint.button.label}
              </button>
            )}
            {!hint.button && bookFor && (
              <button type="button" className="wk-btn wk-btn--gold" onClick={() => setBook(bookFor)}>
                {bookFor === 'items' ? 'Choose an item' : bookFor === 'formulas' ? 'Choose a formula' : 'Choose properties'}
              </button>
            )}
            <button type="button" className="wk-btn" onClick={() => setBook((b) => (b ? null : bookFor ?? 'details'))} aria-expanded={!!book}>
              {book ? 'Close the book' : 'Open the book'}
            </button>
            {active && (
              <button type="button" className="wk-btn" onClick={() => send({ type: 'CANCEL' })}>
                {ritual.state === STATES.CHANNEL ? 'Lift the scroll' : 'Cancel'}
              </button>
            )}
          </div>
        </div>
      )}

      {notice && (
        <p className={`ws3d__notice ws3d__notice--${notice.kind}`} role="alert" key={notice.at}>
          {notice.text}
        </p>
      )}
    </div>
  );
}
