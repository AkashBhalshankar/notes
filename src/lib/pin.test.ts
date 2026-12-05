import { createLock, encryptHtml, hashPin, packLock, unlock, unpackLock, validPin } from './pin';

describe('pin', () => {
  it('validates 4 to 6 digits', () => {
    expect(validPin('1234')).toBe(true);
    expect(validPin('123456')).toBe(true);
    expect(['123', '1234567', 'abcd', '12 34'].some(validPin)).toBe(false);
  });
  it('hash is salted and never the raw pin', async () => {
    const a = await hashPin('1234', btoa('saltsaltsaltsalt'));
    const b = await hashPin('1234', btoa('othersaltothersa'));
    expect(a).not.toBe(b);
    expect(a).not.toContain('1234');
  });
  it('encrypts fields with the body, and still reads old html-only payloads', async () => {
    const { meta, key } = await createLock('4821');
    const locked = await encryptHtml(key, meta, packLock('<p>x</p>', { amount: 500 }));
    expect(locked.data).not.toContain('amount');
    expect(await unlock('4821', locked)).toMatchObject({ html: '<p>x</p>', fields: { amount: 500 } });
    expect(unpackLock('<p>legacy</p>')).toEqual({ html: '<p>legacy</p>', fields: {} });
  });
  it('encrypts and unlocks; wrong pin fails', async () => {
    const { meta, key } = await createLock('4821');
    const locked = await encryptHtml(key, meta, '<p>secret ₹500</p>');
    expect(locked.data).not.toContain('secret');
    expect((await unlock('4821', locked))?.html).toBe('<p>secret ₹500</p>');
    expect(await unlock('0000', locked)).toBeNull();
  });
});
