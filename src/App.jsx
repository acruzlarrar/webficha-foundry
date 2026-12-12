import { useCallback, useEffect, useMemo, useState } from 'react';
import TopBar from './components/TopBar.jsx';
import Sheet from './components/Sheet.jsx';
import { Icon, Divider } from './components/Icons.jsx';
import { derive } from './lib/foundry/derive.js';
import { normalize } from './lib/foundry/normalize.js';
import { storage } from './lib/app/storage.js';
import { resizeImage } from './lib/app/image.js';
import { DiceProvider } from './components/dice/DiceProvider.jsx';

const BASE = import.meta.env.BASE_URL;

async function loadPresets() {
  try {
    const res = await fetch(`${BASE}characters/index.json`, { cache: 'no-cache' });
    if (!res.ok) return [];
    const paths = await res.json();
    const results = await Promise.allSettled(
      paths.map(async (path) => {
        const r = await fetch(`${BASE}${path.replace(/^\//, '')}`, { cache: 'no-cache' });
        const json = await r.json();
        const actor = normalize(json);
        return { id: actor.id, name: actor.name, json, exportedAt: actor.exportedAt, source: 'preset' };
      }),
    );
    return results.filter((r) => r.status === 'fulfilled').map((r) => r.value);
  } catch {
    return [];
  }
}

function useTheme(theme) {
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'auto') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', theme);
  }, [theme]);
}

