// Core model and storage helpers
import { Note } from './modules/noteModel.js';
import { loadNotes, saveNotes, loadTheme, saveTheme, loadDraft, saveDraft } from './modules/storage.js';
import { UI } from './modules/ui.js';
import { exportNotesToPDF } from './modules/pdfExport.js';

const appState = {
  notes: [],
  filters: {
    search: '',
    category: 'all',
    sort: 'newest',
    pinnedOnly: false,
    remindersOnly: false,
  },
  remindersTriggered: new Set(),
};

const dom = {
  notesGrid: document.getElementById('notesGrid'),
  emptyState: document.getElementById('emptyState'),
  emptyStateTitle: document.getElementById('emptyStateTitle'),
  emptyStateText: document.getElementById('emptyStateText'),
  emptyStateBtn: document.getElementById('emptyStateBtn'),
  notesCount: document.getElementById('notesCount'),
  pinnedCount: document.getElementById('pinnedCount'),
  categoryCount: document.getElementById('categoryCount'),
  reminderCount: document.getElementById('reminderCount'),
  addNoteBtn: document.getElementById('addNoteBtn'),
  fabAddNote: document.getElementById('fabAddNote'),
  themeToggle: document.getElementById('themeToggle'),
  searchInput: document.getElementById('searchInput'),
  categoryFilter: document.getElementById('categoryFilter'),
  sortSelect: document.getElementById('sortSelect'),
  togglePinnedFilter: document.getElementById('togglePinnedFilter'),
  exportPdfBtn: document.getElementById('exportPdfBtn'),
  clearSearchBtn: document.getElementById('clearSearchBtn'),
  modalBackdrop: document.getElementById('modalBackdrop'),
  noteModal: document.getElementById('noteModal'),
  confirmModal: document.getElementById('confirmModal'),
  closeModalBtn: document.getElementById('closeModalBtn'),
  closeConfirmBtn: document.getElementById('closeConfirmBtn'),
  cancelDeleteBtn: document.getElementById('cancelDeleteBtn'),
  confirmDeleteBtn: document.getElementById('confirmDeleteBtn'),
  discardBtn: document.getElementById('discardBtn'),
  closeReadBtn: document.getElementById('closeReadBtn'),
  saveNoteBtn: document.getElementById('saveNoteBtn'),
  noteForm: document.getElementById('noteForm'),
  modalTitle: document.getElementById('modalTitle'),
  noteTitle: document.getElementById('noteTitle'),
  noteCategory: document.getElementById('noteCategory'),
  noteReminder: document.getElementById('noteReminder'),
  notePinned: document.getElementById('notePinned'),
  noteContent: document.getElementById('noteContent'),
  charCount: document.getElementById('charCount'),
  toastContainer: document.getElementById('toastContainer'),
};

const ui = new UI({
  ...dom,
  onReorder: handleReorder,
});

let draftTimer = null;

async function init() {
  const notesFromStorage = loadNotes();
  appState.notes = notesFromStorage.map(note => Note.fromData(note));
  applyTheme(loadTheme());
  ui.updateStats(appState.notes);
  ui.renderNotes(appState.notes, appState.filters);
  setupEventListeners();
  recoverDraft();
  startReminderWatcher();
}

function applyTheme(themeName) {
  const isDark = themeName === 'dark';
  document.body.classList.toggle('dark', isDark);
  saveTheme(themeName);
}

function setupEventListeners() {
  dom.addNoteBtn.addEventListener('click', () => openNoteModal());
  dom.fabAddNote.addEventListener('click', () => openNoteModal());
  dom.emptyStateBtn.addEventListener('click', handleEmptyStateAction);
  dom.themeToggle.addEventListener('click', toggleTheme);
  dom.searchInput.addEventListener('input', handleSearch);
  dom.categoryFilter.addEventListener('change', handleFilter);
  dom.sortSelect.addEventListener('change', handleSort);
  dom.togglePinnedFilter.addEventListener('click', togglePinnedFilter);
  dom.exportPdfBtn.addEventListener('click', handleExportPdf);
  dom.clearSearchBtn.addEventListener('click', clearAllFilters);
  dom.closeModalBtn.addEventListener('click', closeModal);
  dom.modalBackdrop.addEventListener('click', backdropClickHandler);
  dom.discardBtn.addEventListener('click', discardNote);
  dom.noteForm.addEventListener('submit', handleFormSubmit);
  dom.closeReadBtn.addEventListener('click', closeModal);
  dom.noteContent.addEventListener('input', handleDraftInput);
  dom.noteTitle.addEventListener('input', handleDraftInput);
  dom.noteCategory.addEventListener('change', handleDraftInput);
  dom.noteReminder.addEventListener('change', handleDraftInput);
  dom.notePinned.addEventListener('change', handleDraftInput);
  dom.notesGrid.addEventListener('click', handleNoteActions);
  dom.confirmDeleteBtn.addEventListener('click', confirmDelete);
  dom.cancelDeleteBtn.addEventListener('click', closeConfirm);
  dom.closeConfirmBtn.addEventListener('click', closeConfirm);

  document.querySelectorAll('[data-stat-action]').forEach(panel => {
    panel.addEventListener('click', handleStatPanelClick);
  });

  document.addEventListener('keydown', handleGlobalKeydown);
}

