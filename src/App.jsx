import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import TopBar from './components/TopBar.jsx';
import Sheet from './components/Sheet.jsx';
import Account from './components/Account.jsx';
import Landing from './components/Landing.jsx';
import LoadDialog from './components/LoadDialog.jsx';
import { Icon, Divider } from './components/Icons.jsx';
import { derive } from './lib/foundry/derive.js';
import { normalize } from './lib/foundry/normalize.js';
import { storage } from './lib/app/storage.js';
import { resizeImage } from './lib/app/image.js';
import { supabase } from './lib/app/supabase.js';
import * as cloudApi from './lib/app/cloud.js';
import { newEntryId, sortEntries, sameCharacter } from './lib/app/library.js';
import { cloudReadings, localReadings } from './lib/tarot/history.js';
import { cloudWorkshop, localWorkshop } from './lib/enchant/store.js';
import { interpretAvailable, streamInterpretation } from './lib/tarot/interpret.js';
import { DiceProvider } from './components/dice/DiceProvider.jsx';
import DeckLauncher from './components/tarot/DeckLauncher.jsx';
import { useTheme, useBackgroundArt, useSkin, usePauseWhenHidden } from './lib/app/appearance.js';
import { themeById, diceColorFor } from './lib/app/themes.js';
import ThemeEffects from './components/themes/ThemeEffects.jsx';

// El selector de temas solo se descarga al abrirlo.
const ThemePicker = lazy(() => import('./components/themes/ThemePicker.jsx'));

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
        return { id: actor.id, foundryId: actor.id, name: actor.name, json, exportedAt: actor.exportedAt, source: 'preset' };
      }),
    );
    return results.filter((r) => r.status === 'fulfilled').map((r) => r.value);
  } catch {
    return [];
  }
}

const localEntries = (library) =>
  Object.entries(library).map(([id, e]) => ({
    id,
    foundryId: e.foundryId ?? id, // las fichas antiguas se guardaban con el id de Foundry como clave
    name: e.name,
    json: e.json,
    exportedAt: e.exportedAt,
    source: 'upload',
  }));

// Una ficha propia guardada con el id de una precargada (formato antiguo) la sustituye si es más reciente.
function mergeEntries(presets, personal) {
  const map = new Map(presets.map((p) => [p.id, p]));
  for (const entry of personal) {
    const preset = map.get(entry.id);
    if (!preset) map.set(entry.id, entry);
    else if ((entry.exportedAt ?? 0) >= (preset.exportedAt ?? 0)) map.set(entry.id, { ...entry, source: 'preset', overridden: true });
  }
  return sortEntries([...map.values()]);
}

