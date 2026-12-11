/** Where the tapped note card sat, so the editor can grow out of it. Used once, within a moment of the tap. */
let rect: { x: number; y: number; w: number; h: number; t: number } | null = null;
export function setOpenFrom(r: DOMRect) { rect = { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, t: Date.now() }; }
export function takeOpenFrom() {
  const r = rect; rect = null;
  return r && Date.now() - r.t < 800 ? r : null;
}
