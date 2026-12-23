import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import '../controls.css';
import './workshop.css';
import ProjectCard from './ProjectCard.jsx';
import ProjectDialog from './ProjectDialog.jsx';
import TimeskipDialog from './TimeskipDialog.jsx';
import FormulaBook from './FormulaBook.jsx';
import ExportDialog from './ExportDialog.jsx';
import { isActive } from '../../lib/enchant/projects.js';
import { TOOL } from '../../lib/enchant/rules.js';
import { enchanterTool, purseInGold, formatGold } from '../../lib/enchant/items.js';

import { hasWebGL } from '../../lib/tarot/timing.js';
import { CREATED } from '../../lib/enchant/ritual.js';

// El taller en 3D (escena, modelos y Three.js) solo se descarga al abrirlo.
const WorkshopPanel = lazy(() => import('../workshop3d/WorkshopPanel.jsx'));

const SECTIONS = [
  ['in_progress', 'At the bench'],
  ['planned', 'Planned'],
  ['done', 'Finished'],
  ['abandoned', 'Abandoned'],
];

const prefersReducedMotion = () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Pestaña Workshop: proyectos de encantamiento del perfil (con permiso 'enchanting'), saltos de tiempo y libro de fórmulas.
 * `workshop` = { store, characterId, actorJson }.
 */
