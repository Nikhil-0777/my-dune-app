import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const focusRing =
  "focus-visible:outline-none focus-visible:ring focus-visible:ring-ring-shadow focus-visible:ring-offset-0";
export const focusRingDestructive =
  "focus-visible:outline-none focus-visible:ring focus-visible:ring-ring-destructive-shadow focus-visible:ring-offset-0";

export const formElementBase =
  "rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-xs transition-colors outline-none placeholder:text-muted-foreground";
export const hoverState = "hover:border-ring/40";
export const focusState = "focus:border-ring focus:ring focus:ring-ring-shadow/50";
export const filledState = "not-placeholder-shown:text-foreground";
export const invalidState =
  "aria-invalid:border-destructive aria-invalid:ring aria-invalid:ring-ring-destructive-shadow/50";
export const disabledState =
  "disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground disabled:opacity-70";

export const getPortalContainer = () => (typeof document === "undefined" ? undefined : document.body);
