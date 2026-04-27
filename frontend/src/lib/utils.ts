import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatQuantity(value: number | string | null | undefined, maxFractionDigits = 3) {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return '0';

  const factor = 10 ** maxFractionDigits;
  const rounded = Math.round((num + Number.EPSILON) * factor) / factor;

  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxFractionDigits,
  }).format(rounded);
}