export default function App() {
  const [presets, setPresets] = useState([]);
  const [library, setLibrary] = useState(() => storage.library());
  const [currentId, setCurrentId] = useState(() => storage.lastId());
  const [settings, setSettings] = useState(() => storage.settings());
  const [toggles, setToggles] = useState([]);
  const [portrait, setPortrait] = useState(null);
  const [notice, setNotice] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(true);

  useTheme(settings.theme);

  useEffect(() => {
    loadPresets().then((list) => {
      setPresets(list);
      setLoading(false);
    });
  }, []);

  // Una ficha subida con el mismo id que una precargada la sustituye si es más reciente.
  const entries = useMemo(() => {
    const map = new Map();
    for (const p of presets) map.set(p.id, p);
    for (const [id, entry] of Object.entries(library)) {
      const preset = map.get(id);
      const uploaded = { id, name: entry.name, json: entry.json, exportedAt: entry.exportedAt, source: 'upload' };
      if (!preset) map.set(id, uploaded);
      else if ((entry.exportedAt ?? 0) >= (preset.exportedAt ?? 0)) map.set(id, { ...uploaded, source: 'preset', overridden: true });
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'es'));
  }, [presets, library]);

  const current = entries.find((e) => e.id === currentId) ?? entries[0] ?? null;

  useEffect(() => {
    if (!current) return;
    storage.saveLastId(current.id);
    setToggles(storage.toggles(current.id));
    setPortrait(storage.portrait(current.id));
  }, [current?.id]);

  const { sheet, error } = useMemo(() => {
    if (!current) return { sheet: null, error: null };
    try {
      return { sheet: derive(current.json, { activeToggles: toggles, houseCrit: settings.houseCrit }), error: null };
    } catch (e) {
      return { sheet: null, error: e.message };
    }
  }, [current, toggles, settings.houseCrit]);

  const flash = useCallback((text, kind = 'info') => {
    setNotice({ text, kind, at: Date.now() });
  }, []);

  useEffect(() => {
    if (!notice) return undefined;
    const t = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(t);
  }, [notice]);

  const handleFiles = useCallback(
    async (files) => {
      const next = { ...storage.library() };
      let lastId = null;
      const errors = [];
      for (const file of files) {
        try {
          const text = await file.text();
          const actor = normalize(text);
          next[actor.id] = { name: actor.name, json: JSON.parse(text), exportedAt: actor.exportedAt, addedAt: Date.now() };
          lastId = actor.id;
        } catch (e) {
          errors.push(`${file.name}: ${e.message}`);
        }
      }
      if (lastId) {
        if (!storage.saveLibrary(next)) {
          flash('Not enough browser storage to save this sheet. Delete one you no longer use.', 'error');
        } else {
          setLibrary(next);
          setCurrentId(lastId);
          flash(`Loaded ${next[lastId].name}.`);
        }
      }
      if (errors.length) flash(errors.join(' · '), 'error');
    },
    [flash],
  );

  const handleDelete = (id) => {
    const next = { ...storage.library() };
    delete next[id];
    storage.saveLibrary(next);
    setLibrary(next);
    if (!presets.some((p) => p.id === id)) {
      storage.saveToggles(id, []);
      storage.savePortrait(id, null);
      storage.saveNotes(id, null);
      setCurrentId(null);
    }
  };

  const handleToggle = (id) => {
    const next = toggles.includes(id) ? toggles.filter((t) => t !== id) : [...toggles, id];
    setToggles(next);
    storage.saveToggles(current.id, next);
  };

  const handlePortrait = async (file) => {
    if (!file) {
      storage.savePortrait(current.id, null);
      setPortrait(null);
      return;
    }
    try {
      const dataUrl = await resizeImage(file, 400);
      if (!storage.savePortrait(current.id, dataUrl)) throw new Error('Not enough storage to save the portrait.');
      setPortrait(dataUrl);
    } catch (e) {
      flash(e.message, 'error');
    }
  };

  const handleSettings = (s) => {
    setSettings(s);
    storage.saveSettings(s);
  };

  useEffect(() => {
    let depth = 0;
    const hasFiles = (e) => [...(e.dataTransfer?.types ?? [])].includes('Files');
    const enter = (e) => {
      if (!hasFiles(e)) return;
      depth++;
      setDragging(true);
    };
    const leave = () => {
      depth = Math.max(0, depth - 1);
      if (!depth) setDragging(false);
    };
    const over = (e) => hasFiles(e) && e.preventDefault();
    const drop = (e) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth = 0;
      setDragging(false);
      const files = [...e.dataTransfer.files].filter((f) => f.name.endsWith('.json') || f.type === 'application/json');
      if (files.length) handleFiles(files);
      else flash('Drop a .json file exported from Foundry.', 'error');
    };
    window.addEventListener('dragenter', enter);
    window.addEventListener('dragleave', leave);
    window.addEventListener('dragover', over);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragenter', enter);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('dragover', over);
      window.removeEventListener('drop', drop);
    };
  }, [handleFiles, flash]);

  return (
    <DiceProvider enabled3D={settings.dice3d} onToggle3D={(on) => handleSettings({ ...settings, dice3d: on })}>
      <TopBar
        entries={entries}
        currentId={current?.id}
        onSelect={setCurrentId}
        onUpload={handleFiles}
        onDelete={handleDelete}
        settings={settings}
        onSettings={handleSettings}
      />

      {sheet && <Sheet key={sheet.id} sheet={sheet} portrait={portrait} onPortrait={handlePortrait} onToggle={handleToggle} />}

      {error && (
        <div className="empty-state card">
          <h2>Couldn't display this sheet</h2>
          <p>{error}</p>
        </div>
      )}

      {!sheet && !error && !loading && (
        <div className="empty-state card">
          <Icon name="d20" size={48} className="empty-state__icon" />
          <h2>No character loaded</h2>
          <Divider />
          <p>
            In Foundry, right-click your character in the Actors tab and choose <strong>Export Data</strong>.
            Then drop the <code>.json</code> file here or press <strong>Load</strong>.
          </p>
        </div>
      )}

      {dragging && (
        <div className="dropzone">
          <div className="dropzone__inner">
            <Icon name="upload" size={40} />
            <p>Drop your Foundry .json</p>
          </div>
        </div>
      )}

      {notice && (
        <div key={notice.at} className={`toast toast--${notice.kind}`} role="status">
          {notice.text}
        </div>
      )}

      <footer className="footer">
        Read-only viewer for Foundry VTT · dnd5e character sheets. Nothing here is saved back to Foundry.
        {sheet?.versions?.system && ` Exported with dnd5e ${sheet.versions.system}.`}
        <br />
        D&amp;D-style fonts by Solbera,{' '}
        <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">
          CC BY-SA 4.0
        </a>
        .
      </footer>
    </DiceProvider>
  );
}
