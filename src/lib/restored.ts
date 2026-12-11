/** Notes just brought back from Trash or Archive. NoteCard plays an unfold animation for these ids once. */
const ids = new Map<string, number>();
export function markRestored(list: string[]) { const t = Date.now(); list.forEach((id) => ids.set(id, t)); }
export function wasRestored(id: string): boolean {
  const t = ids.get(id);
  if (t === undefined) return false;
  if (Date.now() - t > 2500) { ids.delete(id); return false; }
  return true;
}
