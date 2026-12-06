import { wrapLines } from './shareCard';

const w = (s: string) => s.length * 10;

describe('wrapLines', () => {
  it('wraps on words', () => {
    expect(wrapLines('one two three four', w, 80, 10)).toEqual(['one two', 'three', 'four']);
  });
  it('keeps paragraph breaks as one blank line', () => {
    expect(wrapLines('a\n\n\nb', w, 80, 10)).toEqual(['a', '', 'b']);
  });
  it('splits a word longer than the line', () => {
    expect(wrapLines('abcdefghij', w, 50, 10)).toEqual(['abcde', 'fghij']);
  });
  it('stops at max lines with an ellipsis', () => {
    const r = wrapLines('aa bb cc dd ee ff', w, 20, 2);
    expect(r).toHaveLength(2);
    expect(r[1].endsWith('…')).toBe(true);
  });
  it('returns nothing for empty text', () => { expect(wrapLines('  ', w, 80, 5)).toEqual([]); });
});
