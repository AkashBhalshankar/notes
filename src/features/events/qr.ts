export interface ParsedQr {
  kind: 'vcard' | 'mecard' | 'linkedin' | 'url' | 'unknown';
  name?: string; phone?: string; email?: string; company?: string; linkedin?: string; url?: string; raw: string;
}

const cap = (w: string) => (w ? w[0].toUpperCase() + w.slice(1) : w);

/** linkedin.com/in/jane-doe-4a5b6c7 -> "Jane Doe". Only a guess; the user can edit it. */
export function nameFromLinkedIn(url: string): string | undefined {
  const m = url.match(/linkedin\.com\/(?:in|pub)\/([^/?#]+)/i);
  if (!m) return undefined;
  let parts = decodeURIComponent(m[1]).split('-').filter(Boolean);
  if (parts.length > 1 && /\d/.test(parts[parts.length - 1])) parts = parts.slice(0, -1);
  const name = parts.map((p) => cap(p.toLowerCase())).join(' ');
  return name || undefined;
}

const isLinkedIn = (u: string) => /^https?:\/\/([\w-]+\.)?linkedin\.com\//i.test(u);

function parseVCard(raw: string): ParsedQr {
  const lines = raw.replace(/\r?\n[ \t]/g, '').split(/\r?\n/); // unfold continuation lines
  const out: ParsedQr = { kind: 'vcard', raw };
  let n = '';
  for (const line of lines) {
    const i = line.indexOf(':');
    if (i < 0) continue;
    const key = line.slice(0, i).split(';')[0].toUpperCase();
    const val = line.slice(i + 1).trim();
    if (key === 'FN' && val) out.name = val;
    else if (key === 'N' && val) { const [last, first] = val.split(';'); n = [first, last].filter(Boolean).join(' '); }
    else if (key === 'TEL' && !out.phone) out.phone = val;
    else if (key === 'EMAIL' && !out.email) out.email = val;
    else if (key === 'ORG') out.company = val.split(';')[0];
    else if (key === 'URL') { if (isLinkedIn(val)) out.linkedin = val; else out.url ??= val; }
  }
  out.name ||= n || (out.linkedin ? nameFromLinkedIn(out.linkedin) : undefined);
  return out;
}

function parseMeCard(raw: string): ParsedQr {
  const out: ParsedQr = { kind: 'mecard', raw };
  for (const part of raw.slice(7).split(/(?<!\\);/)) {
    const i = part.indexOf(':');
    if (i < 0) continue;
    const key = part.slice(0, i).toUpperCase();
    const val = part.slice(i + 1).replace(/\\([;:,\\])/g, '$1').trim();
    if (key === 'N' && val) { const [last, first] = val.split(','); out.name = [first, last].filter(Boolean).join(' ').trim(); }
    else if (key === 'TEL' && !out.phone) out.phone = val;
    else if (key === 'EMAIL' && !out.email) out.email = val;
    else if (key === 'ORG') out.company = val;
    else if (key === 'URL') { if (isLinkedIn(val)) out.linkedin = val; else out.url ??= val; }
  }
  out.name ||= out.linkedin ? nameFromLinkedIn(out.linkedin) : undefined;
  return out;
}

/** Read what a scanned QR code holds. Never fetches anything. */
export function parseQr(text: string): ParsedQr {
  const raw = text.trim();
  if (/^BEGIN:VCARD/i.test(raw)) return parseVCard(raw);
  if (/^MECARD:/i.test(raw)) return parseMeCard(raw);
  if (/^https?:\/\//i.test(raw)) {
    return isLinkedIn(raw) ? { kind: 'linkedin', linkedin: raw, name: nameFromLinkedIn(raw), raw } : { kind: 'url', url: raw, raw };
  }
  return { kind: 'unknown', raw };
}
