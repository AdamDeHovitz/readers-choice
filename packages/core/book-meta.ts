/**
 * A book's compact details line, "320 pages · Published 1999", or null
 * when both are missing. Both apps show it under a book's title.
 */
export function bookMetaLine({
  pageCount,
  publishedYear,
}: {
  pageCount: number | null;
  publishedYear: number | null;
}): string | null {
  const parts = [
    pageCount ? `${pageCount} pages` : null,
    publishedYear ? `Published ${publishedYear}` : null,
  ].filter((part) => part !== null);
  return parts.length > 0 ? parts.join(" · ") : null;
}

/** Whether two books read as the same one, whatever their Open Library ids. */
export function isSameBook(
  a: { title: string; author: string },
  b: { title: string; author: string }
): boolean {
  return (
    a.title.toLowerCase() === b.title.toLowerCase() &&
    a.author.toLowerCase() === b.author.toLowerCase()
  );
}
