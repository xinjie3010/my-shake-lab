/**
 * Decimal-safe arithmetic helpers for ingredient quantities, scoop increments,
 * nutrition values, and MYR currency calculations.
 * Uses integer scaling (10^6) to prevent IEEE-754 floating-point drift (e.g. 0.1 + 0.2).
 */

const SCALE = 1_000_000;

export function toScaled(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * SCALE);
}

export function fromScaled(s: number, decimals = 4): number {
  const factor = Math.pow(10, decimals);
  return Math.round((s / SCALE) * factor) / factor;
}

export function decAdd(a: number, b: number, decimals = 4): number {
  return fromScaled(toScaled(a) + toScaled(b), decimals);
}

export function decSub(a: number, b: number, decimals = 4): number {
  return fromScaled(toScaled(a) - toScaled(b), decimals);
}

export function decMul(a: number, b: number, decimals = 4): number {
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  const factor = Math.pow(10, decimals);
  // Multiply using high precision and round cleanly
  return Math.round((a * b + Number.EPSILON) * factor) / factor;
}

export function decDiv(a: number, b: number, decimals = 4): number {
  if (!Number.isFinite(a) || !Number.isFinite(b) || b === 0) return 0;
  const factor = Math.pow(10, decimals);
  return Math.round((a / b + Number.EPSILON) * factor) / factor;
}

export function decSum(values: number[], decimals = 4): number {
  const totalScaled = values.reduce((acc, val) => acc + toScaled(val), 0);
  return fromScaled(totalScaled, decimals);
}

export function roundCurrency(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

export function formatCurrency(amount: number | null | undefined, currency = 'MYR'): string {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) {
    return 'Unknown';
  }
  const symbol = currency === 'MYR' ? 'RM ' : `${currency} `;
  return `${symbol}${roundCurrency(amount).toFixed(2)}`;
}

export function formatQuantity(qty: number): string {
  const rounded = fromScaled(toScaled(qty), 2);
  if (Number.isInteger(rounded)) return String(rounded);
  return String(rounded);
}