export default function App() {
  // Perfil del dispositivo: { id, code }. Sin código (o con uno que ya no vale) se vuelve al inicio.
  const [profile, setProfile] = useState(() => (supabase ? storage.profile() : null));
  const cloud = !!supabase && !!profile?.code;
  const [accessNotice, setAccessNotice] = useState(null);
  const [presets, setPresets] = useState([]);
  const [library, setLibrary] = useState(() => storage.library());
  const [cloudEntries, setCloudEntries] = useState([]);
  const [offline, setOffline] = useState(false);
  const [currentId, setCurrentId] = useState(() => storage.lastId());
  const [settings, setSettings] = useState(() => storage.settings());
  const [localToggles, setLocalToggles] = useState([]);
  const [localPortrait, setLocalPortrait] = useState(null);
  const [localAppearance, setLocalAppearance] = useState({});
  const [previewAppearance, setPreviewAppearance] = useState(null); // al pasar el ratón por el selector de temas
  const [themesOpen, setThemesOpen] = useState(false);
  const [notice, setNotice] = useState(null);
  const [pending, setPending] = useState([]); // JSON cargados que esperan nombre en el diálogo
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(true);
  const [features, setFeatures] = useState([]); // funciones extra del perfil, p. ej. ['tarot']
  const [interpretReady, setInterpretReady] = useState(false); // ¿hay función de Vercel para interpretar?

  useTheme(settings.theme);
  useBackgroundArt(settings.bgArt);
  usePauseWhenHidden();

  const flash = useCallback((text, kind = 'info') => {
    setNotice({ text, kind, at: Date.now() });
  }, []);

  // Si Supabase dice que el código ya no vale, se olvida en este dispositivo y se vuelve al inicio.
  const lockOut = useCallback((e) => {
    if (!cloudApi.isAccessError(e)) return false;
    setProfile((p) => {
      const next = p ? { id: p.id, code: null } : null;
      storage.saveProfile(next);
      return next;
    });
    setAccessNotice('The party code changed. Ask your DM for the new one.');
    return true;
  }, []);

  useEffect(() => {
    if (!notice) return undefined;
    const t = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(t);
  }, [notice]);

  useEffect(() => {
    loadPresets().then((list) => {
      setPresets(list);
      setLoading(false);
    });
  }, []);

  const reloadCloud = useCallback(async () => {
    if (!cloud) return;
    try {
      const { entries, offline: off } = await cloudApi.listCharacters(profile);
      setCloudEntries(entries);
      setOffline(off);
    } catch (e) {
      if (!lockOut(e)) flash(`Couldn't load your sheets: ${e.message}`, 'error');
    }
  }, [cloud, profile, flash, lockOut]);

  useEffect(() => {
    if (cloud) reloadCloud();
    else setCloudEntries([]);
  }, [cloud, reloadCloud]);

  // Funciones extra del perfil (la baraja, de momento). Sin conexión se usa la última copia del dispositivo.
  useEffect(() => {
    if (!cloud) {
      setFeatures([]);
      return undefined;
    }
    let alive = true;
    setFeatures(storage.features(profile.id));
    cloudApi
      .myFeatures(profile)
      .then((list) => {
        if (!alive) return;
        storage.saveFeatures(profile.id, list);
        setFeatures(list);
      })
      .catch((e) => lockOut(e));
    return () => {
      alive = false;
    };
  }, [cloud, profile, lockOut]);

  // La baraja: con Supabase, solo si el perfil tiene el permiso 'tarot'; sin Supabase, con el interruptor de ajustes.
  const hasTarot = supabase ? features.includes('tarot') : !!settings.tarot;

  // La interpretación (función de Vercel) necesita el perfil y el código: solo con Supabase.
  useEffect(() => {
    if (!cloud || !hasTarot) {
      setInterpretReady(false);
      return undefined;
    }
    let alive = true;
    interpretAvailable().then((ok) => alive && setInterpretReady(ok));
    return () => {
      alive = false;
    };
  }, [cloud, hasTarot]);

  const interpreter = useMemo(() => {
    if (!interpretReady || !cloud) return null;
    return {
      run: (record, onText, signal) =>
        streamInterpretation({ auth: profile, record, onText, signal }).catch((e) => {
          if (!lockOut(e) && cloudApi.isFeatureError(e)) setFeatures((list) => list.filter((f) => f !== 'tarot'));
          throw e;
        }),
    };
  }, [interpretReady, cloud, profile, lockOut]);

  // El taller: con Supabase, solo con el permiso 'enchanting'; sin Supabase, con el interruptor de ajustes.
  const hasEnchanting = supabase ? features.includes('enchanting') : !!settings.enchanting;

  const workshopStore = useMemo(() => {
    if (!hasEnchanting) return null;
    if (!cloud) return localWorkshop(storage);
    return cloudWorkshop(cloudApi, profile, (e) => {
      if (lockOut(e)) return;
      if (cloudApi.isFeatureError(e)) setFeatures((list) => list.filter((f) => f !== 'enchanting'));
    });
  }, [hasEnchanting, cloud, profile, lockOut]);

  const tarotStore = useMemo(() => {
    if (!hasTarot) return null;
    if (!cloud) return localReadings(storage);
    return cloudReadings(cloudApi, profile, (e) => {
      if (lockOut(e)) return;
      // feature_denied: se le ha quitado el permiso; se oculta la baraja sin echarle.
      if (cloudApi.isFeatureError(e)) setFeatures((list) => list.filter((f) => f !== 'tarot'));
    });
  }, [hasTarot, cloud, profile, lockOut]);

  const entries = useMemo(
    () => (cloud ? mergeEntries([], cloudEntries) : mergeEntries(presets, localEntries(library))),
    [presets, cloud, cloudEntries, library],
  );

  const current = entries.find((e) => e.id === currentId) ?? entries[0] ?? null;
  const inCloud = !!current?.rowId;

  // Lo que necesita la pestaña Workshop de la ficha actual: el almacén, la fila de la ficha y su JSON (para el objeto base).
  const workshopPrefs = useMemo(
    () => ({ enabled3d: settings.workshop3d !== false, sounds: !!settings.workshopSounds, quick: !!settings.quickEnchant }),
    [settings.workshop3d, settings.workshopSounds, settings.quickEnchant],
  );
  const workshop = useMemo(
    () => (workshopStore && current ? { store: workshopStore, characterId: current.rowId ?? null, actorJson: current.json, prefs: workshopPrefs } : null),
    [workshopStore, current?.rowId, current?.json, workshopPrefs],
  );

  useEffect(() => {
    if (!current) return;
    storage.saveLastId(current.id);
    setLocalToggles(storage.toggles(current.id));
    setLocalPortrait(storage.portrait(current.id));
    setLocalAppearance(storage.appearance(current.id));
  }, [current?.id]);

  const toggles = inCloud ? current.toggles : localToggles;
  const portrait = inCloud ? current.portrait : localPortrait;

  // Tema de la ficha (va con la ficha). Con "Character themes" apagado, todo se ve con el clásico.
  const appearance = (inCloud ? current.appearance : localAppearance) ?? {};
  const shownAppearance = previewAppearance ?? appearance;
  const activeTheme = themeById(settings.skins ? shownAppearance.skin : 'classic');
  useSkin({ enabled: !!settings.skins, skin: shownAppearance.skin, variant: shownAppearance.variant });

  const handleAppearance = useCallback(
    async (next) => {
      if (!current) return;
      if (current.rowId) {
        const rowId = current.rowId;
        setCloudEntries((list) => list.map((e) => (e.rowId === rowId ? { ...e, appearance: next } : e)));
        try {
          await cloudApi.updateAppearance(profile, rowId, next);
        } catch (e) {
          if (!lockOut(e)) flash(`Couldn't save the theme: ${e.message}`, 'error');
        }
      } else {
        storage.saveAppearance(current.id, next);
        setLocalAppearance(next);
      }
    },
    [current, profile, lockOut, flash],
  );

  const { sheet, error } = useMemo(() => {
    if (!current) return { sheet: null, error: null };
    try {
      return { sheet: derive(current.json, { activeToggles: toggles, houseCrit: settings.houseCrit }), error: null };
    } catch (e) {
      return { sheet: null, error: e.message };
    }
  }, [current?.json, toggles, settings.houseCrit]);

  const patchCloudEntry = (rowId, patch) =>
    setCloudEntries((list) => list.map((e) => (e.rowId === rowId ? { ...e, ...patch } : e)));

  const handleFiles = useCallback(
    async (files) => {
      const parsed = [];
      const errors = [];
      for (const file of files) {
        try {
          const text = await file.text();
          const actor = normalize(text);
          parsed.push({ foundryId: actor.id, name: actor.name, json: JSON.parse(text), exportedAt: actor.exportedAt });
        } catch (e) {
          errors.push(`${file.name}: ${e.message}`);
        }
      }
      if (parsed.length) setPending((queue) => [...queue, ...parsed.map((p) => ({ ...p, key: newEntryId() }))]);
      if (errors.length) flash(errors.join(' · '), 'error');
    },
    [flash],
  );

  // Guarda el primer JSON de la cola con el nombre elegido, como ficha nueva o sustituyendo a otra.
  // Solo sale de la cola si se guarda bien; si falla, lanza el error y el diálogo lo muestra para reintentar.
  const commitLoad = async ({ name, replaceId }) => {
    const item = pending[0];
    const done = () => setPending((queue) => queue.filter((p) => p.key !== item.key));
    const sheetData = { foundryId: item.foundryId, name, json: item.json, exportedAt: item.exportedAt };
    // Una ficha nueva de un personaje que ya tienes hereda el retrato y los estados de su versión más reciente.
    const twin = entries.filter((e) => e.foundryId === item.foundryId).sort((a, b) => (b.exportedAt ?? 0) - (a.exportedAt ?? 0))[0];
    if (cloud) {
      try {
        const saved = replaceId
          ? await cloudApi.replaceCharacter(profile, replaceId, sheetData)
          : await cloudApi.saveCharacter(profile, sheetData, { portrait: twin?.portrait ?? null, toggles: twin?.toggles ?? [] });
        // El tema también se hereda de la versión anterior del personaje.
        let entry = saved;
        if (!replaceId && twin?.appearance && Object.keys(twin.appearance).length) {
          entry = await cloudApi.updateAppearance(profile, saved.rowId, twin.appearance).catch(() => saved);
        }
        setCloudEntries((list) => [...list.filter((e) => e.id !== entry.id), entry]);
        setCurrentId(entry.id);
        done();
        flash(replaceId ? `Replaced with ${name}.` : `Saved ${name}.`);
      } catch (e) {
        if (lockOut(e)) return;
        throw e;
      }
      return;
    }
    const id = replaceId ?? newEntryId();
    const next = { ...storage.library(), [id]: { ...sheetData, addedAt: Date.now() } };
    if (!storage.saveLibrary(next)) throw new Error('Not enough browser storage to save this sheet. Delete one you no longer use.');
    if (!replaceId && twin) {
      storage.savePortrait(id, storage.portrait(twin.id));
      storage.saveAppearance(id, storage.appearance(twin.id));
      storage.saveToggles(id, storage.toggles(twin.id));
    }
    setLibrary(next);
    setCurrentId(id);
    done();
    flash(replaceId ? `Replaced with ${name}.` : `Loaded ${name}.`);
  };

  const handleRename = async (entry, name) => {
    if (name === entry.name) return;
    if (entry.rowId) {
      try {
        await cloudApi.updateCharacter(profile, entry.rowId, { name });
        patchCloudEntry(entry.rowId, { name });
      } catch (e) {
        if (!lockOut(e)) flash(`Couldn't rename: ${e.message}`, 'error');
      }
      return;
    }
    const next = { ...storage.library() };
    if (!next[entry.id]) return;
    next[entry.id] = { ...next[entry.id], name };
    storage.saveLibrary(next);
    setLibrary(next);
  };

  const handleDelete = async (entry) => {
    if (entry.rowId) {
      try {
        await cloudApi.deleteCharacter(profile, entry.rowId);
        setCloudEntries((list) => list.filter((e) => e.rowId !== entry.rowId));
      } catch (e) {
        if (!lockOut(e)) flash(`Couldn't delete: ${e.message}`, 'error');
        return;
      }
    } else {
      const next = { ...storage.library() };
      delete next[entry.id];
      storage.saveLibrary(next);
      setLibrary(next);
    }
    if (!presets.some((p) => p.id === entry.id)) {
      storage.saveToggles(entry.id, []);
      storage.savePortrait(entry.id, null);
      storage.saveAppearance(entry.id, null);
      storage.saveNotes(entry.id, null);
      setCurrentId(null);
    }
  };

  const handleToggle = (id) => {
    const next = toggles.includes(id) ? toggles.filter((t) => t !== id) : [...toggles, id];
    if (inCloud) {
      patchCloudEntry(current.rowId, { toggles: next });
      cloudApi.updateCharacter(profile, current.rowId, { toggles: next }).catch((e) => lockOut(e) || flash(e.message, 'error'));
    } else {
      setLocalToggles(next);
      storage.saveToggles(current.id, next);
    }
  };

  const handlePortrait = async (file) => {
    try {
      const dataUrl = file ? await resizeImage(file, 400) : null;
      if (inCloud) {
        await cloudApi.updateCharacter(profile, current.rowId, { portrait: dataUrl });
        patchCloudEntry(current.rowId, { portrait: dataUrl });
      } else {
        if (!storage.savePortrait(current.id, dataUrl)) throw new Error('Not enough storage to save the portrait.');
        setLocalPortrait(dataUrl);
      }
    } catch (e) {
      if (!lockOut(e)) flash(e.message, 'error');
    }
  };

  // Pasa al perfil las fichas que había en este navegador, con su retrato, estados y notas.
  const handleMigrate = async () => {
    const local = storage.library();
    const ids = Object.keys(local);
    let moved = 0;
    for (const id of ids) {
      const e = local[id];
      try {
        const saved = await cloudApi.saveCharacter(profile, { foundryId: e.foundryId ?? id, name: e.name, json: e.json, exportedAt: e.exportedAt });
        const patch = {};
        const p = storage.portrait(id);
        const t = storage.toggles(id);
        if (p) patch.portrait = p;
        if (t.length) patch.toggles = t;
        if (Object.keys(patch).length) await cloudApi.updateCharacter(profile, saved.rowId, patch);
        const look = storage.appearance(id);
        if (Object.keys(look).length) await cloudApi.updateAppearance(profile, saved.rowId, look);
        const notes = storage.notes(id);
        if (notes && (notes.notes || notes.todos?.length || notes.stickies?.length)) await cloudApi.saveNotes(profile, saved.rowId, notes);
        delete local[id];
        moved++;
      } catch (err) {
        if (!lockOut(err)) flash(`Couldn't move ${e.name}: ${err.message}`, 'error');
        break;
      }
    }
    storage.saveLibrary(local);
    setLibrary({ ...local });
    await reloadCloud();
    if (moved) flash(`Moved ${moved} sheet${moved === 1 ? '' : 's'} to your profile.`);
  };

  const notesStore = useMemo(() => {
    if (!current) return null;
    if (current.rowId) {
      const rowId = current.rowId;
      const guard = (e) => {
        lockOut(e);
        throw e;
      };
      return {
        key: rowId,
        where: 'profile',
        load: () => cloudApi.loadNotes(profile, rowId).catch(guard),
        save: (d) => cloudApi.saveNotes(profile, rowId, d).catch(guard),
      };
    }
    const id = current.id;
    return { key: id, where: 'browser', load: async () => storage.notes(id), save: async (d) => storage.saveNotes(id, d) };
  }, [current?.rowId, current?.id, profile, lockOut]);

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

  const enterProfile = (id, code) => {
    const next = { id, code };
    storage.saveProfile(next);
    setAccessNotice(null);
    if (id !== profile?.id) {
      setCloudEntries([]);
      setCurrentId(null);
    }
    setProfile(next);
  };

  if (supabase && !profile?.code) return <Landing onEnter={enterProfile} initialName={profile?.id} notice={accessNotice} />;

  return (
    <DiceProvider enabled3D={settings.dice3d} onToggle3D={(on) => handleSettings({ ...settings, dice3d: on })} diceColor={diceColorFor(!!settings.skins, shownAppearance)}>
      <TopBar
        entries={entries}
        currentId={current?.id}
        onSelect={setCurrentId}
        onUpload={handleFiles}
        onDelete={handleDelete}
        onRename={handleRename}
        settings={settings}
        onSettings={handleSettings}
        showTarotToggle={!supabase}
        showCards3dToggle={!!tarotStore}
        showWorkshopToggles={!!workshopStore}
        onOpenThemes={current ? () => setThemesOpen(true) : null}
        accountSlot={
          <Account
            profile={profile?.id}
            onSwitch={() => {
              storage.saveProfile(null);
              setProfile(null);
            }}
            localCount={cloud ? Object.keys(library).length : 0}
            onMigrate={handleMigrate}
            offline={offline}
          />
        }
      />

      {sheet && (
        <Sheet
          key={current.id}
          sheet={sheet}
          portrait={portrait}
          onPortrait={handlePortrait}
          onToggle={handleToggle}
          notesStore={notesStore}
          notesVisible={settings.notesVisible}
          onNotesVisible={(on) => handleSettings({ ...settings, notesVisible: on })}
          workshop={workshop}
        />
      )}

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

      <DeckLauncher store={tarotStore} cards3d={settings.cards3d !== false} interpreter={interpreter} />

      <ThemeEffects theme={activeTheme} variant={shownAppearance.variant} settings={settings} />

      {themesOpen && current && (
        <Suspense fallback={null}>
          <ThemePicker
            appearance={appearance}
            themeSetting={settings.theme}
            onChange={handleAppearance}
            onPreview={setPreviewAppearance}
            onClose={() => {
              setPreviewAppearance(null);
              setThemesOpen(false);
            }}
          />
        </Suspense>
      )}

      {pending[0] && (
        <LoadDialog
          key={pending[0].key}
          item={pending[0]}
          matches={sameCharacter(entries, pending[0].foundryId)}
          remaining={pending.length - 1}
          onConfirm={commitLoad}
          onCancel={() => setPending((queue) => queue.slice(1))}
        />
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
        . Workshop models by Quaternius and Kay Lousberg, sounds by Kenney (CC0).
      </footer>
    </DiceProvider>
  );
}
