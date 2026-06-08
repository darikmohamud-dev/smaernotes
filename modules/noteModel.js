export class Note {
  constructor(raw = {}) {
    const { id, title, content, category, reminder, pinned, createdAt, order } = raw;
    this.id = id || crypto.randomUUID();
    this.title = title || '';
    this.content = content || '';
    this.category = category || 'Personal';
    this.reminder = reminder || null;
    this.pinned = Boolean(pinned);
    this.createdAt = createdAt ? new Date(createdAt) : new Date();
    this.order = typeof order === 'number' ? order : Date.now();
  }

  get shortPreview() {
    const cleaned = this.content.trim().replace(/\s+/g, ' ');
    if (!cleaned) return 'No description available.';
    return cleaned.length > 120 ? `${cleaned.slice(0, 120)}...` : cleaned;
  }

  get createdLabel() {
    return this.formatDate(this.createdAt, { month: 'short', day: 'numeric', year: 'numeric' });
  }

  get reminderLabel() {
    if (!this.reminder) return 'No reminder';
    return this.formatDate(new Date(this.reminder), { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  formatDate(dateObj, options) {
    try {
      return dateObj.toLocaleDateString(undefined, options);
    } catch (err) {
      return dateObj.toString();
    }
  }

  static fromData(rawData) {
    return new Note(rawData);
  }
}
