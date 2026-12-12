import type { Note } from '../../db/types';
import { download } from '../backup/backup';
import { APP_NAME, TAGLINE } from '../../config';
import { db } from '../../db/db';
import { getTemplate } from '../templates/store';

const safeName = (n: Note) => (n.title.trim() || 'note').replace(/[\\/:*?"<>|]+/g, '-').slice(0, 60);

export function noteToText(n: Note): string {
  return `${n.title ? n.title + '\n\n' : ''}${n.text}`.trim() + '\n';
}

/** Convert TipTap HTML to Markdown. Covers the tags the editor can produce. */
export function htmlToMarkdown(html: string): string {
  const root = document.createElement('div');
  root.innerHTML = html;

  const inline = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? '';
    if (!(node instanceof HTMLElement)) return '';
    const inner = [...node.childNodes].map(inline).join('');
    switch (node.tagName) {
      case 'STRONG': case 'B': return inner ? `**${inner}**` : '';
      case 'EM': case 'I': return inner ? `*${inner}*` : '';
      case 'S': return inner ? `~~${inner}~~` : '';
      case 'CODE': return `\`${inner}\``;
      case 'A': return `[${inner}](${node.getAttribute('href') ?? ''})`;
      case 'BR': return '  \n';
      default: return inner;
    }
  };

  const block = (node: Element, indent = ''): string => {
    const tag = node.tagName;
    const kids = () => [...node.children];
    if (tag === 'H1') return `# ${inline(node)}\n\n`;
    if (tag === 'H2') return `## ${inline(node)}\n\n`;
    if (tag === 'H3') return `### ${inline(node)}\n\n`;
    if (tag === 'HR') return '---\n\n';
    if (tag === 'BLOCKQUOTE') return kids().map((k) => block(k)).join('').trim().split('\n').map((l) => `> ${l}`).join('\n') + '\n\n';
    if (tag === 'UL' || tag === 'OL') {
      const lines = kids().map((li, i) => {
        const task = li.getAttribute('data-type') === 'taskItem';
        const body = [...li.children].filter((c) => c.tagName !== 'LABEL').map((c) => (c.tagName === 'DIV' ? [...c.childNodes].map((x) => (x instanceof Element && x.tagName === 'P' ? inline(x) : inline(x))).join('') : inline(c))).join(' ') || inline(li);
        const mark = task ? `- [${li.getAttribute('data-checked') === 'true' ? 'x' : ' '}] ` : tag === 'OL' ? `${i + 1}. ` : '- ';
        return `${indent}${mark}${body.trim()}`;
      });
      return lines.join('\n') + '\n\n';
    }
    return `${inline(node)}\n\n`;
  };

  return ([...root.children].map((c) => block(c)).join('').replace(/\n{3,}/g, '\n\n').trim()) + '\n';
}

export function noteToMarkdown(n: Note): string {
  return `${n.title ? `# ${n.title}\n\n` : ''}${htmlToMarkdown(n.html)}`;
}

/** A short header for text and Markdown files: app, type, dates, notebook and tags. */
async function fileHeader(n: Note): Promise<string> {
  const when = (ms: number) => new Date(ms).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const nb = n.notebookId ? await db.notebooks.get(n.notebookId) : undefined;
  return [APP_NAME, noteTypeLabel(n), `Created ${when(n.createdAt)}`, `Edited ${when(n.updatedAt)}`, nb ? `Notebook: ${nb.name}` : '', n.tags.length ? n.tags.map((x) => '#' + x).join(' ') : ''].filter(Boolean).join(' · ');
}
export const exportTxt = async (n: Note) => download(`${safeName(n)}.txt`, `${await fileHeader(n)}\n${'-'.repeat(40)}\n\n${noteToText(n)}\n${TAGLINE}\n`, 'text/plain;charset=utf-8');
export const exportMd = async (n: Note) => download(`${safeName(n)}.md`, `<!-- ${await fileHeader(n)} -->\n\n${noteToMarkdown(n)}\n---\n*Exported from ${APP_NAME}. ${TAGLINE}*\n`, 'text/markdown;charset=utf-8');

/** Print colours for the seven note colours (light palette, so paper prints well). */
const PRINT_COLORS = ['#ffffff', '#ffe6f3', '#fff7d1', '#e3f8ea', '#e2f1ff', '#eee9ff', '#ffeddf'];
const FONT_STACKS: Record<string, string> = {
  sans: "system-ui, 'Segoe UI', sans-serif", serif: 'Georgia, serif', hand: "'Segoe Print', 'Bradley Hand', 'Comic Sans MS', cursive",
  mono: 'ui-monospace, Consolas, monospace', round: "ui-rounded, Nunito, 'Trebuchet MS', sans-serif",
};
interface PdfTheme { bg: string; fg: string; css: string }

/** The colour, text colour, font and paper lines the user picked for a note. */
function pdfTheme(n: Note): PdfTheme {
  const bg = n.customColor && /^#[0-9a-f]{6}$/i.test(n.customColor) ? n.customColor : PRINT_COLORS[n.color] ?? PRINT_COLORS[0];
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(bg.slice(i, i + 2), 16));
  const fg = (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.55 ? (n.customColor ? '#2f261d' : '#16335a') : '#fdf8ee';
  const line = fg === '#fdf8ee' ? 'rgba(255,255,255,0.14)' : 'rgba(59,110,190,0.16)';
  let paper = '';
  if (n.paper === 'ruled') paper = `padding:27px 32px 27px 64px;line-height:27px;background-image:linear-gradient(to right,transparent 46px,rgba(214,40,40,0.4) 46px,rgba(214,40,40,0.4) 48px,transparent 48px),linear-gradient(transparent 26px,${line} 26px);background-size:100% 100%,100% 27px;`;
  else if (n.paper === 'grid') paper = `background-image:linear-gradient(${line} 1px,transparent 1px),linear-gradient(90deg,${line} 1px,transparent 1px);background-size:27px 27px;`;
  else if (n.paper === 'dotted') paper = `background-image:radial-gradient(${line} 1.4px,transparent 1.5px);background-size:27px 27px;`;
  return { bg, fg, css: `min-height:860px;background-color:${bg};color:${fg};font-family:${FONT_STACKS[n.font] ?? FONT_STACKS.sans};${paper}` };
}

const KIND_LABEL: Record<string, string> = {
  text: 'Note', checklist: 'Checklist', event: 'Event note', study: 'Study note', formula: 'Formula note', exam: 'Exam note', jobapp: 'Job application',
  meeting: 'Meeting note', standup: 'Stand-up note', expense: 'Expense note', bill: 'Bill', habit: 'Habit', workout: 'Workout', trip: 'Trip note',
  journal: 'Journal entry', goal: 'Goal', wish: 'Wish', custom: 'Note',
};
/** What kind of note this is, for the badge in the PDF header: the template's name when it has one. */
export const noteTypeLabel = (n: Note) => (getTemplate(n.templateId)?.name ?? KIND_LABEL[n.kind] ?? 'Note');

const PDF_STYLE = 'position:fixed;left:-10000px;top:0;width:700px;padding:32px;background:#fff;color:#222;font:16px/1.6 system-ui,sans-serif';

const MARGIN_TOP = 58;
const MARGIN_BOTTOM = 52;

/** The app icon as a data URL for the PDF header. Returns undefined when it cannot be loaded, so export still works offline or blocked. */
async function loadLogo(): Promise<string | undefined> {
  try {
    const blob = await (await fetch('/icons/icon-192.png')).blob();
    return await new Promise((res) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => res(undefined); r.readAsDataURL(blob); });
  } catch { return undefined; }
}

