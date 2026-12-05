import { blankNote } from '../../db/queries';
import type { Template } from '../../db/types';
import { buildCards, reviewOrder, subjects } from './cards';

const tpl = (id?: string) => (id ? ({ id } as Template) : undefined);

describe('buildCards', () => {
  it('makes cards from card templates and study key points', () => {
    const notes = [
      blankNote({ id: 'f', templateId: 'formula', title: 'Ohm law', text: 'V = IR', fields: { subject: 'Physics' } }),
      blankNote({ id: 'm', templateId: 'mistake', title: 'Sign error', fields: { subject: 'Maths', wrong: '-3', fix: '+3' } }),
      blankNote({ id: 's', templateId: 'study', fields: { subject: 'Polity', keypoints: [{ id: 'r1', heading: 'Article 21', detail: 'Right to life' }, { id: 'r2', heading: '', detail: 'skip' }] } }),
      blankNote({ id: 'x', templateId: 'formula', title: 'Gone', deletedAt: 1 }),
      blankNote({ id: 'l', templateId: 'formula', title: 'Secret', locked: true }),
      blankNote({ id: 'p', title: 'plain' }),
    ];
    const cards = buildCards(notes, tpl);
    expect(cards.map((c) => c.key)).toEqual(['f', 'm', 's:r1']);
    expect(cards[0]).toMatchObject({ front: 'Ohm law', back: 'V = IR', subject: 'Physics' });
    expect(cards[1].back).toBe('Wrong: -3\nFix: +3');
    expect(cards[2]).toMatchObject({ front: 'Article 21', back: 'Right to life', subject: 'Polity', source: 'keypoint' });
    expect(subjects(cards)).toEqual(['Maths', 'Physics', 'Polity']);
  });
  it('puts known cards last', () => {
    const cards = ['a', 'b', 'c'].map((k) => ({ key: k, noteId: k, front: k, back: k, subject: 's', source: 'card' as const }));
    expect(reviewOrder(cards, { a: 'known', b: 'unknown' }).map((c) => c.key)).toEqual(['b', 'c', 'a']);
  });
});
