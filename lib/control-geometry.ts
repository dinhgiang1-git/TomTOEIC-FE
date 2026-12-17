export type SegmentBox = { x: number; y: number; width: number; height: number };
export function segmentBox(
  parent: {
    left: number;
    top: number;
    clientLeft: number;
    clientTop: number;
    scrollLeft: number;
    scrollTop: number;
  },
  button: { left: number; top: number; width: number; height: number }
): SegmentBox | null {
  const values = [
    parent.left,
    parent.top,
    parent.clientLeft,
    parent.clientTop,
    parent.scrollLeft,
    parent.scrollTop,
    button.left,
    button.top,
    button.width,
    button.height,
  ];
  if (values.some(v => !Number.isFinite(v)) || button.width <= 0 || button.height <= 0) return null;
  return {
    x: button.left - parent.left - parent.clientLeft + parent.scrollLeft,
    y: button.top - parent.top - parent.clientTop + parent.scrollTop,
    width: button.width,
    height: button.height,
  };
}
export function enabledSegmentIndex(disabled: readonly boolean[], current: number, key: string) {
  const enabled = disabled.map((v, i) => (v ? -1 : i)).filter(i => i >= 0);
  if (!enabled.length) return -1;
  if (key === 'Home') return enabled[0];
  if (key === 'End') return enabled.at(-1)!;
  const at = enabled.indexOf(current);
  return enabled[
    (Math.max(0, at) + (key === 'ArrowLeft' ? -1 : 1) + enabled.length) % enabled.length
  ];
}
