/** Joins class names, skipping empty values. */
export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

/** Default bottom gap for form fields, unless the caller passes its own mb-* class. */
export function fieldGap(className?: string): string {
  return /(^|\s)mb-/.test(className ?? "") ? "" : "mb-5";
}
