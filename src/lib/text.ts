import DOMPurify from 'dompurify';

export function sanitizeHtml(html: string): string {
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [
      'p', 'br', 'strong', 'b', 'em', 'i', 'u', 'h1', 'h2', 'h3', 'ul', 'ol', 'li',
      'blockquote', 'hr', 'a', 'label', 'input', 'div', 'span', 'code', 'pre', 's', 'mark',
    ],
    ALLOWED_ATTR: ['href', 'target', 'rel', 'type', 'checked', 'data-type', 'data-checked', 'data-hl', 'data-note-id'],
  });
}

export function htmlToText(html: string): string {
  const el = document.createElement('div');
  el.innerHTML = html.replace(/<\/(p|h1|h2|h3|li|blockquote|div)>/gi, '\n');
  return (el.textContent ?? '').replace(/\n{3,}/g, '\n\n').trim();
}

export function wordCount(text: string): number {
  const t = text.trim();
  return t ? t.split(/\s+/).length : 0;
}

/** Split text into highlighted parts for search display. */
export function splitMatches(text: string, q: string): { s: string; hit: boolean }[] {
  const needle = q.trim();
  if (!needle) return [{ s: text, hit: false }];
  const re = new RegExp(`(${needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'ig');
  return text.split(re).filter(Boolean).map((s) => ({ s, hit: s.toLowerCase() === needle.toLowerCase() }));
}
