import type { Note } from '../../db/types';
import { itineraryText, phaseText, recapLines, recapOf, tripPhase, tripStats } from './trips';

const NOW = new Date(2026, 11, 6, 12);
const trip = (fields: Record<string, unknown>, o: Partial<Note> = {}): Note => ({
  id: 't', kind: 'trip', title: 'Goa', html: '', text: '', color: 0, font: 'sans', paper: 'plain', tags: [], pinned: false, home: false, order: 0, archived: false, locked: false,
  attachmentIds: [], createdAt: 0, updatedAt: 0, templateId: 'trip', fields, ...o,
});

describe('tripPhase', () => {
  it('knows upcoming, ongoing, done and undated', () => {
    expect(tripPhase(trip({ start: '2026-12-10', end: '2026-12-14' }), NOW)).toEqual({ phase: 'upcoming', days: 4 });
    expect(tripPhase(trip({ start: '2026-12-05', end: '2026-12-08' }), NOW)).toEqual({ phase: 'ongoing', days: 2 });
    expect(tripPhase(trip({ start: '2026-12-01', end: '2026-12-03' }), NOW)).toEqual({ phase: 'done', days: 3 });
    expect(tripPhase(trip({}), NOW).phase).toBe('undated');
  });
  it('treats a trip with only a start date as a one-day trip', () => {
    expect(tripPhase(trip({ start: '2026-12-06' }), NOW)).toEqual({ phase: 'ongoing', days: 0 });
  });
  it('words it', () => {
    expect(phaseText({ phase: 'upcoming', days: 1 })).toBe('Leaves tomorrow');
    expect(phaseText({ phase: 'upcoming', days: 9 })).toBe('Leaves in 9 days');
    expect(phaseText({ phase: 'ongoing', days: 0 })).toBe('Last day');
    expect(phaseText({ phase: 'done', days: 1 })).toBe('Ended 1 day ago');
  });
});

describe('tripStats', () => {
  const t = trip({
    start: '2026-12-10', end: '2026-12-14', budget: 20000, members: ['Asha', 'Ben'],
    expenses: [{ id: '1', amount: 3000, paidBy: 'Asha' }, { id: '2', amount: 1000, paidBy: 'Ben' }, { id: '3', amount: 'x' }],
    packing: [{ id: 'a', text: 'Charger', done: true }, { id: 'b', text: 'Towel', done: false }],
    places: [{ id: 'p', place: 'Baga' }, { id: 'q', place: '' }],
  });
  it('sums days, spend, packing and splits', () => {
    const s = tripStats(t);
    expect(s).toMatchObject({ days: 5, spent: 4000, budget: 20000, places: 1, packed: 1, packingTotal: 2, perHead: 2000 });
    expect(s.settle.transfers).toEqual([{ from: 'Ben', to: 'Asha', amount: 1000 }]);
  });
  it('copes with an empty trip', () => {
    expect(tripStats(trip({}))).toMatchObject({ days: 0, spent: 0, packingTotal: 0, perHead: undefined });
  });
});

describe('itineraryText', () => {
  it('lists the filled sections only', () => {
    const text = itineraryText(trip({
      place: 'Goa', start: '2026-12-10', end: '2026-12-14', members: ['Asha'],
      days: [{ id: '1', date: '2026-12-10', plan: 'Beach' }],
      bookings: [{ id: '1', type: 'Train', title: 'Goa Express', ref: 'PNR123', when: '10 Dec 6am' }],
      places: [{ id: '1', place: 'Baga', eat: 'Fish thali', map: 'https://maps.example/baga' }],
      docs: [{ id: '1', text: 'ID', done: true }],
    }));
    expect(text).toContain('Goa\n10 Dec 2026 to 14 Dec 2026\nTravellers: Asha');
    expect(text).toContain('Plan\n- 10 Dec 2026: Beach');
    expect(text).toContain('- Train, Goa Express, PNR/ref PNR123, 10 Dec 6am');
    expect(text).toContain('- Baga (eat: Fish thali) https://maps.example/baga');
    expect(text).toContain('- [x] ID');
    expect(text).not.toContain('Local transport');
  });
});

describe('recap', () => {
  it('summarises a finished trip', () => {
    const r = recapOf(trip({ start: '2026-12-01', end: '2026-12-03', members: ['A', 'B'], expenses: [{ id: '1', amount: 600, paidBy: 'A' }], places: [{ id: '1', place: 'Baga' }, { id: '2', place: 'Anjuna' }] }, { attachmentIds: ['x', 'y'] }));
    expect(recapLines(r)).toEqual(['3 days', '2 places: Baga, Anjuna', '₹600 spent (₹300 each)', '2 photos']);
  });
});
