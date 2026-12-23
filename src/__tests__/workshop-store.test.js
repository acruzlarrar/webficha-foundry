import { describe, it, expect, vi } from 'vitest';
import { localWorkshop, cloudWorkshop } from '../lib/enchant/store.js';

function memoryStorage() {
  let data = { projects: [], formulas: [] };
  return { workshop: () => data, saveWorkshop: (next) => ((data = next), true) };
}

describe('taller en el navegador', () => {
  it('crea, actualiza, reparte días y borra proyectos', async () => {
    const store = localWorkshop(memoryStorage());
    const a = await store.createProject({ name: 'A', daysTotal: 10, daysDone: 0, status: 'planned' });
    const b = await store.createProject({ name: 'B', daysTotal: 3, daysDone: 0, status: 'planned' });
    expect((await store.listProjects()).map((p) => p.name)).toEqual(['B', 'A']);

    const after = await store.applyTimeskip({ [a.id]: 4, [b.id]: 9 });
    const byId = Object.fromEntries(after.map((p) => [p.id, p]));
    expect(byId[a.id]).toMatchObject({ daysDone: 4, status: 'in_progress' });
    expect(byId[b.id]).toMatchObject({ daysDone: 3, status: 'done' });
    expect(byId[b.id].finishedAt).toBeTruthy();

    const abandoned = await store.updateProject(a.id, { status: 'abandoned' });
    expect(abandoned.finishedAt).toBeNull();
    await store.deleteProject(b.id);
    expect((await store.listProjects()).map((p) => p.id)).toEqual([a.id]);
  });

  it('el libro de fórmulas', async () => {
    const store = localWorkshop(memoryStorage());
    const f = await store.createFormula({ kind: 'minor_property', name: 'Glows faintly', description: '' });
    await store.updateFormula(f.id, { description: 'Dim light in 5 ft.' });
    expect((await store.listFormulas())[0]).toMatchObject({ name: 'Glows faintly', description: 'Dim light in 5 ft.' });
    await store.deleteFormula(f.id);
    expect(await store.listFormulas()).toEqual([]);
  });
});

describe('taller en la nube', () => {
  it('pasa el perfil a cada llamada y avisa de los errores antes de relanzarlos', async () => {
    const denied = new Error('feature_denied');
    const api = {
      listEnchantProjects: vi.fn().mockResolvedValue([{ id: 'p1' }]),
      createEnchantProject: vi.fn().mockRejectedValue(denied),
    };
    const onError = vi.fn();
    const store = cloudWorkshop(api, { id: 'x', code: 'y' }, onError);
    expect(await store.listProjects()).toEqual([{ id: 'p1' }]);
    expect(api.listEnchantProjects).toHaveBeenCalledWith({ id: 'x', code: 'y' });
    await expect(store.createProject({ name: 'A' })).rejects.toBe(denied);
    expect(onError).toHaveBeenCalledWith(denied);
  });
});
