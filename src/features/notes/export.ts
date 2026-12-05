import type { Note } from '../../db/types';
import { download } from '../backup/backup';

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

export const exportTxt = (n: Note) => download(`${safeName(n)}.txt`, noteToText(n), 'text/plain;charset=utf-8');
export const exportMd = (n: Note) => download(`${safeName(n)}.md`, noteToMarkdown(n), 'text/markdown;charset=utf-8');

const PDF_STYLE = 'position:fixed;left:-10000px;top:0;width:700px;padding:32px;background:#fff;color:#222;font:16px/1.6 system-ui,sans-serif';

/** Render an element to a paged A4 PDF. It is drawn to a canvas first, so any script (Hindi, Telugu) prints correctly. Libraries load on demand. */
async function elementToPdf(el: HTMLElement, filename: string) {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')]);
  el.style.cssText = PDF_STYLE;
  document.body.appendChild(el);
  try {
    const canvas = await html2canvas(el, { scale: 2, backgroundColor: '#ffffff' });
    const pdf = new jsPDF({ unit: 'pt', format: 'a4' });
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const sliceH = Math.floor((pageH * canvas.width) / pageW);
    for (let y = 0, page = 0; y < canvas.height; y += sliceH, page++) {
      const part = document.createElement('canvas');
      part.width = canvas.width;
      part.height = Math.min(sliceH, canvas.height - y);
      part.getContext('2d')!.drawImage(canvas, 0, y, canvas.width, part.height, 0, 0, canvas.width, part.height);
      if (page) pdf.addPage();
      pdf.addImage(part.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, pageW, Math.min(pageH, (part.height * pageW) / canvas.width));
    }
    pdf.save(filename);
  } finally {
    el.remove();
  }
}

export async function exportPdf(n: Note) {
  const el = document.createElement('div');
  if (n.title) {
    const title = document.createElement('h1');
    title.textContent = n.title;
    title.style.cssText = 'font-size:26px;margin:0 0 12px';
    el.append(title);
  }
  const body = document.createElement('div');
  body.innerHTML = n.html; // already sanitized when saved
  body.querySelectorAll('ul,ol').forEach((l) => ((l as HTMLElement).style.paddingLeft = '24px'));
  body.querySelectorAll('li[data-type="taskItem"]').forEach((li) => ((li as HTMLElement).style.listStyle = 'none'));
  el.append(body);
  await elementToPdf(el, `${safeName(n)}.pdf`);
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
