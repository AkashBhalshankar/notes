import { useEffect, useRef, useState } from 'react';

/** Column count from container width: 2 on phones, up to 5 on desktop. */
export function useColumns(list: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const [cols, setCols] = useState(2);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      const w = e.contentRect.width;
      setCols(w < 600 ? 2 : w < 800 ? 3 : w < 1000 ? 4 : 5);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, cols: list ? 1 : cols };
}
