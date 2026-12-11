import { useEffect } from 'react';
import { create } from 'zustand';

interface AlertState { open?: { msg: string; ok: string; cancel: string; destructive: boolean; resolve: (v: boolean) => void }; }
const useAlert = create<AlertState>(() => ({}));

/** iOS-style alert in place of window.confirm. Resolves true when the user confirms. */
export function askConfirm(msg: string, opts: { ok?: string; cancel?: string; destructive?: boolean } = {}): Promise<boolean> {
  return new Promise((resolve) => {
    useAlert.getState().open?.resolve(false);
    useAlert.setState({ open: { msg, ok: opts.ok ?? 'OK', cancel: opts.cancel ?? 'Cancel', destructive: opts.destructive ?? true, resolve } });
  });
}

export function AlertHost() {
  const open = useAlert((s) => s.open);
  const done = (v: boolean) => { open?.resolve(v); useAlert.setState({ open: undefined }); };
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && done(false);
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  if (!open) return null;
  return (
    <div className="backdrop-in fixed inset-0 z-[95] grid place-items-center bg-black/40 p-6" onClick={() => done(false)}>
      <div role="alertdialog" aria-modal="true" aria-label={open.msg} onClick={(e) => e.stopPropagation()} className="alert-box w-full max-w-[17rem] overflow-hidden rounded-2xl bg-card text-center shadow-2xl">
        <p className="px-5 py-5 text-[15px] font-medium leading-snug">{open.msg}</p>
        <div className="grid grid-cols-2 border-t border-line text-[17px]">
          <button autoFocus className="press border-r border-line py-3 text-accent" onClick={() => done(false)}>{open.cancel}</button>
          <button className={`press py-3 font-semibold ${open.destructive ? 'text-[#e5484d]' : 'text-accent'}`} onClick={() => done(true)}>{open.ok}</button>
        </div>
      </div>
    </div>
  );
}
