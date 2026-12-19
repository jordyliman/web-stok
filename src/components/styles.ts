// Shared Tailwind class strings. Sizes follow the mobile-first rule:
// inputs and buttons are at least 48px tall (h-12) for easy tapping.
export const inputClass =
  "h-12 w-full rounded-lg border border-zinc-300 bg-white px-3 text-base dark:border-zinc-700 dark:bg-zinc-900";
export const primaryButtonClass =
  "inline-flex h-12 items-center justify-center rounded-lg bg-zinc-900 px-5 text-base font-medium text-white disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900";
export const secondaryButtonClass =
  "inline-flex h-12 items-center justify-center rounded-lg border border-zinc-300 px-5 text-base font-medium disabled:opacity-60 dark:border-zinc-700";
export const dangerButtonClass =
  "inline-flex h-12 items-center justify-center rounded-lg border border-red-300 px-5 text-base font-medium text-red-700 disabled:opacity-60 dark:border-red-800 dark:text-red-400";
export const errorBoxClass =
  "rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300";
export const fieldErrorClass = "text-sm text-red-600";
