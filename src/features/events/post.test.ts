import { DEFAULT_STYLES, joinNames, renderPost, toHashtags, type PostCtx } from './post';

const ctx: PostCtx = {
  event: 'ReactConf India', date: '12 Jan 2026', takeaways: ['Server components are stable', 'Measure before memoizing'],
  people: ['Priya', 'Rahul', 'Meera'], hashtags: ['React', 'web dev', '#AI'], signature: '— Akash',
  venue: 'Bengaluru', speakers: [{ name: 'Dan', topic: 'server components', quote: 'Measure first' }, { name: 'Sara' }],
  sessions: [{ title: 'Keynote', takeaways: ['Server components are stable'] }, { title: 'Perf', takeaways: ['Measure before memoizing'] }],
  links: [{ title: 'Slides', url: 'https://example.com/s' }],
};
const style = (id: string) => DEFAULT_STYLES.find((s) => s.id === id)!;

describe('renderPost', () => {
  it('fills every placeholder in the professional style', () => {
    const p = renderPost(style('pro'), ctx);
    expect(p).toContain('Thrilled to have attended ReactConf India (12 Jan 2026).');
    expect(p).toContain('• Server components are stable\n• Measure before memoizing');
    expect(p).toContain('📍 Bengaluru');
    expect(p).toContain('Thank you to Dan and Sara for the insightful sessions.\nThank you to Priya, Rahul and Meera for the conversations.');
    expect(p).toContain('🔗 Slides: https://example.com/s');
    expect(p).toContain('#React #webdev #AI');
    expect(p.endsWith('— Akash')).toBe(true);
    expect(p).not.toMatch(/\{\w+\}/);
  });
  it('drops lines for switched-off or empty sections', () => {
    const noPeople = { ...style('pro'), sections: { ...style('pro').sections, people: false, signature: false } };
    const p = renderPost(noPeople, ctx);
    expect(p).not.toContain('Thank you');
    expect(p).not.toContain('Akash');
    expect(renderPost(style('story'), { ...ctx, people: [] })).not.toContain('great meeting');
    expect(renderPost(style('short'), { ...ctx, takeaways: [] })).not.toMatch(/\n{3}/);
  });
  it('builds the session recap and speaker spotlight from the event fields', () => {
    const r = renderPost(style('sessions'), ctx);
    expect(r).toContain('▸ Keynote\n   • Server components are stable\n\n▸ Perf\n   • Measure before memoizing');
    expect(r).toContain('💬 “Measure first” — Dan');
    const s = renderPost(style('speakers'), ctx);
    expect(s).toContain('🎤 Dan on server components\n🎤 Sara');
  });
  it('drops venue, quote and speaker lines when the event has none, and caps hashtags at 5', () => {
    const bare = { ...ctx, venue: '', speakers: [], sessions: [], links: [], hashtags: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] };
    const p = renderPost(style('pro'), bare);
    expect(p).not.toContain('📍');
    expect(p).not.toContain('insightful');
    expect(p).not.toContain('🔗');
    expect(p.match(/#\w/g)).toHaveLength(5);
    expect(renderPost(style('story'), bare)).not.toContain('💬');
  });
  it('custom placeholders text and unknown braces are kept', () => {
    const s = { ...style('short'), body: 'Hi {event} {unknown}' };
    expect(renderPost(s, ctx)).toBe('Hi ReactConf India {unknown}');
  });
  it('helpers', () => {
    expect(joinNames(['A'])).toBe('A');
    expect(joinNames(['A', 'B'])).toBe('A and B');
    expect(toHashtags(['a b', '#a b', '', '#'])).toEqual(['#ab']);
  });
});