/** Render an element to a paged A4 PDF with a logo header and a page-numbered footer. It is drawn to a canvas first, so any script (Hindi, Telugu) prints correctly. Libraries load on demand. */
async function elementToPdf(el: HTMLElement, filename: string, theme?: PdfTheme, typeLabel = 'Document') {
  const [{ default: html2canvas }, { jsPDF }, logo] = await Promise.all([import('html2canvas'), import('jspdf'), loadLogo()]);
  el.style.cssText = PDF_STYLE + (theme ? `;${theme.css}` : '');
  document.body.appendChild(el);
  try {
    const canvas = await html2canvas(el, { scale: 2, backgroundColor: theme?.bg ?? '#ffffff' });
    const pdf = new jsPDF({ unit: 'pt', format: 'a4' });
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const bodyH = pageH - MARGIN_TOP - MARGIN_BOTTOM;
    const sliceH = Math.floor((bodyH * canvas.width) / pageW);
    const pages = Math.max(1, Math.ceil(canvas.height / sliceH));
    const date = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    for (let page = 0; page < pages; page++) {
      const y = page * sliceH;
      const part = document.createElement('canvas');
      part.width = canvas.width;
      part.height = Math.min(sliceH, canvas.height - y);
      part.getContext('2d')!.drawImage(canvas, 0, y, canvas.width, part.height, 0, 0, canvas.width, part.height);
      if (page) pdf.addPage();
      if (theme) { pdf.setFillColor(theme.bg); pdf.rect(0, 0, pageW, pageH, 'F'); }
      pdf.addImage(part.toDataURL('image/jpeg', 0.92), 'JPEG', 0, MARGIN_TOP, pageW, (part.height * pageW) / canvas.width);
      // Header: logo and name on the left, hairline below.
      if (logo) pdf.addImage(logo, 'PNG', 36, 18, 24, 24);
      const ink = theme?.fg ?? '#282828';
      const dim = theme && theme.fg === '#fdf8ee' ? 150 : 215; // hairlines stay quiet so the text stands out
      pdf.setFont('helvetica', 'bold'); pdf.setFontSize(14);
      let x = logo ? 68 : 36;
      pdf.setTextColor(ink); pdf.text('A', x, 35); x += pdf.getTextWidth('A');
      pdf.setTextColor('#d6338f'); pdf.text('1', x, 35); x += pdf.getTextWidth('1');
      pdf.setTextColor(ink); pdf.text('Notes', x, 35);
      // Type badge, right-aligned.
      pdf.setFontSize(8.5);
      const label = typeLabel.toUpperCase();
      const bw = pdf.getTextWidth(label) + 18;
      pdf.setFillColor(255, 255, 255); pdf.setDrawColor(dim);
      pdf.roundedRect(pageW - 36 - bw, 21, bw, 18, 9, 9, 'FD');
      pdf.setTextColor('#16335a'); pdf.text(label, pageW - 36 - bw / 2, 33, { align: 'center' });
      pdf.setDrawColor(dim); pdf.setLineWidth(0.6);
      pdf.line(36, 48, pageW - 36, 48);
      // Footer: hairline, export date, page count.
      pdf.line(36, pageH - 40, pageW - 36, pageH - 40);
      pdf.setFont('helvetica', 'normal'); pdf.setFontSize(9); pdf.setTextColor(theme?.fg ?? '#787878');
      pdf.text(`Exported from ${APP_NAME} · ${date}`, 36, pageH - 24);
      pdf.text(`Page ${page + 1} of ${pages}`, pageW - 36, pageH - 24, { align: 'right' });
      pdf.setFontSize(8);
      pdf.text(TAGLINE, pageW / 2, pageH - 11, { align: 'center' });
    }
    pdf.save(filename);
  } finally {
    el.remove();
  }
}

