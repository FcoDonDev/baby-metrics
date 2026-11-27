const dec = (n: number, digits: number) => n.toFixed(digits).replace('.', ',');

/** YYYY-MM-DD → DD-MM-YYYY (Chile). */
export function formatDate(ymd: string): string {
  const [y, m, d] = ymd.split('-');
  return `${d}-${m}-${y}`;
}

export function formatPercentile(p: number): string {
  if (p < 0.1) return '< P0,1';
  if (p > 99.9) return '> P99,9';
  if (p < 1 || p > 99) return `P${dec(p, 1)}`;
  return `P${Math.round(p)}`;
}

export function formatZ(z: number): string {
  const s = dec(Math.abs(z), 2);
  return z > 0.005 ? `+${s}` : z < -0.005 ? `−${s}` : '0,00';
}

export function formatValue(value: number, unit: 'cm' | 'kg'): string {
  return `${dec(value, unit === 'kg' ? 2 : 1)} ${unit}`;
}
