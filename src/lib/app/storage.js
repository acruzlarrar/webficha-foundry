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
  settings: () => ({ theme: 'auto', houseCrit: true, dice3d: true, notesVisible: true, ...read('settings', {}) }),
  saveSettings: (s) => write('settings', s),
  toggles: (id) => read(`toggles:${id}`, []),
  saveToggles: (id, list) => write(`toggles:${id}`, list.length ? list : null),
  portrait: (id) => read(`portrait:${id}`, null),
  savePortrait: (id, dataUrl) => write(`portrait:${id}`, dataUrl),
  notes: (id) => read(`notes:${id}`, {}),
  saveNotes: (id, data) => write(`notes:${id}`, data),
  cloudCache: (profile) => read(`cloud:${profile}`, null),
  saveCloudCache: (profile, entries) => write(`cloud:${profile}`, entries),
  profile: () => read('profile', null),
  saveProfile: (id) => write('profile', id),
  lastId: () => read('last', null),
  saveLastId: (id) => write('last', id),
};
