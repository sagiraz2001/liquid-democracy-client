import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

/** Joins class names; when two Tailwind classes conflict, the last one wins. */
export function cn(...classes) {
  return twMerge(clsx(classes))
}
