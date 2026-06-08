export class UI {
  constructor(els) {
    this.elements = els;
    this.activeNoteId = null;
    this.isEditMode = false;
    this.confirmDeleteId = null;
    this.visibleNotes = [];
    this.filtersActive = false;
  }

  renderNotes(notes, options = {}) {
    const container = this.elements.notesGrid;
    const emptyState = this.elements.emptyState;
    const query = (options.search || '').trim().toLowerCase();

    const filteredNotes = notes.filter(note => {
      const matchesCategory = options.category === 'all' || note.category === options.category;
      const matchesPinned = !options.pinnedOnly || note.pinned;
      const matchesReminders = !options.remindersOnly || Boolean(note.reminder);
      const matchesSearch = !query || [note.title, note.content, note.category].some(value => value.toLowerCase().includes(query));
      return matchesCategory && matchesPinned && matchesReminders && matchesSearch;
    });

    const sortedNotes = [...filteredNotes].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      if (options.sort === 'oldest') return a.createdAt - b.createdAt;
      return b.createdAt - a.createdAt;
    });

    this.visibleNotes = sortedNotes;
    this.filtersActive = Boolean(
      query
      || options.category !== 'all'
      || options.pinnedOnly
      || options.remindersOnly
    );

    container.innerHTML = sortedNotes.map(note => this.renderCard(note)).join('');
    this.updateEmptyState(notes.length, sortedNotes.length);
    this.addDragHandlers();
    this.syncFilterControls(options);
  }

  updateEmptyState(totalNotes, visibleCount) {
    const emptyState = this.elements.emptyState;
    const title = this.elements.emptyStateTitle;
    const text = this.elements.emptyStateText;
    const btn = this.elements.emptyStateBtn;

    if (visibleCount > 0) {
      emptyState.classList.add('hidden');
      return;
    }

    emptyState.classList.remove('hidden');

    if (totalNotes === 0) {
      title.textContent = 'No notes yet';
      text.textContent = 'Start creating your first SmartNote by clicking the button below.';
      btn.textContent = 'Create your first note';
      btn.classList.remove('hidden');
    } else if (this.filtersActive) {
      title.textContent = 'No matching notes';
      text.textContent = 'Try adjusting your search or filters to find what you need.';
      btn.textContent = 'Clear all filters';
      btn.classList.remove('hidden');
    } else {
      title.textContent = 'No notes to show';
      text.textContent = 'Add a new note to get started.';
      btn.classList.remove('hidden');
    }
  }

  syncFilterControls(options = {}) {
    const pinnedBtn = this.elements.togglePinnedFilter;
    if (pinnedBtn) {
      pinnedBtn.textContent = options.pinnedOnly ? 'Show all' : 'Show pinned';
      pinnedBtn.setAttribute('aria-pressed', String(Boolean(options.pinnedOnly)));
      pinnedBtn.classList.toggle('active', Boolean(options.pinnedOnly));
    }

    if (this.elements.categoryFilter && options.category) {
      this.elements.categoryFilter.value = options.category;
    }

    if (this.elements.sortSelect && options.sort) {
      this.elements.sortSelect.value = options.sort;
    }

    document.querySelectorAll('[data-stat-action]').forEach(panel => {
      const action = panel.dataset.statAction;
      let isActive = false;
      if (action === 'pinned') isActive = Boolean(options.pinnedOnly);
      if (action === 'reminders') isActive = Boolean(options.remindersOnly);
      if (action === 'all') {
        isActive = !options.pinnedOnly && !options.remindersOnly && options.category === 'all';
      }
      panel.classList.toggle('active', isActive);
      panel.setAttribute('aria-pressed', String(isActive));
    });
  }

  getVisibleNotes() {
    return this.visibleNotes || [];
  }

  renderCard(note) {
    const pinBadge = note.pinned ? '<span class="note-badge">Pinned</span>' : '';
    return `
      <article class="note-card" draggable="true" data-note-id="${note.id}">
        <div class="note-top-row">
          <span class="note-category">${note.category}</span>
          ${pinBadge}
        </div>
        <h3 class="note-title">${this.escapeHtml(note.title || 'Untitled note')}</h3>
        <p class="note-body">${this.escapeHtml(note.shortPreview)}</p>
        <div class="note-meta">
          <span><i class="fas fa-calendar-alt"></i> ${note.createdLabel}</span>
          <span><i class="fas fa-bell"></i> ${note.reminderLabel}</span>
        </div>
        <div class="note-actions">
          <button type="button" class="note-action-btn" data-action="edit" data-id="${note.id}" aria-label="Edit note"><i class="fas fa-edit"></i><span>Edit</span></button>
          <button type="button" class="note-action-btn" data-action="pin" data-id="${note.id}" aria-label="${note.pinned ? 'Unpin' : 'Pin'} note"><i class="fas fa-thumbtack"></i><span>${note.pinned ? 'Unpin' : 'Pin'}</span></button>
          <button type="button" class="note-action-btn" data-action="share" data-id="${note.id}" aria-label="Share note"><i class="fas fa-share"></i><span>Share</span></button>
          <button type="button" class="note-action-btn" data-action="copy" data-id="${note.id}" aria-label="Copy note"><i class="fas fa-copy"></i><span>Copy</span></button>
          <button type="button" class="note-action-btn danger" data-action="delete" data-id="${note.id}" aria-label="Delete note"><i class="fas fa-trash"></i><span>Delete</span></button>
        </div>
      </article>
    `;
  }

  escapeHtml(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  addDragHandlers() {
    const cards = Array.from(this.elements.notesGrid.querySelectorAll('.note-card'));
    const isTouch = window.matchMedia('(pointer: coarse)').matches;

    cards.forEach(card => {
      card.draggable = !isTouch;
      card.addEventListener('dragstart', this.handleDragStart.bind(this));
      card.addEventListener('dragover', this.handleDragOver.bind(this));
      card.addEventListener('drop', this.handleDrop.bind(this));
      card.addEventListener('dragend', this.handleDragEnd.bind(this));
    });
  }

  handleDragStart(event) {
    const card = event.currentTarget;
    card.classList.add('dragging');
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', card.dataset.noteId);
  }

  handleDragOver(event) {
    event.preventDefault();
    event.currentTarget.classList.add('drag-over');
  }

  handleDrop(event) {
    event.preventDefault();
    const target = event.currentTarget;
    target.classList.remove('drag-over');
    const draggedId = event.dataTransfer.getData('text/plain');
    const droppedId = target.dataset.noteId;
    if (draggedId && droppedId && draggedId !== droppedId && this.elements.onReorder) {
      this.elements.onReorder(draggedId, droppedId);
    }
  }

  handleDragEnd(event) {
    event.currentTarget.classList.remove('dragging');
    const cards = Array.from(this.elements.notesGrid.querySelectorAll('.note-card'));
    cards.forEach(item => item.classList.remove('drag-over'));
  }

  updateStats(notes) {
    const categories = new Set(notes.map(note => note.category));
    const reminders = notes.filter(note => note.reminder && new Date(note.reminder) > new Date()).length;
    this.elements.notesCount.textContent = notes.length;
    this.elements.pinnedCount.textContent = notes.filter(note => note.pinned).length;
    this.elements.categoryCount.textContent = categories.size;
    this.elements.reminderCount.textContent = reminders;
  }

  openNoteModal(note = null, { readOnly = false } = {}) {
    this.isEditMode = Boolean(note) && !readOnly;
    this.activeNoteId = note?.id || null;
    this.elements.modalTitle.textContent = note ? (readOnly ? 'View note' : 'Edit note') : 'Add a note';
    this.elements.noteForm.reset();
    this.elements.charCount.textContent = '0';

    this.elements.noteTitle.disabled = false;
    this.elements.noteContent.disabled = false;
    this.elements.noteCategory.disabled = false;
    this.elements.noteReminder.disabled = false;
    this.elements.notePinned.disabled = false;
    this.elements.discardBtn.classList.toggle('hidden', readOnly);
    this.elements.closeReadBtn.classList.toggle('hidden', !readOnly);
    this.elements.saveNoteBtn.classList.toggle('hidden', readOnly);

    if (note) {
      this.elements.noteTitle.value = note.title;
      this.elements.noteContent.value = note.content;
      this.elements.noteCategory.value = note.category;
      this.elements.noteReminder.value = note.reminder ? new Date(note.reminder).toISOString().slice(0, 16) : '';
      this.elements.notePinned.checked = note.pinned;
      this.elements.charCount.textContent = note.content.length;
    }

    if (readOnly) {
      this.elements.noteTitle.disabled = true;
      this.elements.noteContent.disabled = true;
      this.elements.noteCategory.disabled = true;
      this.elements.noteReminder.disabled = true;
      this.elements.notePinned.disabled = true;
    }

    this.showModal();
    window.setTimeout(() => {
      if (!readOnly) this.elements.noteTitle.focus();
    }, 120);
  }

  fillDraft(draft) {
    if (!draft) return;
    this.elements.noteTitle.value = draft.title || '';
    this.elements.noteContent.value = draft.content || '';
    this.elements.noteCategory.value = draft.category || 'Personal';
    this.elements.noteReminder.value = draft.reminder || '';
    this.elements.notePinned.checked = Boolean(draft.pinned);
    this.elements.charCount.textContent = draft.content?.length || 0;
  }

  showModal() {
    this.elements.modalBackdrop.classList.remove('hidden');
    this.elements.noteModal.classList.remove('hidden');
    document.body.classList.add('modal-open');
  }

  closeModal() {
    this.activeNoteId = null;
    this.isEditMode = false;
    this.elements.noteModal.classList.add('hidden');
    if (this.elements.confirmModal.classList.contains('hidden')) {
      this.elements.modalBackdrop.classList.add('hidden');
      document.body.classList.remove('modal-open');
    }
    this.elements.noteForm.reset();
    this.elements.noteTitle.disabled = false;
    this.elements.noteContent.disabled = false;
    this.elements.noteCategory.disabled = false;
    this.elements.noteReminder.disabled = false;
    this.elements.notePinned.disabled = false;
    this.elements.discardBtn.classList.remove('hidden');
    this.elements.closeReadBtn.classList.add('hidden');
    this.elements.saveNoteBtn.classList.remove('hidden');
  }

  showConfirm(noteId) {
    this.confirmDeleteId = noteId;
    this.elements.confirmModal.classList.remove('hidden');
    this.elements.modalBackdrop.classList.remove('hidden');
    document.body.classList.add('modal-open');
  }

  closeConfirm() {
    this.confirmDeleteId = null;
    this.elements.confirmModal.classList.add('hidden');
    if (this.elements.noteModal.classList.contains('hidden')) {
      this.elements.modalBackdrop.classList.add('hidden');
      document.body.classList.remove('modal-open');
    }
  }

  isAnyModalOpen() {
    return !this.elements.noteModal.classList.contains('hidden')
      || !this.elements.confirmModal.classList.contains('hidden');
  }

  getFormValues() {
    return {
      title: this.elements.noteTitle.value.trim(),
      content: this.elements.noteContent.value.trim(),
      category: this.elements.noteCategory.value,
      reminder: this.elements.noteReminder.value || null,
      pinned: this.elements.notePinned.checked,
    };
  }

  updateCharacterCount() {
    const count = this.elements.noteContent.value.length;
    this.elements.charCount.textContent = String(count);
  }

  showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast ${type === 'error' ? 'error' : ''}`;
    toast.setAttribute('role', 'status');
    toast.textContent = message;
    this.elements.toastContainer.appendChild(toast);
    window.setTimeout(() => toast.remove(), 3200);
  }
}
