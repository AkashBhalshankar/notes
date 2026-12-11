/** Every tag gets its own steady colour, worked out from its name, so the same tag always looks the same. */
export function tagColor(tag: string): string {
  let h = 0;
  for (const ch of tag.toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return `hsl(${h} 72% 52%)`;
}
