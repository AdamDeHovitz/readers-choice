import "server-only";

/** A trimmed string, or null when missing or blank. */
export function optionalText(value: string | null | undefined): string | null {
  return value?.trim() || null;
}
