/** Washi tape colours for sticky notes. Index 0 is clear tape. */
export const TAPES: [string, string][] = [
  ['Clear', 'rgba(255, 255, 255, 0.62)'], ['Pink', 'rgba(255, 140, 205, 0.78)'], ['Mint', 'rgba(110, 220, 165, 0.78)'],
  ['Sky', 'rgba(110, 195, 255, 0.78)'], ['Lemon', 'rgba(255, 220, 70, 0.82)'], ['Violet', 'rgba(170, 145, 255, 0.78)'],
  // Patterned tapes are full backgrounds, used as `background: var(--tape)`.
  ['Polka dots', 'radial-gradient(#fff 22%, transparent 24%) 0 0 / 9px 9px, #ff8ccd'],
  ['Stripes', 'repeating-linear-gradient(45deg, #7cc4ff 0 7px, #fff 7px 12px)'],
  ['Checks', 'conic-gradient(#7be0a8 25%, #d9ffe9 0 50%, #7be0a8 0 75%, #d9ffe9 0) 0 0 / 14px 14px'],
  ['Diamonds', 'conic-gradient(from 45deg, #b79cff 25%, #e6dcff 0 50%, #b79cff 0 75%, #e6dcff 0) 0 0 / 12px 12px'],
];
export const STICKERS = ['⭐', '💖', '🔥', '✨', '🌈', '🍀', '📌', '🎧', '☕', '🌸', '💡', '🎯'];
export const MAX_STICKERS = 3;

/** Sticker packs. A note holds up to MAX_STICKERS from any pack. */
export const PACKS: [string, string[]][] = [
  ['Vibes', STICKERS],
  ['Study', ['📚', '✏️', '🧠', '📝', '⏰', '🎓', '📖', '🔬']],
  ['Food', ['🍕', '🍜', '🧋', '🍰', '🥗', '🍔', '🍩', '☕']],
  ['Travel', ['✈️', '🏖️', '🎒', '📍', '🚆', '🗺️', '🏔️', '🧳']],
  ['Memes', ['🔥', '💀', '🫶', '😭', '🤡', '🗿', '👀', '💅']],
  seasonPack(new Date()),
];

/** A pack that follows the calendar: Diwali, Holi, Christmas and new year, monsoon, otherwise festive basics. */
export function seasonPack(d: Date): [string, string[]] {
  const m = d.getMonth() + 1;
  if (m === 10 || m === 11) return ['Diwali', ['🪔', '🎆', '🎇', '✨', '🪅', '🍬', '🧨', '🏮']];
  if (m === 3) return ['Holi', ['🎨', '🌈', '💦', '🌸', '🎉', '😄', '🍬', '☀️']];
  if (m === 12 || m === 1) return ['Winter', ['🎄', '⛄', '🎁', '🎅', '❄️', '🥂', '🕯️', '🧣']];
  if (m >= 6 && m <= 9) return ['Monsoon', ['🌧️', '☔', '🌈', '🐸', '☕', '🍵', '🌱', '⛈️']];
  return ['Summer', ['☀️', '🍉', '🥭', '🏖️', '🕶️', '🍦', '🌴', '🧊']];
}
export const FRAMES: [NonNullable<import('../../db/types').Note['frame']> | '', string][] = [['', 'None'], ['dashed', 'Dashed'], ['frame', 'Frame'], ['squiggle', 'Squiggle'], ['corners', 'Corners']];
export const STAMPS: [NonNullable<import('../../db/types').Note['stamp']> | '', string][] = [['', 'None'], ['done', 'DONE'], ['urgent', 'URGENT'], ['idea', 'IDEA']];
export const MOOD_EMOJI = ['😴', '😕', '😌', '😄', '🤩'];
export const COVERS = ['linear-gradient(135deg,#7cc4ff,#b79cff 60%,#ff8ccd)', 'linear-gradient(135deg,#ffd86b,#ff8a65)', 'linear-gradient(135deg,#7be0a8,#3fb0c9)', 'linear-gradient(135deg,#ff9ac8,#ffd0a0)', 'linear-gradient(135deg,#2a3b7a,#7a4fb5)'];

/** Soft two-tone card backgrounds. A note holds one by index. */
export const GRADS: [string, string][] = [
  ['Peach', 'linear-gradient(160deg, #ffe3d1, #ffc9d9)'], ['Sky', 'linear-gradient(160deg, #d9ecff, #c9f0ff)'],
  ['Mint', 'linear-gradient(160deg, #d8f7e3, #fff6c8)'], ['Lilac', 'linear-gradient(160deg, #e7dcff, #ffd9f2)'],
  ['Sunset', 'linear-gradient(160deg, #ffd29a, #ff9fb8)'], ['Ocean', 'linear-gradient(160deg, #b9e4ff, #b9ffd9)'],
];
export const TITLE_FX: [NonNullable<import('../../db/types').Note['titleFx']> | '', string][] = [['', 'None'], ['neon', 'Neon'], ['outline', 'Outline'], ['shadow', 'Shadow'], ['gradient', 'Gradient']];
export const TITLE_EMOJI = ['⭐', '💡', '📌', '🔥', '❤️', '🎯', '📚', '🛒', '✈️', '🎂', '💰', '🧠', '🏠', '💼', '🎵', '🌱'];
export const SIZES: [1 | 2 | 0, string][] = [[0, 'Normal'], [1, 'Large'], [2, 'Extra large']];
