import { cleanOcrText } from './ocr';

describe('cleanOcrText', () => {
  it('joins wrapped lines and keeps paragraphs', () => {
    expect(cleanOcrText('Buy milk and\neggs from the\nshop\n\nCall   Riya\n')).toBe('Buy milk and eggs from the shop\n\nCall Riya');
  });
  it('returns an empty string for blank output', () => {
    expect(cleanOcrText(' \n\n \n')).toBe('');
  });
});
