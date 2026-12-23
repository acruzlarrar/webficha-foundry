// Dónde viven los proyectos y el libro de fórmulas: en Supabase (perfil con permiso) o en este navegador.
import { newEntryId } from '../app/library.js';
import { applyTimeskip } from './projects.js';

/** En Supabase. `onError` decide qué hacer con un AccessError o FeatureError antes de relanzarlo. */
export function cloudWorkshop(api, auth, onError = () => {}) {
  const guard = (e) => {
    onError(e);
    throw e;
  };
  const wrap = (fn) => (...args) => fn(auth, ...args).catch(guard);
  return {
    where: 'profile',
    listProjects: wrap(api.listEnchantProjects),
    createProject: wrap(api.createEnchantProject),
    updateProject: wrap(api.updateEnchantProject),
    deleteProject: wrap(api.deleteEnchantProject),
    applyTimeskip: wrap(api.applyTimeskipRemote),
    listFormulas: wrap(api.listEnchantFormulas),
    createFormula: wrap(api.createEnchantFormula),
    updateFormula: wrap(api.updateEnchantFormula),
    deleteFormula: wrap(api.deleteEnchantFormula),
  };
}

/** En este navegador (modo sin Supabase). `storage.workshop()` → { projects, formulas }. */
export function localWorkshop(storage) {
  const read = () => ({ projects: [], formulas: [], ...storage.workshop() });
  const write = (data) => {
    if (!storage.saveWorkshop(data)) throw new Error('Not enough browser storage to keep the workshop.');
  };
  const now = () => Date.now();
  const update = (key, id, patch) => {
    const data = read();
    let saved = null;
    data[key] = data[key].map((x) => (x.id === id ? (saved = { ...x, ...patch, updatedAt: now() }) : x));
    if (!saved) throw new Error('That item no longer exists. Reload the page.');
    write(data);
    return saved;
  };
  return {
    where: 'browser',
    listProjects: async () => read().projects,
    createProject: async (project) => {
      const data = read();
      const saved = { ...project, id: newEntryId(), createdAt: now(), updatedAt: now() };
      write({ ...data, projects: [saved, ...data.projects] });
      return saved;
    },
    updateProject: async (id, patch) => {
      const next = { ...patch };
      if (patch.status === 'done') next.finishedAt = read().projects.find((p) => p.id === id)?.finishedAt ?? now();
      else if (patch.status) next.finishedAt = null;
      return update('projects', id, next);
    },
    deleteProject: async (id) => {
      const data = read();
      write({ ...data, projects: data.projects.filter((p) => p.id !== id) });
    },
    applyTimeskip: async (allocation) => {
      const data = read();
      const { projects } = applyTimeskip(data.projects, allocation);
      write({ ...data, projects });
      return projects;
    },
    listFormulas: async () => read().formulas,
    createFormula: async (formula) => {
      const data = read();
      const saved = { ...formula, id: newEntryId(), createdAt: now() };
      write({ ...data, formulas: [...data.formulas, saved] });
      return saved;
    },
    updateFormula: async (id, patch) => update('formulas', id, patch),
    deleteFormula: async (id) => {
      const data = read();
      write({ ...data, formulas: data.formulas.filter((f) => f.id !== id) });
    },
  };
}
