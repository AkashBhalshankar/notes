import { detectWhen, suggestTags } from './smart';

const now = new Date(2026, 5, 10, 9, 0); // Wed 10 Jun 2026, 9:00

describe('detectWhen', () => {
  it('spots a day and time in the last lines', () => {
    const at = detectWhen('Shopping list\ncall Riya tomorrow 5pm', now)!;
    expect(new Date(at)).toEqual(new Date(2026, 5, 11, 17, 0));
  });
  it('spots a relative time', () => {
    expect(new Date(detectWhen('take medicine in 2 hours', now)!)).toEqual(new Date(2026, 5, 10, 11, 0));
  });
  it('ignores text with no time words, and times already past', () => {
    expect(detectWhen('buy milk and eggs', now)).toBeUndefined();
    expect(detectWhen('met at 7am today', now)).toBeUndefined();
    expect(detectWhen('', now)).toBeUndefined();
  });
});

describe('suggestTags', () => {
  it('offers a tag you already use when its word appears', () => {
    expect(suggestTags('', 'planning the diwali party menu', [], ['diwali', 'work'])).toContain('diwali');
  });
  it('finds topics by keyword and skips tags already on the note', () => {
    const t = suggestTags('Trip', 'book flight and hotel, check passport', [], []);
    expect(t).toContain('travel');
    expect(suggestTags('Trip', 'book flight and hotel, check passport', ['travel'], [])).not.toContain('travel');
  });
  it('needs two keyword hits in a longer note, and never more than 4 tags', () => {
    const long = 'this is a fairly long note about many different things that happened over the week and one meeting only';
    expect(suggestTags('', long, [], [])).not.toContain('work');
    expect(suggestTags('', 'meeting client deadline gym doctor exam chapter flight hotel buy milk rent bill', [], []).length).toBeLessThanOrEqual(4);
  });
});
