import { DEFAULT_STYLES, joinNames, renderPost, toHashtags, type PostCtx } from './post';

const ctx: PostCtx = {
  event: 'ReactConf India', date: '12 Jan 2026', takeaways: ['Server components are stable', 'Measure before memoizing'],
  people: ['Priya', 'Rahul', 'Meera'], hashtags: ['React', 'web dev', '#AI'], signature: '— Akash',
};
const style = (id: string) => DEFAULT_STYLES.find((s) => s.id === id)!;

describe('renderPost', () => {
  it('fills every placeholder in the professional style', () => {
    const p = renderPost(style('pro'), ctx);
    expect(p).toContain('Thrilled to have attended ReactConf India (12 Jan 2026).');
    expect(p).toContain('• Server components are stable\n• Measure before memoizing');
    expect(p).toContain('Thank you to Priya, Rahul and Meera for the conversations.');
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