function handleStatPanelClick(event) {
  const action = event.currentTarget.dataset.statAction;

  switch (action) {
    case 'all':
      clearAllFilters();
      ui.showToast('Showing all notes.');
      break;
    case 'pinned':
      appState.filters.pinnedOnly = !appState.filters.pinnedOnly;
      appState.filters.remindersOnly = false;
      refreshUI();
      ui.showToast(appState.filters.pinnedOnly ? 'Showing pinned notes.' : 'Showing all notes.');
      break;
    case 'categories':
      appState.filters.category = 'all';
      appState.filters.pinnedOnly = false;
      appState.filters.remindersOnly = false;
      refreshUI();
      ui.showToast('Category filter reset.');
      break;
    case 'reminders':
      appState.filters.remindersOnly = !appState.filters.remindersOnly;
      appState.filters.pinnedOnly = false;
      refreshUI();
      ui.showToast(appState.filters.remindersOnly ? 'Showing notes with reminders.' : 'Showing all notes.');
      break;
    default:
      break;
  }
}

function handleEmptyStateAction() {
  if (appState.notes.length === 0 || !ui.filtersActive) {
    openNoteModal();
    return;
  }
  clearAllFilters();
}

function handleGlobalKeydown(event) {
  if (event.key === 'Escape' && ui.isAnyModalOpen()) {
    if (!dom.confirmModal.classList.contains('hidden')) {
      closeConfirm();
    } else {
      closeModal();
    }
    return;
  }

  const isTyping = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
  if (isTyping) return;

  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'n') {
    event.preventDefault();
    openNoteModal();
  }

  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f') {
    event.preventDefault();
    dom.searchInput.focus();
  }
}

function handleSearch(event) {
  appState.filters.search = event.target.value;
  refreshUI();
}

function handleFilter(event) {
  appState.filters.category = event.target.value;
  refreshUI();
}

function handleSort(event) {
  appState.filters.sort = event.target.value;
  refreshUI();
}

function togglePinnedFilter() {
  appState.filters.pinnedOnly = !appState.filters.pinnedOnly;
  if (appState.filters.pinnedOnly) {
    appState.filters.remindersOnly = false;
  }
  refreshUI();
}

function clearSearch() {
  appState.filters.search = '';
  dom.searchInput.value = '';
  refreshUI();
}

function clearAllFilters() {
  appState.filters.search = '';
  appState.filters.category = 'all';
  appState.filters.pinnedOnly = false;
  appState.filters.remindersOnly = false;
  dom.searchInput.value = '';
  refreshUI();
}

function openNoteModal(note = null) {
  ui.openNoteModal(note);
  if (!note) {
    const draft = loadDraft();
    if (draft) {
      ui.fillDraft(draft);
    }
  }
}

function closeModal() {
  ui.closeModal();
}

function closeConfirm() {
  ui.closeConfirm();
}

function backdropClickHandler(event) {
  if (event.target !== dom.modalBackdrop) return;
  if (!dom.confirmModal.classList.contains('hidden')) {
    closeConfirm();
  } else {
    closeModal();
  }
}

function discardNote() {
  ui.closeModal();
  saveDraft(null);
  ui.showToast('Draft discarded.');
}

async function handleFormSubmit(event) {
  event.preventDefault();
  const values = ui.getFormValues();

  if (!values.title || !values.content) {
    ui.showToast('Please provide a title and some content.', 'error');
    return;
  }

  if (ui.isEditMode && ui.activeNoteId) {
    const current = appState.notes.find(note => note.id === ui.activeNoteId);
    if (current) {
      current.title = values.title;
      current.content = values.content;
      current.category = values.category;
      current.reminder = values.reminder;
      current.pinned = values.pinned;
      ui.showToast('Note updated.');
    }
  } else {
    appState.notes.push(new Note(values));
    ui.showToast('New note added.');
  }

  if (values.reminder) {
    requestNotificationPermission();
  }

  saveDraft(null);
  saveNotes(appState.notes);
  ui.closeModal();
  refreshUI();
}

