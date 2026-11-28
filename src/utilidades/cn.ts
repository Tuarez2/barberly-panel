import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

// Utilidad de shadcn/ui (components.json): une clases y resuelve conflictos de Tailwind.
export function cn(...clases: ClassValue[]): string {
  return twMerge(clsx(clases));
}
