export interface PostStyle {
  id: string; name: string; body: string;
  sections: { takeaways: boolean; people: boolean; hashtags: boolean; signature: boolean };
}
export interface PostSpeaker { name: string; topic?: string; quote?: string }
export interface PostCtx {
  event: string; date: string; takeaways: string[]; people: string[]; hashtags: string[]; signature: string;
  venue?: string; speakers?: PostSpeaker[]; sessions?: { title: string; takeaways: string[] }[]; links?: { title: string; url: string }[];
}

const all = { takeaways: true, people: true, hashtags: true, signature: true };
export const DEFAULT_STYLES: PostStyle[] = [
  { id: 'short', name: 'Short', sections: all, body: '📝 Notes from {event} ({date})\n\n{takeaways}\n\n{hashtags}\n\n{signature}' },
  { id: 'story', name: 'Story', sections: all, body: 'Spent {date} at {event}.\n📍 {venue}\n\nThe ideas I am taking back with me:\n\n{takeaways}\n\n💬 {quote}\n\nIt was great meeting {people}.\n\nWhat was your biggest takeaway? 👇\n\n{hashtags}\n\n{signature}' },
  { id: 'pro', name: 'Professional', sections: all, body: 'Thrilled to have attended {event} ({date}).\n📍 {venue}\n\nKey takeaways:\n\n{takeaways}\n\nThank you to {speakers} for the insightful sessions.\nThank you to {people} for the conversations.\n\n{links}\n\n{hashtags}\n\n{signature}' },
  { id: 'sessions', name: 'Session recap', sections: all, body: '{event} recap 🧵\n\n{sessions}\n\n💬 {quote}\n\nThanks to {speakers} for the talks.\n\n{hashtags}\n\n{signature}' },
  { id: 'speakers', name: 'Speaker spotlight', sections: all, body: 'Great talks at {event} ({date}):\n\n{speakerLines}\n\n💬 {quote}\n\nWho else was there? Tell me your favourite session 👇\n\n{hashtags}\n\n{signature}' },
];
export const PLACEHOLDERS = ['{event}', '{date}', '{venue}', '{takeaways}', '{sessions}', '{speakers}', '{speakerLines}', '{quote}', '{people}', '{links}', '{hashtags}', '{signature}'];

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
  const speakers = (ctx.speakers ?? []).filter((s) => s.name.trim());
  const quoted = speakers.find((s) => s.quote?.trim());
  const sessions = (ctx.sessions ?? []).filter((s) => s.title.trim() && s.takeaways.length);
  const values: Record<string, string> = {
    event: ctx.event, date: ctx.date,
    takeaways: on.takeaways ? ctx.takeaways.map((t) => `• ${t}`).join('\n') : '',
    people: on.people ? joinNames(ctx.people) : '',
    hashtags: on.hashtags ? toHashtags(ctx.hashtags).slice(0, 5).join(' ') : '',
    venue: ctx.venue?.trim() ?? '',
    speakers: on.people ? joinNames(speakers.map((s) => s.name)) : '',
    speakerLines: on.people ? speakers.map((s) => `🎤 ${s.name}${s.topic ? ` on ${s.topic}` : ''}`).join('\n') : '',
    quote: on.takeaways && quoted ? `“${quoted.quote!.trim().replace(/^[“"]|[”"]$/g, '')}” \u2014 ${quoted.name}` : '',
    sessions: on.takeaways ? sessions.map((s) => [`▸ ${s.title}`, ...s.takeaways.map((t) => `   • ${t}`)].join('\n')).join('\n\n') : '',
    links: (ctx.links ?? []).filter((l) => l.url).map((l) => `🔗 ${l.title ? `${l.title}: ` : ''}${l.url}`).join('\n'),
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
