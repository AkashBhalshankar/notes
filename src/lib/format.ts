/** 1234567 -> "₹12,34,567" (Indian digit grouping). Keeps two decimals only when needed. */
export function formatINR(n: number): string {
  const abs = Math.abs(n);
  const [int, dec] = abs.toFixed(Number.isInteger(abs) ? 0 : 2).split('.');
  const last3 = int.slice(-3);
  const rest = int.slice(0, -3);
  const grouped = rest ? `${rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${last3}` : last3;
  return `${n < 0 ? '-' : ''}₹${grouped}${dec ? '.' + dec : ''}`;
}
