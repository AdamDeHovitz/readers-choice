import { z } from "zod";
import { defineContract } from "./operation";
import { foundBook } from "./schemas";

export const searchBooks = defineContract({
  name: "books.search",
  kind: "query",
  description:
    "Search Open Library for books by title, author or both. Returns up to five, one per book rather than per edition. Pass a result's externalId, externalSource and title to nominate it.",
  input: z.object({ query: z.string().trim().max(200) }),
  output: z.object({ books: z.array(foundBook) }),
});
