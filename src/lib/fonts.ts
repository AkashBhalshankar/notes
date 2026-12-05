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
