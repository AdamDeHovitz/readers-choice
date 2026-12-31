/**
 * The book catalog's file: one book a line, most read first, its fields
 * separated by tabs and lists by "|". Imports nothing, so that Node can run
 * scripts/build-book-catalog.ts as it is.
 */

export interface CatalogBook {
  workId: string;
  title: string;
  subtitle: string | null;
  authors: string[];
  coverId: number | null;
  publishedYear: number | null;
  editionCount: number;
  /** Other titles of its English editions, commonest first. */
  otherTitles: string[];
}

export function parseCatalogLine(line: string): CatalogBook {
  const [
    workId,
    title,
    subtitle,
    authors,
    coverId,
    publishedYear,
    editionCount,
    otherTitles,
  ] = line.split("\t");
  const list = (field: string) => (field ? field.split("|") : []);
  return {
    workId,
    title,
    subtitle: subtitle || null,
    authors: list(authors),
    coverId: Number(coverId) || null,
    publishedYear: Number(publishedYear) || null,
    editionCount: Number(editionCount) || 0,
    otherTitles: list(otherTitles),
  };
}

const clean = (text: string) => text.replace(/[\t\n\r|]+/g, " ").trim();

export function formatCatalogLine(book: CatalogBook): string {
  return [
    book.workId,
    clean(book.title),
    clean(book.subtitle ?? ""),
    book.authors.map(clean).join("|"),
    book.coverId ?? "",
    book.publishedYear ?? "",
    book.editionCount,
    book.otherTitles.map(clean).join("|"),
  ].join("\t");
}
