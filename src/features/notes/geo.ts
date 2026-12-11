/** Ask the device for its position once. Resolves null when unsupported, denied or too slow. Nothing leaves the device. */
export function locate(): Promise<{ lat: number; lon: number } | null> {
  return new Promise((resolve) => {
    if (!('geolocation' in navigator)) { resolve(null); return; }
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: Math.round(p.coords.latitude * 1e5) / 1e5, lon: Math.round(p.coords.longitude * 1e5) / 1e5 }),
      () => resolve(null),
      { timeout: 8000, maximumAge: 600_000 },
    );
  });
}

/** 17.4435° N, 78.3772° E */
export function formatGeo(g: { lat: number; lon: number }): string {
  return `${Math.abs(g.lat).toFixed(4)}° ${g.lat >= 0 ? 'N' : 'S'}, ${Math.abs(g.lon).toFixed(4)}° ${g.lon >= 0 ? 'E' : 'W'}`;
}
