let enabled = true;
export const setHaptics = (on: boolean) => { enabled = on; };
/** Android Chrome only; silently ignored elsewhere. Pass an array for a pattern. */
export function haptic(ms: number | number[] = 10) {
  if (enabled && 'vibrate' in navigator) navigator.vibrate(ms);
}
