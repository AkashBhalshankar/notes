let loaded = false;
/** Hindi and Telugu fonts are bundled but fetched only after the user turns on Indic typing. */
export async function loadIndicFonts() {
  if (loaded) return;
  loaded = true;
  await Promise.all([
    import('@fontsource/noto-sans-devanagari/devanagari-400.css'),
    import('@fontsource/noto-sans-devanagari/devanagari-600.css'),
    import('@fontsource/noto-sans-telugu/telugu-400.css'),
    import('@fontsource/noto-sans-telugu/telugu-600.css'),
  ]);
}

let handLoaded = false;
/** Handwriting fonts (neat, messy, marker) are bundled, and fetched only once a note uses one. */
export function loadHandFonts() {
  if (handLoaded) return;
  handLoaded = true;
  void import('@fontsource/patrick-hand/400.css');
  void import('@fontsource/caveat/600.css');
  void import('@fontsource/permanent-marker/400.css');
}
