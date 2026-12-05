import { useEffect, useState } from 'react';
import { db } from '../../db/db';

/** Object URL for an attachment blob; revoked on change or unmount. */
export function useAttachmentUrl(id?: string): string | undefined {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!id) { setUrl(undefined); return; }
    let cancelled = false, made: string | undefined;
    db.attachments.get(id).then((a) => {
      if (cancelled || !a) return;
      made = URL.createObjectURL(a.blob);
      setUrl(made);
    });
    return () => { cancelled = true; if (made) URL.revokeObjectURL(made); };
  }, [id]);
  return url;
}
