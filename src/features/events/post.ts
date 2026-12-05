export interface PostStyle {
  id: string; name: string; body: string;
  sections: { takeaways: boolean; people: boolean; hashtags: boolean; signature: boolean };
}
export interface PostCtx { event: string; date: string; takeaways: string[]; people: string[]; hashtags: string[]; signature: string }

const all = { takeaways: true, people: true, hashtags: true, signature: true };
export const DEFAULT_STYLES: PostStyle[] = [
  { id: 'short', name: 'Short', sections: all, body: 'Attended {event} on {date}.\n\n{takeaways}\n\n{hashtags}\n\n{signature}' },
  { id: 'story', name: 'Story', sections: all, body: 'I walked into {event} not knowing what to expect.\n\nHere is what stayed with me:\n{takeaways}\n\nIt was great meeting {people}.\n\n{hashtags}\n\n{signature}' },
  { id: 'pro', name: 'Professional', sections: all, body: 'Thrilled to have attended {event} ({date}).\n\nKey takeaways:\n{takeaways}\n\nThank you to {people} for the conversations.\n\n{hashtags}\n\n{signature}' },
];
export const PLACEHOLDERS = ['{event}', '{date}', '{takeaways}', '{people}', '{hashtags}', '{signature}'];

export const joinNames = (n: string[]) => (n.length <= 1 ? n.join('') : `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}`);

export function toHashtags(tags: string[]): string[] {
  const seen = new Set<string>();
  for (const t of tags) {
    const h = '#' + t.replace(/^#+/, '').replace(/[^\p{L}\p{N}_]+/gu, '');
    if (h.length > 1) seen.add(h);
  }
  return [...seen];
}

/** Fill a style. A line whose placeholder is empty or switched off is dropped, so no dangling "Thank you to  for". */
export function renderPost(style: PostStyle, ctx: PostCtx): string {
  const on = style.sections;
  const values: Record<string, string> = {
    event: ctx.event, date: ctx.date,
    takeaways: on.takeaways ? ctx.takeaways.map((t) => `• ${t}`).join('\n') : '',
    people: on.people ? joinNames(ctx.people) : '',
    hashtags: on.hashtags ? toHashtags(ctx.hashtags).join(' ') : '',
    signature: on.signature ? ctx.signature.trim() : '',
  };
  const out: string[] = [];
  for (const line of style.body.split('\n')) {
    const keys = [...line.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
    if (keys.some((k) => k in values && !values[k])) continue;
    out.push(line.replace(/\{(\w+)\}/g, (m, k: string) => (k in values ? values[k] : m)));
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
