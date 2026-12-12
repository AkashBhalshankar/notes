import { decryptText, encryptText, isEncrypted } from './crypto';

describe('backup encryption', () => {
  it('round-trips with the right passphrase', async () => {
    const enc = await encryptText('{"app":"notes","notes":[]}', 'hunter22');
    expect(isEncrypted(enc)).toBe(true);
    expect(enc).not.toContain('"notes":[]');
    expect(await decryptText(enc, 'hunter22')).toBe('{"app":"notes","notes":[]}');
  });
  it('rejects a wrong passphrase', async () => {
    const enc = await encryptText('secret', 'right-pass');
    await expect(decryptText(enc, 'wrong-pass')).rejects.toThrow(/Wrong passphrase/);
  });
  it('does not flag plain backups or junk', () => {
    expect(isEncrypted('{"app":"notes","notes":[]}')).toBe(false);
    expect(isEncrypted('nope')).toBe(false);
  });
});
