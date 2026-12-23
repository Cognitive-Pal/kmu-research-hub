import { clsx } from "clsx"
import { twMerge } from "tailwind-merge"
import type { ClassValue } from "clsx"

/** Joins class names; a later Tailwind class wins over an earlier one it conflicts with. */
export const cn = (...inputs: Array<ClassValue>) => twMerge(clsx(inputs))
