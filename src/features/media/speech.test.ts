import { splitSpoken } from './speech';

describe('splitSpoken', () => {
  it('splits on commas and "and"', () => {
    expect(splitSpoken('milk, eggs and bread')).toEqual(['Milk', 'Eggs', 'Bread']);
    expect(splitSpoken('rice and dal, sugar')).toEqual(['Rice', 'Dal', 'Sugar']);
  });
  it('keeps a single item and ignores empties', () => {
    expect(splitSpoken('call mom')).toEqual(['Call mom']);
    expect(splitSpoken(' , and ,')).toEqual([]);
  });
  it('does not split words that contain "and"', () => {
    expect(splitSpoken('sandwich, candy')).toEqual(['Sandwich', 'Candy']);
  });
});
