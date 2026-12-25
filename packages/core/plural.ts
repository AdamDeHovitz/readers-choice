/** "book" for 1, "books" otherwise. Pass `many` when it isn't just an "s". */
export function plural(n: number, one: string, many = `${one}s`): string {
  return n === 1 ? one : many;
}

/** "1 book", "3 books", "1,204 pages". */
export function count(n: number, one: string, many?: string): string {
  return `${n.toLocaleString("en-US")} ${plural(n, one, many)}`;
}
