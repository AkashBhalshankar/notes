let enabled = true;
export const setHaptics = (on: boolean) => { enabled = on; };
/** Android Chrome only; silently ignored elsewhere. */
export function haptic(ms = 10) {
  if (enabled && 'vibrate' in navigator) navigator.vibrate(ms);
}