function handleDraftInput() {
  ui.updateCharacterCount();
  window.clearTimeout(draftTimer);
  draftTimer = window.setTimeout(() => {
    saveDraft({ ...ui.getFormValues(), autoSavedAt: new Date().toISOString() });
    ui.showToast('Draft saved automatically.');
  }, 700);
}

function recoverDraft() {
  const draft = loadDraft();
  if (!draft) return;
  ui.showToast('Draft found. Open the form to continue writing.');
}

function findNoteById(id) {
  return appState.notes.find(note => note.id === id);
}

function handleNoteActions(event) {
  const button = event.target.closest('[data-action]');
  if (button) {
    event.stopPropagation();
    const action = button.dataset.action;
    const noteId = button.dataset.id;
    const note = findNoteById(noteId);
    if (!note) return;

    switch (action) {
      case 'edit':
        openNoteModal(note);
        break;
      case 'delete':
        ui.showConfirm(noteId);
        break;
      case 'pin':
        note.pinned = !note.pinned;
        saveNotes(appState.notes);
        ui.showToast(note.pinned ? 'Pinned the note.' : 'Unpinned the note.');
        refreshUI();
        break;
      case 'share':
        shareNote(note);
        break;
      case 'copy':
        copyNoteContent(note);
        break;
      default:
        break;
    }
    return;
  }

  const card = event.target.closest('.note-card');
  if (!card) return;
  const noteId = card.dataset.noteId;
  const note = findNoteById(noteId);
  if (!note) return;
  ui.openNoteModal(note, { readOnly: true });
}

async function confirmDelete() {
  const noteId = ui.confirmDeleteId;
  if (!noteId) return;
  appState.notes = appState.notes.filter(note => note.id !== noteId);
  saveNotes(appState.notes);
  ui.showToast('Note removed.');
  ui.closeConfirm();
  refreshUI();
}

function handleExportPdf() {
  try {
    const notesToExport = ui.getVisibleNotes();
    if (!notesToExport.length) {
      ui.showToast('No notes to export. Adjust filters or add notes first.', 'error');
      return;
    }
    exportNotesToPDF(notesToExport);
    ui.showToast('PDF file ready to download.');
  } catch (error) {
    ui.showToast(error.message || 'PDF export failed.', 'error');
  }
}

function toggleTheme() {
  const nextTheme = document.body.classList.contains('dark') ? 'light' : 'dark';
  applyTheme(nextTheme);
}

function shareNote(note) {
  const text = `${note.title}\n\n${note.shortPreview}\nCategory: ${note.category}${note.reminder ? '\nReminder: ' + note.reminderLabel : ''}`;
  if (navigator.share) {
    navigator.share({ title: note.title, text })
      .then(() => ui.showToast('Note shared.'))
      .catch(() => ui.showToast('Sharing cancelled.', 'error'));
  } else {
    copyTextToClipboard(text);
    ui.showToast('Note copied for sharing.');
  }
}

function copyNoteContent(note) {
  copyTextToClipboard(note.content || note.title);
  ui.showToast('Copied note text.');
}

function copyTextToClipboard(text) {
  if (!navigator.clipboard) {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    textarea.remove();
    return;
  }

  navigator.clipboard.writeText(text).catch(() => {
    ui.showToast('Unable to copy text.', 'error');
  });
}

function refreshUI() {
  ui.updateStats(appState.notes);
  ui.renderNotes(appState.notes, appState.filters);
}

function handleReorder(draggedId, droppedId) {
  const fromIndex = appState.notes.findIndex(note => note.id === draggedId);
  const toIndex = appState.notes.findIndex(note => note.id === droppedId);
  if (fromIndex < 0 || toIndex < 0) return;

  const [moved] = appState.notes.splice(fromIndex, 1);
  appState.notes.splice(toIndex, 0, moved);
  saveNotes(appState.notes);
  refreshUI();
  ui.showToast('Note order updated.');
}

function requestNotificationPermission() {
  if (!window.Notification || Notification.permission !== 'default') return;
  Notification.requestPermission().then(permission => {
    if (permission === 'granted') {
      ui.showToast('Reminders enabled via notifications.');
    }
  });
}

function startReminderWatcher() {
  setInterval(() => {
    const now = new Date();
    appState.notes.forEach(note => {
      if (!note.reminder) return;
      const reminderAt = new Date(note.reminder);
      if (reminderAt <= now && !appState.remindersTriggered.has(note.id)) {
        appState.remindersTriggered.add(note.id);
        triggerReminder(note);
      }
    });
  }, 15000);
}

function triggerReminder(note) {
  const message = `Reminder: ${note.title} (${note.category})`;
  if (window.Notification && Notification.permission === 'granted') {
    new Notification('SmartNote Reminder', { body: message });
  } else {
    window.alert(message);
  }
  ui.showToast('Reminder fired for: ' + note.title);
}

init();
