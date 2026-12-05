import { nameFromLinkedIn, parseQr } from './qr';

describe('parseQr', () => {
  it('reads a vCard', () => {
    const r = parseQr('BEGIN:VCARD\r\nVERSION:3.0\r\nN:Sharma;Priya;;;\r\nFN:Priya Sharma\r\nORG:Acme Labs\r\nTEL;TYPE=CELL:+91 98765 43210\r\nEMAIL:priya@acme.dev\r\nURL:https://www.linkedin.com/in/priya-sharma-1a2b3c\r\nEND:VCARD');
    expect(r).toMatchObject({ kind: 'vcard', name: 'Priya Sharma', company: 'Acme Labs', phone: '+91 98765 43210', email: 'priya@acme.dev', linkedin: 'https://www.linkedin.com/in/priya-sharma-1a2b3c' });
  });
  it('builds the name from N when FN is missing, and unfolds long lines', () => {
    expect(parseQr('BEGIN:VCARD\nN:Rao;Kiran\nEMAIL:k@x.in\nEND:VCARD').name).toBe('Kiran Rao');
    expect(parseQr('BEGIN:VCARD\nFN:Anita\n Desai\nEND:VCARD').name).toBe('AnitaDesai');
  });
  it('reads a MECARD', () => {
    expect(parseQr('MECARD:N:Mehta,Rahul;TEL:9811122233;EMAIL:r@m.com;ORG:Zeta;;')).toMatchObject({ kind: 'mecard', name: 'Rahul Mehta', phone: '9811122233', email: 'r@m.com', company: 'Zeta' });
  });
  it('LinkedIn profile URL: keeps the link and guesses the name', () => {
    expect(parseQr('https://in.linkedin.com/in/aarav-nair-92b4a1')).toMatchObject({ kind: 'linkedin', name: 'Aarav Nair', linkedin: 'https://in.linkedin.com/in/aarav-nair-92b4a1' });
    expect(nameFromLinkedIn('https://www.linkedin.com/in/meera')).toBe('Meera');
    expect(nameFromLinkedIn('https://example.com/x')).toBeUndefined();
  });
  it('plain URL and ticket-only codes', () => {
    expect(parseQr('https://conf.example.com/t/9')).toMatchObject({ kind: 'url', url: 'https://conf.example.com/t/9' });
    expect(parseQr('TICKET-7788-AB')).toMatchObject({ kind: 'unknown', raw: 'TICKET-7788-AB' });
  });
});