export async function exportPdf(n: Note) {
  const el = document.createElement('div');
  const theme = pdfTheme(n);
  const ruled = n.paper === 'ruled';
  const when = (ms: number) => new Date(ms).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const nb = n.notebookId ? await db.notebooks.get(n.notebookId) : undefined;
  const meta = document.createElement('div');
  meta.textContent = [`Created ${when(n.createdAt)}`, n.updatedAt - n.createdAt > 60_000 ? `Edited ${when(n.updatedAt)}` : '', nb ? `Notebook: ${nb.name}` : '', ...n.tags.map((x) => '#' + x)].filter(Boolean).join(' · ');
  meta.style.cssText = ruled ? 'font-size:12px;opacity:.7;margin:0;line-height:27px' : 'font-size:12px;opacity:.7;margin:0 0 8px';
  el.append(meta);
  if (n.title) {
    const title = document.createElement('h1');
    title.textContent = n.title;
    title.style.cssText = ruled ? 'font-size:26px;margin:0;line-height:54px' : 'font-size:26px;margin:0 0 12px;line-height:1.3';
    el.append(title);
  }
  if (n.stickers?.length) {
    const st = document.createElement('div');
    st.textContent = n.stickers.join(' ');
    st.style.cssText = ruled ? 'font-size:20px;margin:0;line-height:54px' : 'font-size:22px;margin:0 0 10px';
    el.append(st);
  }
  const tpl = getTemplate(n.templateId);
  const rows = (tpl?.schema ?? []).flatMap((fd) => {
    const v = n.fields?.[fd.id];
    if (v === undefined || v === '' || !['text', 'number', 'date', 'dropdown'].includes(fd.type)) return [];
    return [[fd.label, fd.type === 'number' && fd.unit ? `${v} ${fd.unit}` : String(v)]];
  });
  if (rows.length) {
    const box = document.createElement('div');
    box.style.cssText = ruled ? 'margin:0' : 'margin:0 0 10px';
    for (const [k, v] of rows) {
      const r = document.createElement('div');
      r.style.cssText = 'display:flex;gap:10px;line-height:27px;font-size:14px';
      const a = document.createElement('b'); a.textContent = k; a.style.cssText = 'width:130px;flex:none;opacity:.75';
      const b = document.createElement('span'); b.textContent = v;
      r.append(a, b); box.append(r);
    }
    el.append(box);
  }
  const body = document.createElement('div');
  body.innerHTML = n.html; // already sanitized when saved
  body.querySelectorAll('ul,ol').forEach((l) => ((l as HTMLElement).style.paddingLeft = '24px'));
  body.querySelectorAll('li[data-type="taskItem"]').forEach((li) => ((li as HTMLElement).style.listStyle = 'none'));
  el.append(body);
  await elementToPdf(el, `${safeName(n)}.pdf`, theme, noteTypeLabel(n));
}

