import { db } from '../../db/db';
import { createNote } from '../../db/queries';
import { KEEP, GAP_MS, listVersions, recordVersion, restoreVersion } from './versions';

beforeEach(async () => { await db.delete(); await db.open(); });

describe('versions', () => {
  it('skips empty notes and changes within the gap', async () => {
    const n = await createNote({ title: 'a', html: '<p>one</p>', text: 'one' });
    expect(await recordVersion(await db.notes.get(n.id), 1000)).toBe(true);
    expect(await recordVersion({ ...n, html: '<p>two</p>' }, 1000 + GAP_MS - 1)).toBe(false);
    expect(await recordVersion({ ...n, html: '<p>two</p>' }, 1000 + GAP_MS)).toBe(true);
    expect(await recordVersion({ ...n, html: '<p>two</p>' }, 1000 + GAP_MS * 3)).toBe(false); // same content
    expect(await recordVersion(undefined)).toBe(false);
  });
  it('keeps only the last KEEP versions', async () => {
    const n = await createNote({ title: 't', html: '<p>x</p>', text: 'x' });
    for (let i = 0; i < KEEP + 4; i++) await recordVersion({ ...n, html: `<p>${i}</p>` }, 1000 + i * GAP_MS);
    const list = await listVersions(n.id);
    expect(list).toHaveLength(KEEP);
    expect(list[0].html).toBe(`<p>${KEEP + 3}</p>`); // newest first
  });
  it('never snapshots locked notes', async () => {
    const n = await createNote({ title: 'p', html: '', text: '' });
    expect(await recordVersion({ ...n, locked: true, title: 'secret' }, 5000)).toBe(false);
  });
  it('restores an old state and keeps the current one as a version', async () => {
    const n = await createNote({ title: 'v1', html: '<p>old</p>', text: 'old' });
    await recordVersion(await db.notes.get(n.id), 1000);
    await db.notes.update(n.id, { title: 'v2', html: '<p>new</p>', text: 'new' });
    const [old] = await listVersions(n.id);
    await restoreVersion(old, 9_000_000);
    expect((await db.notes.get(n.id))?.html).toBe('<p>old</p>');
    expect((await listVersions(n.id)).some((v) => v.html === '<p>new</p>')).toBe(true);
  });
});
