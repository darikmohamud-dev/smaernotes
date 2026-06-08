// Generate a PDF from note data and trigger download
export function exportNotesToPDF(notes) {
  if (!Array.isArray(notes) || notes.length === 0) {
    throw new Error('No notes available to export.');
  }

  const jsPDF = window.jspdf?.jsPDF;
  if (typeof jsPDF !== 'function') {
    throw new Error('PDF export library is not loaded. Please include jsPDF before app.js.');
  }

  const pdf = new jsPDF({ unit: 'pt', format: 'letter' });
  const margin = 40;
  const pageWidth = pdf.internal.pageSize.width;
  const pageHeight = pdf.internal.pageSize.height;
  const contentWidth = pageWidth - margin * 2;
  const lineHeight = 14;
  let cursorY = 50;

  pdf.setFontSize(22);
  pdf.text('SmartNote Export', margin, cursorY);
  pdf.setFontSize(11);
  pdf.setTextColor('#444');
  pdf.text(`Export date: ${new Date().toLocaleString()}`, margin, cursorY + 22);
  cursorY += 52;

  notes.forEach((note, index) => {
    const noteTitle = note.title || 'Untitled note';
    const noteDate = note.createdAt ? new Date(note.createdAt).toLocaleString() : 'Unknown date';
    const reminderLabel = note.reminder ? ` · Reminder: ${new Date(note.reminder).toLocaleString()}` : '';
    const content = note.content ? note.content : 'No details were added to this note.';
    const headingLines = pdf.splitTextToSize(noteTitle, contentWidth - 20);
    const bodyLines = pdf.splitTextToSize(content, contentWidth - 20);
    const blockHeight = 70 + (headingLines.length + bodyLines.length) * lineHeight;

    if (cursorY + blockHeight > pageHeight - margin) {
      pdf.addPage();
      cursorY = margin;
    }

    pdf.setFillColor('#f8fbff');
    pdf.rect(margin, cursorY - 10, contentWidth, blockHeight + 10, 'F');

    pdf.setFontSize(16);
    pdf.setTextColor('#0b5394');
    pdf.text(`Note ${index + 1}: ${noteTitle}`, margin + 10, cursorY + 12);

    pdf.setFontSize(10);
    pdf.setTextColor('#222');
    pdf.text(`Category: ${note.category} · Pinned: ${note.pinned ? 'Yes' : 'No'}`, margin + 10, cursorY + 30);
    pdf.text(`Created: ${noteDate}${reminderLabel}`, margin + 10, cursorY + 44);
    pdf.text(bodyLines, margin + 10, cursorY + 62, { maxWidth: contentWidth - 20, align: 'left' });
    cursorY += blockHeight + 24;
  });

  pdf.save('SmartNote-export.pdf');
}
