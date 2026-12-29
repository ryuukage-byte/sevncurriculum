export const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const kop = (k) => [[k.sekolah, k.guru && `Guru: ${k.guru}`].filter(Boolean).join(' | '), `${k.mapel}, kelas ${k.kelas}, semester ${k.semester}${k.tahun ? `, ${k.tahun}` : ""}`];
export const tableHtml = (t) => `<div class="scroll"><table><thead><tr>${t.head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${t.rows.map((r) => `<tr>${r.map((v) => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
export const docHtml = (doc) => `<h2>${esc(doc.title)}</h2>${kop(doc.kelas).filter(Boolean).map((l) => `<p class="muted">${esc(l)}</p>`).join('')}` +
  doc.sections.map((s) => `<h3>${esc(s.heading)}</h3>${s.table ? tableHtml(s.table) : ''}${s.items ? `<ul>${s.items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>` : ''}`).join('');

export async function docxBlob(docs) {
  const { Document, HeadingLevel, Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType } = await import('/vendor/docx.mjs');
  const cell = (text, bold) => new TableCell({ margins: { top: 60, bottom: 60, left: 90, right: 90 }, children: [new Paragraph({ children: [new TextRun({ text: String(text), bold })] })] });
  const sections = docs.map((doc) => ({ children: [
    new Paragraph({ text: doc.title, heading: HeadingLevel.TITLE }), ...kop(doc.kelas).filter(Boolean).map((text) => new Paragraph({ text })),
    ...doc.sections.flatMap((s) => [new Paragraph({ text: s.heading, heading: HeadingLevel.HEADING_2, spacing: { before: 240, after: 80 } }),
      ...(s.table ? [new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [new TableRow({ tableHeader: true, children: s.table.head.map((h) => cell(h, true)) }), ...s.table.rows.map((r) => new TableRow({ children: r.map((v) => cell(v)) }))] })] : []),
      ...(s.items ?? []).map((text) => new Paragraph({ text, bullet: { level: 0 } }))])] }));
  return Packer.toBlob(new Document({ sections }));
}
export function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement('a'), { href: url, download: name.replace(/[\\/:*?"<>|]/g, '-') }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
export const downloadDocx = async (docs, name) => saveBlob(await docxBlob(docs), name + '.docx');
