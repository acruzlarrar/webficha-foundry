import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { loadWorkshopModels, disposeTemplates } from '../../lib/enchant/workshop3d/loader.js';
import { WorkshopScene } from '../../lib/enchant/workshop3d/scene.js';
import { WorkshopSound } from '../../lib/enchant/workshop3d/sound.js';
import { shelfItems } from '../../lib/enchant/workshop3d/models.js';
import { STATES, createRitual, step, nextHint, readyToClose } from '../../lib/enchant/ritual.js';
import { isActive, progress } from '../../lib/enchant/projects.js';
import { inventoryItems, rawItem } from '../../lib/enchant/items.js';
import { OFFICIAL_MINOR_PROPERTIES, asMinorProperty } from '../../lib/enchant/minor-properties.js';
import RitualBook from './RitualBook.jsx';
import TimeskipDialog from '../workshop/TimeskipDialog.jsx';
import ExportDialog from '../workshop/ExportDialog.jsx';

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

// Proyectos que ya pasaron su ritual de cierre (solo interfaz: en este navegador, por personaje)
const closedKey = (characterId) => `fichas:enchant:closed:${characterId ?? 'local'}`;
function readClosed(characterId) {
  try {
    const list = JSON.parse(localStorage.getItem(closedKey(characterId)) ?? '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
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
  const [dialog, setDialog] = useState(null); // { type: 'skip' } | { type: 'export', project }
  const onFailRef = useRef(onFail);
  onFailRef.current = onFail;

  const { sheet, actorJson, characterId, projects = [], formulas = [], knownSpells = [], purse = 0, run, sounds = false, quick = false } = ctx;
  const soundRef = useRef(null);
  soundRef.current ??= new WorkshopSound(sounds);
  const quickRef = useRef(quick);
  const inventory = useMemo(() => inventoryItems(sheet), [sheet]);
  const minorProps = useMemo(
    () => [...OFFICIAL_MINOR_PROPERTIES.map(asMinorProperty), ...formulas.filter((f) => f.kind === 'minor_property').map((f) => ({ id: f.id, name: f.name, description: f.description }))],
    [formulas],
  );
  const activeCount = projects.filter(isActive).length;
  const [closedIds, setClosedIds] = useState(() => readClosed(characterId));
  const readyProject = useMemo(() => projects.find((p) => readyToClose(p, closedIds)) ?? null, [projects, closedIds]);
  const stepCtx = useMemo(() => ({ characterId, knownSpells, formulas, activeCount, closedIds }), [characterId, knownSpells, formulas, activeCount, closedIds]);
  const projectsRef = useRef(projects);
  projectsRef.current = projects;

  const markClosed = useCallback(
    (id) =>
      setClosedIds((list) => {
        if (list.includes(id)) return list;
        // Solo los que siguen existiendo (los proyectos borrados no se quedan para siempre en la lista)
        const next = [...list.filter((x) => projectsRef.current.some((p) => p.id === x)), id];
        try {
          localStorage.setItem(closedKey(characterId), JSON.stringify(next));
        } catch {
          /* sin almacenamiento: dura esta visita */
        }
        return next;
      }),
    [characterId],
  );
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
  // Las acciones de interfaz (diálogos, cerrados) se hacen aquí; las de datos van al store con ctx.run.
  const perform = useCallback(
    async (actions) => {
      const store = [];
      for (const a of actions) {
        if (a.type === 'openTimeskip') setDialog({ type: 'skip' });
        else if (a.type === 'openExport') setDialog({ type: 'export', project: a.project });
        else if (a.type === 'markClosed') markClosed(a.id);
        else store.push(a);
      }
      if (!store.length) return null;
      setBusy(true);
      try {
        const result = await runRef.current(store);
        if (store.some((a) => a.type === 'createProject')) notify(`${result?.created?.name ?? 'The project'} is on the shelf. The work has begun.`, 'ok');
        const skip = store.find((a) => a.type === 'applyTimeskip');
        if (skip) {
          const used = Object.values(skip.allocation).reduce((a, b) => a + b, 0);
          sceneRef.current?.playTimeskip(used);
          const finished = result?.finished ?? [];
          notify(
            finished.length ? `${used} days pass. Finished: ${finished.map((p) => p.name).join(', ')}! Bring it to the stand.` : `${used} days pass at the bench.`,
            finished.length ? 'ok' : 'info',
          );
        }
        return result;
      } catch (e) {
        notify(`Couldn't save: ${e.message}`, 'error');
        return null;
      } finally {
        setBusy(false);
      }
    },
    [notify, markClosed],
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
      const done = res.actions.length ? perform(res.actions) : Promise.resolve(null);
      return { ok: true, done };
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
          sound: soundRef.current,
          quick: quickRef.current,
          onEvent: (ev) => sendRef.current(ev),
          onHover: (info) => setHover(info?.label ? info : null),
          onBook: () => setBook((b) => (b ? null : 'items')),
          onExport: (id) => {
            const project = projectsRef.current.find((p) => p.id === id);
            if (project) setDialog({ type: 'export', project });
          },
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
      soundRef.current?.dispose();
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
    sceneRef.current?.setData({ shelfItems: shelf, projects: onShelf, minorProps, closedIds });
  }, [ready, inventory, projects, minorProps, closedIds]);

  // Contador de rendimiento con ?fps en la dirección (para medirlo en un ordenador con GPU de verdad)
  useEffect(() => {
    if (!ready || !showFps()) return undefined;
    const id = setInterval(() => setStats(sceneRef.current?.stats() ?? null), 500);
    return () => clearInterval(id);
  }, [ready]);

  // El libro suena al abrirse (si los sonidos están activados)
  const bookOpen = !!book;
  useEffect(() => {
    if (bookOpen) soundRef.current?.play('book', { volume: 0.7 });
  }, [bookOpen]);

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

  const baseHint = nextHint(ritual, { readyProject });
  // Quick enchant: un solo botón hace la pluma, la escritura, el pergamino y el sellado seguidos
  const QUICK_CHAIN = {
    [STATES.DRY]: ['DIP_QUILL', 'WRITE_DONE', 'SCROLL_ON_ITEM', 'CHANNEL_FULL'],
    [STATES.WET]: ['WRITE_DONE', 'SCROLL_ON_ITEM', 'CHANNEL_FULL'],
    [STATES.COMPONENTS]: ['SCROLL_ON_ITEM', 'CHANNEL_FULL'],
    [STATES.CHANNEL]: ['CHANNEL_FULL'],
  };
  const chain = quick ? QUICK_CHAIN[ritual.state] : null;
  const hint = chain
    ? { text: 'Choose properties and gold in the book, then enchant it', button: { label: 'Enchant it', event: { type: 'QUICK' } } }
    : baseHint;
  // Pasos con animación propia en la escena: el botón la hace igual que el gesto
  const pressHint = (event) => {
    const sc = sceneRef.current;
    if (event.type === 'QUICK') {
      for (const type of chain) if (!send({ type }).ok) return null;
      return null;
    }
    if (event.type === 'STAMP_SEAL' && sc) return sc.stampSeal();
    return send(event);
  };
  const closeSkip = () => {
    setDialog(null);
    if (ritualRef.current.state === STATES.TIMESKIP) send({ type: 'CANCEL' });
  };
  const applySkip = async (allocation, total) => {
    const res = send({ type: 'APPLY_SKIP', allocation, total });
    if (!res.ok) throw new Error(res.reason);
    setDialog(null);
    await res.done;
  };
  const active = ritual.state !== STATES.IDLE;
  // Pasos que se hacen eligiendo en el libro: el botón abre la página adecuada
  const bookFor = { [STATES.IDLE]: 'items', [STATES.PLACED]: 'formulas', [STATES.COMPONENTS]: 'components', ...(quick ? { [STATES.DRY]: 'components', [STATES.WET]: 'components' } : {}) }[ritual.state];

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
              <button type="button" className="wk-btn wk-btn--gold" onClick={() => pressHint(hint.button.event)} disabled={busy}>
                {hint.button.label}
              </button>
            )}
            {(!hint.button || chain) && bookFor && (
              <button type="button" className="wk-btn wk-btn--gold" onClick={() => setBook(bookFor)}>
                {bookFor === 'items' ? 'Choose an item' : bookFor === 'formulas' ? 'Choose a formula' : 'Choose properties'}
              </button>
            )}
            <button type="button" className="wk-btn" onClick={() => setBook((b) => (b ? null : bookFor ?? 'details'))} aria-expanded={!!book}>
              {book ? 'Close the book' : 'Open the book'}
            </button>
            {!active && activeCount > 0 && (
              <button type="button" className="wk-btn" onClick={() => sceneRef.current?.turnHourglass()} disabled={busy}>
                Time skip
              </button>
            )}
            {active && ritual.state !== STATES.TIMESKIP && (
              <button type="button" className="wk-btn" onClick={() => send({ type: 'CANCEL' })}>
                {ritual.state === STATES.CHANNEL ? 'Lift the scroll' : 'Cancel'}
              </button>
            )}
          </div>
        </div>
      )}

      {dialog?.type === 'skip' && <TimeskipDialog projects={projects} onApply={applySkip} onClose={closeSkip} />}
      {dialog?.type === 'export' && <ExportDialog project={dialog.project} enchanter={sheet?.name} onClose={() => setDialog(null)} />}

      {notice && (
        <p className={`ws3d__notice ws3d__notice--${notice.kind}`} role="alert" key={notice.at}>
          {notice.text}
        </p>
      )}
    </div>
  );
}
