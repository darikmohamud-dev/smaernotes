const NOTE_STORAGE_KEY = 'smartnote.notes.v1';
const THEME_STORAGE_KEY = 'smartnote.theme.v1';
const DRAFT_STORAGE_KEY = 'smartnote.draft.v1';

export function loadNotes() {
  const raw = localStorage.getItem(NOTE_STORAGE_KEY);
  if (!raw) {
    return [];
  }

  try {
    const notes = JSON.parse(raw);
    return Array.isArray(notes) ? notes : [];
  } catch (error) {
    console.warn('Unable to parse stored notes:', error);
    return [];
  }
}

export function saveNotes(notes) {
  localStorage.setItem(NOTE_STORAGE_KEY, JSON.stringify(notes));
}

export function loadTheme() {
  return localStorage.getItem(THEME_STORAGE_KEY) || 'light';
}

export function saveTheme(theme) {
  localStorage.setItem(THEME_STORAGE_KEY, theme);
}

export function loadDraft() {
  const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
  if (!raw) return null;

  try {
    return JSON.parse(raw);
  } catch (err) {
    console.warn('Unable to parse draft data:', err);
    return null;
  }
}

export function saveDraft(draft) {
  if (!draft) {
    localStorage.removeItem(DRAFT_STORAGE_KEY);
    return;
  }

  localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
}
