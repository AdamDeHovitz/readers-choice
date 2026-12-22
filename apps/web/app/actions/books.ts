"use server";

import * as books from "@/server/operations/books";
import { serverAction } from "@/app/_operations/server-action";

export const searchBooks = serverAction(books.searchBooks);
