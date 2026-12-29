import type { Span } from './types.ts';

/** 24 for whole dirhams, 24.50 for the others. */
export const money = (fils: number): string => (fils % 100 === 0 ? String(fils / 100) : (fils / 100).toFixed(2));
export const aed = (fils: number): string => `AED ${money(fils)}`;
/** For sums that nobody counts to the coin: 5,412. */
export const dirhams = (fils: number): string => Math.round(fils / 100).toLocaleString('en');

const two = (n: number) => String(n).padStart(2, '0');
/** The time of the city: milliseconds since the first midnight. Nothing as long as nobody has told us. */
export const clock = (ms: number): string => {
  if (ms <= 0) return '';
  const minutes = Math.floor(ms / 60_000);
  return `${two(Math.floor(minutes / 60) % 24)}:${two(minutes % 60)}`;
};
export const span = ([low, high]: Span): string => (clock(low) === clock(high) ? clock(low) : `${clock(low)}–${clock(high)}`);
export const metres = (m: number): string =>
  m < 950 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(1)} km`;
/** For a countdown: 4:05, or 38 s. */
export const rest = (ms: number): string => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return s >= 60 ? `${Math.floor(s / 60)}:${two(s % 60)}` : `${s} s`;
};
export const minutesLeft = (ms: number): number => Math.max(0, Math.ceil(ms / 60_000));
/** The lift passes the lobby first. */
export const storey = (floor: number): string => (floor < 0.6 ? 'Lobby' : `Floor ${Math.round(floor)}`);
export const plural = (n: number, one: string, many = `${one}s`): string => `${n.toLocaleString('en')} ${n === 1 ? one : many}`;
