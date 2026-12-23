const PREFIX = 'fichas:';

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw == null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    if (value == null) localStorage.removeItem(PREFIX + key);
    else localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export const storage = {
  library: () => read('library', {}),
  saveLibrary: (lib) => write('library', lib),
  settings: () => ({ theme: 'auto', houseCrit: true, dice3d: true, notesVisible: true, bgArt: true, tarot: false, cards3d: true, enchanting: false, skins: false, themeEffects: true, cursorTrail: true, ambient: true, ...read('settings', {}) }),
  saveSettings: (s) => write('settings', s),
  toggles: (id) => read(`toggles:${id}`, []),
  saveToggles: (id, list) => write(`toggles:${id}`, list.length ? list : null),
  portrait: (id) => read(`portrait:${id}`, null),
  // Tema visual de la ficha en el modo solo navegador: { skin, variant, dice }.
  appearance: (id) => read(`appearance:${id}`, {}),
  saveAppearance: (id, value) => write(`appearance:${id}`, value && Object.keys(value).length ? value : null),
  savePortrait: (id, dataUrl) => write(`portrait:${id}`, dataUrl),
  notes: (id) => read(`notes:${id}`, {}),
  saveNotes: (id, data) => write(`notes:${id}`, data),
  cloudCache: (profile) => read(`cloud:${profile}`, null),
  saveCloudCache: (profile, entries) => write(`cloud:${profile}`, entries),
  // { id, code }. Antes se guardaba solo el nombre: se conserva y se pide el código del grupo.
  profile: () => {
    const saved = read('profile', null);
    if (!saved) return null;
    return typeof saved === 'string' ? { id: saved, code: null } : { id: saved.id, code: saved.code ?? null };
  },
  saveProfile: (profile) => write('profile', profile),
  // Funciones extra del perfil (copia para cuando no hay conexión).
  features: (profile) => read(`features:${profile}`, []),
  saveFeatures: (profile, list) => write(`features:${profile}`, list),
  // Historial de la baraja en el modo solo navegador.
  readings: () => read('tarot:readings', []),
  saveReadings: (list) => write('tarot:readings', list),
  // Taller de encantamiento en el modo solo navegador: { projects, formulas }.
  workshop: () => read('enchant:workshop', { projects: [], formulas: [] }),
  saveWorkshop: (data) => write('enchant:workshop', data),
  // Grimorio: conjuros pendientes de copiar, por ficha (comodidad de este dispositivo).
  pendingCopies: (id) => read(`grimoire:pending:${id}`, []),
  savePendingCopies: (id, list) => write(`grimoire:pending:${id}`, list.length ? list : null),
  lastId: () => read('last', null),
  saveLastId: (id) => write('last', id),
};
