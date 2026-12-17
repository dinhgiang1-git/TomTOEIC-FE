'use client';

import { useLayoutEffect, useRef, useState } from 'react';

// Measure the natural inner block; apply minHeight to its outer wrapper.
// Keep space when content changes, but remeasure after responsive width changes.
export function useStableHeight(enabled = true, fill = false) {
  const ref = useRef<HTMLDivElement>(null);
  const width = useRef(0);
  const [minHeight, setMinHeight] = useState<number>();
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node || !enabled) return;
    const measure = () => {
      // Filling the reserved area must not make its previous height the new
      // natural measurement, especially after switching mobile/desktop widths.
      const previousMinHeight = fill ? node.style.minHeight : '';
      if (fill) node.style.minHeight = '0px';
      const box = node.getBoundingClientRect();
      if (fill) node.style.minHeight = previousMinHeight;
      if (box.width <= 0 || box.height <= 0) return;
      const resized = Math.abs(box.width - width.current) > 1;
      width.current = box.width;
      const height = Math.ceil(box.height);
      setMinHeight(previous => (resized ? height : Math.max(previous ?? 0, height)));
    };
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(node);
    return () => observer?.disconnect();
  }, [enabled, fill]);
  return { ref, minHeight };
}