export default function WorkshopTab({ sheet, workshop }) {
  const { store, characterId, actorJson, prefs = {} } = workshop;
  const [projects, setProjects] = useState(null);
  const [formulas, setFormulas] = useState([]);
  const [view, setView] = useState('projects');
  const [dialog, setDialog] = useState(null);
  const [celebrating, setCelebrating] = useState(() => new Set());
  const [message, setMessage] = useState(null);
  const timers = useRef([]);

  const flash = (text, kind = 'info') => setMessage({ text, kind, at: Date.now() });

  // Taller en 3D a pantalla completa: con WebGL y el ajuste "3D workshop" (con "reducir movimiento" también,
  // sin partículas ni cámara en movimiento). Si falla, se queda el 2D.
  const [failed3d, setFailed3d] = useState(false);
  const can3d = prefs.enabled3d !== false && !failed3d && hasWebGL();
  const [open3d, setOpen3d] = useState(false);
  const open3dRef = useRef(null);
  const close3d = useCallback(() => {
    setOpen3d(false);
    requestAnimationFrame(() => open3dRef.current?.focus());
  }, []);
  const fail3d = useCallback(() => {
    setOpen3d(false);
    setFailed3d(true);
    flash("The 3D workshop couldn't start on this device. The workshop below works the same.", 'error');
  }, []);

  useEffect(() => {
    let alive = true;
    Promise.all([store.listProjects(), store.listFormulas()])
      .then(([p, f]) => {
        if (!alive) return;
        setProjects(p);
        setFormulas(f);
      })
      .catch((e) => {
        if (!alive) return;
        setProjects([]);
        flash(`Couldn't open the workshop: ${e.message}`, 'error');
      });
    return () => {
      alive = false;
      timers.current.forEach(clearTimeout);
    };
  }, [store]);

  useEffect(() => {
    if (!message) return undefined;
    const t = setTimeout(() => setMessage(null), 4500);
    return () => clearTimeout(t);
  }, [message]);

  /** Destello y runas sobre los proyectos que acaban de terminarse. */
  const celebrate = useCallback((ids) => {
    if (!ids.length) return;
    setCelebrating((s) => new Set([...s, ...ids]));
    timers.current.push(
      setTimeout(() => setCelebrating((s) => new Set([...s].filter((id) => !ids.includes(id)))), prefersReducedMotion() ? 1200 : 2400),
    );
  }, []);

  const knownSpells = useMemo(() => (sheet?.spells?.list ?? []).map((s) => s.name), [sheet]);
  const tool = useMemo(() => enchanterTool(actorJson), [actorJson]);
  const purse = purseInGold(sheet?.inventory?.currency);
  const grouped = useMemo(() => Object.fromEntries(SECTIONS.map(([key]) => [key, (projects ?? []).filter((p) => p.status === key)])), [projects]);
  const activeCount = (projects ?? []).filter(isActive).length;
  const owed = (projects ?? []).filter((p) => p.status !== 'abandoned').reduce((sum, p) => sum + Math.max(0, p.goldTotal - p.goldPaid), 0);

  const replace = (saved) => setProjects((list) => list.map((p) => (p.id === saved.id ? saved : p)));

  const saveProject = async (data) => {
    if (dialog?.project) {
      const saved = await store.updateProject(dialog.project.id, data);
      replace(saved);
      if (saved.status === 'done' && dialog.project.status !== 'done') celebrate([saved.id]);
      flash('Project updated.');
    } else {
      const saved = await store.createProject(data);
      setProjects((list) => [saved, ...list]);
      flash(`${saved.name} is on the bench.`);
    }
    setDialog(null);
  };

  const updateProject = async (project, patch) => {
    try {
      const saved = await store.updateProject(project.id, patch);
      replace(saved);
      if (saved.status === 'done' && project.status !== 'done') {
        celebrate([saved.id]);
        flash(`${saved.name} is finished!`, 'ok');
      }
    } catch (e) {
      flash(`Couldn't save: ${e.message}`, 'error');
    }
  };

  const deleteProject = async (project) => {
    if (!window.confirm(`Delete the project "${project.name}"?`)) return;
    try {
      await store.deleteProject(project.id);
      setProjects((list) => list.filter((p) => p.id !== project.id));
    } catch (e) {
      flash(`Couldn't delete: ${e.message}`, 'error');
    }
  };

  const applySkip = async (allocation, total) => {
    const before = new Map(projects.map((p) => [p.id, p.status]));
    const updated = await store.applyTimeskip(allocation);
    setProjects(updated);
    setDialog(null);
    const finished = updated.filter((p) => p.status === 'done' && before.get(p.id) !== 'done');
    celebrate(finished.map((p) => p.id));
    const used = Object.values(allocation).reduce((a, b) => a + b, 0);
    flash(
      finished.length
        ? `${used} days of work. Finished: ${finished.map((p) => p.name).join(', ')}!`
        : `${used} of ${total} days spent at the bench.`,
      finished.length ? 'ok' : 'info',
    );
  };

  // Acciones que salen del ritual del taller 3D: las mismas llamadas al store que los botones de esta pestaña
  const runRitual = async (actions) => {
    let created = null;
    let finished = [];
    for (const action of actions) {
      if (action.type === 'applyTimeskip') {
        const before = new Map((projects ?? []).map((p) => [p.id, p.status]));
        const updated = await store.applyTimeskip(action.allocation);
        setProjects(updated);
        finished = updated.filter((p) => p.status === 'done' && before.get(p.id) !== 'done');
        continue;
      }
      if (action.type === 'createProject') {
        created = await store.createProject(action.data);
        setProjects((list) => [created, ...(list ?? [])]);
      } else if (action.type === 'updateProject') {
        const id = action.id === CREATED ? created?.id : action.id;
        if (!id) continue;
        const saved = await store.updateProject(id, action.patch);
        setProjects((list) => (list ?? []).map((p) => (p.id === saved.id ? saved : p)));
        if (action.id === CREATED) created = saved;
      }
    }
    return { created, finished };
  };

  const createFormula = async (data) => {
    const saved = await store.createFormula(data);
    setFormulas((list) => [...list, saved]);
  };
  const updateFormula = async (formula, data) => {
    const saved = await store.updateFormula(formula.id, data);
    setFormulas((list) => list.map((f) => (f.id === saved.id ? saved : f)));
  };
  const deleteFormula = async (formula) => {
    try {
      await store.deleteFormula(formula.id);
      setFormulas((list) => list.filter((f) => f.id !== formula.id));
    } catch (e) {
      flash(`Couldn't delete: ${e.message}`, 'error');
    }
  };

  return (
    <div className="tab-panel wk">
      <header className="wk-head">
        <div className="wk-head__title">
          <h3 className="wk-head__name">Enchanter's Workshop</h3>
          <p className="wk-head__meta">
            {tool ? tool.name : TOOL.name} · Intelligence
            {!tool && ' · not on this sheet'}
          </p>
        </div>
        <dl className="wk-ledger">
          <div>
            <dt>Purse</dt>
            <dd>{formatGold(purse)}</dd>
          </div>
          <div>
            <dt>Still to pay</dt>
            <dd className={owed > purse ? 'is-short' : ''}>{formatGold(owed)}</dd>
          </div>
          <div>
            <dt>On the bench</dt>
            <dd>{activeCount}</dd>
          </div>
        </dl>
        {can3d && (
          <button ref={open3dRef} type="button" className="wk-btn wk-btn--primary wk-head__enter" onClick={() => setOpen3d(true)}>
            Enter the workshop
          </button>
        )}
      </header>
      {open3d && (
        <Suspense
          fallback={
            <div className="ws3d-opening" role="status">
              Lighting the candles…
            </div>
          }
        >
          <WorkshopPanel
            ctx={{ sheet, actorJson, characterId, projects: projects ?? [], formulas, knownSpells, purse, run: runRitual, sounds: !!prefs.sounds, quick: !!prefs.quick }}
            onClose={close3d}
            onFail={fail3d}
          />
        </Suspense>
      )}

      <div className="wk-toolbar">
        <div className="wk-switch" role="tablist" aria-label="Workshop view">
          <button role="tab" aria-selected={view === 'projects'} className={view === 'projects' ? 'is-active' : ''} onClick={() => setView('projects')}>
            Projects
          </button>
          <button role="tab" aria-selected={view === 'book'} className={view === 'book' ? 'is-active' : ''} onClick={() => setView('book')}>
            Formula book
          </button>
        </div>
        {view === 'projects' && (
          <div className="wk-toolbar__actions">
            <button className="wk-btn" onClick={() => setDialog({ type: 'skip' })} disabled={!activeCount}>
              Time skip
            </button>
            <button className="wk-btn wk-btn--gold" onClick={() => setDialog({ type: 'project' })}>
              + New project
            </button>
          </div>
        )}
      </div>

      {view === 'book' ? (
        <FormulaBook formulas={formulas} onCreate={createFormula} onUpdate={updateFormula} onDelete={deleteFormula} />
      ) : projects === null ? (
        <p className="wk-empty">Lighting the lamps…</p>
      ) : projects.length ? (
        SECTIONS.map(([key, label]) =>
          grouped[key].length ? (
            <section key={key} className={`wk-section wk-section--${key}`}>
              <h4 className="section-title">
                {label} <span className="section-title__note">{grouped[key].length}</span>
              </h4>
              <div className="wk-grid">
                {grouped[key].map((p) => (
                  <ProjectCard
                    key={p.id}
                    project={p}
                    knownSpells={knownSpells}
                    celebrating={celebrating.has(p.id)}
                    onEdit={(project) => setDialog({ type: 'project', project })}
                    onUpdate={(patch) => updateProject(p, patch)}
                    onDelete={deleteProject}
                    onExport={(project) => setDialog({ type: 'export', project })}
                  />
                ))}
              </div>
            </section>
          ) : null,
        )
      ) : (
        <div className="wk-blank">
          <p>The bench is empty.</p>
          <p className="wk-hint">Pick an item you already own and give it a little magic.</p>
          <button className="wk-btn wk-btn--gold" onClick={() => setDialog({ type: 'project' })}>
            + New project
          </button>
        </div>
      )}

      {message && (
        <p className={`wk-message wk-message--${message.kind}`} role="status" key={message.at}>
          {message.text}
        </p>
      )}

      {/* Los diálogos van a <body>: dentro de la pestaña, su animación (transform) encerraría el fondo fijo. */}
      {dialog?.type === 'project' &&
        createPortal(
        <ProjectDialog
          sheet={sheet}
          actorJson={actorJson}
          characterId={characterId}
          formulas={formulas}
          project={dialog.project}
          onSave={saveProject}
          onClose={() => setDialog(null)}
        />,
          document.body,
        )}
      {dialog?.type === 'skip' && createPortal(<TimeskipDialog projects={projects ?? []} onApply={applySkip} onClose={() => setDialog(null)} />, document.body)}
      {dialog?.type === 'export' && createPortal(<ExportDialog project={dialog.project} enchanter={sheet?.name} onClose={() => setDialog(null)} />, document.body)}
    </div>
  );
}