/** A text document (itinerary, list) as a PDF. */
export async function exportTextPdf(title: string, text: string, filename: string) {
  const el = document.createElement('div');
  const h = document.createElement('h1');
  h.textContent = title;
  h.style.cssText = 'font-size:26px;margin:0 0 12px';
  const body = document.createElement('div');
  body.textContent = text;
  body.style.cssText = 'white-space:pre-wrap';
  el.append(h, body);
  await elementToPdf(el, filename.replace(/[\\/:*?"<>|]+/g, '-'));
}

/** One PDF of revision cards (front and answer), for sharing a subject. */
export async function exportCardsPdf(subject: string, cards: { front: string; back: string; subject: string }[]) {
  const el = document.createElement('div');
  const h = document.createElement('h1');
  h.textContent = `${subject} · revision cards`;
  h.style.cssText = 'font-size:24px;margin:0 0 16px';
  el.append(h);
  for (const c of cards) {
    const box = document.createElement('div');
    box.style.cssText = 'border:1px solid #ccc;border-radius:8px;padding:10px 14px;margin:0 0 10px;break-inside:avoid';
    const q = document.createElement('div');
    q.textContent = c.front;
    q.style.cssText = 'font-weight:600';
    const a = document.createElement('div');
    a.textContent = c.back;
    a.style.cssText = 'white-space:pre-line;margin-top:4px;font-size:14px';
    box.append(q, a);
    el.append(box);
  }
  await elementToPdf(el, `${subject.replace(/[\\:*?"<>|/]+/g, '-')}-cards.pdf`);
}
