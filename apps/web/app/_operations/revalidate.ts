import "server-only";
import { revalidatePath } from "next/cache";
import type { InvalidationKey } from "@readers-choice/contract/keys";

/**
 * Revalidate the web pages behind each key, whichever client made the
 * change, so a write from the mobile app also refreshes the website. Each
 * path is revalidated with the pages nested under it.
 */
export function revalidateKeys(keys: readonly InvalidationKey[]): void {
  for (const key of keys) {
    for (const path of pathsFor(key)) revalidatePath(path, "layout");
  }
}

/** The pages (and the pages nested under them) that show a key's data. */
export function pathsFor(key: InvalidationKey): string[] {
  switch (key[0]) {
    case "me":
      switch (key[1]) {
        case "clubs":
          return ["/dashboard"];
        case "email":
          // The pages that ask someone to verify it.
          return ["/dashboard", "/browse", "/settings", "/join"];
        case "connectedApps":
        case "blocked":
          return ["/settings"];
        case "notifications":
          // Only the app has notifications, and their settings.
          return [];
        case "libraries":
          // Meetings show each book's wait at them.
          return ["/settings", "/meetings"];
      }
    case "clubs":
      return ["/browse"];
    case "moderation":
      // Settings says how many are waiting.
      return ["/moderation", "/settings"];
    case "meeting":
      return [`/meetings/${key[1]}`];
    case "club":
      if (key.length === 2) {
        // Membership decides who sees and votes on the club's meetings.
        return [`/book-clubs/${key[1]}`, "/meetings"];
      }
      switch (key[2]) {
        case "meetings":
          // The club home and schedule, and the meeting pages.
          return [`/book-clubs/${key[1]}`, "/meetings"];
        case "members":
          return [`/book-clubs/${key[1]}/members`];
        case "themes":
          // The club home says how many themes are waiting for an answer.
          return [`/book-clubs/${key[1]}`];
        case "books":
          // The Club ranking page lists the ones nominated again and again.
          return [
            `/book-clubs/${key[1]}/books`,
            `/book-clubs/${key[1]}/global-rankings`,
          ];
        case "rankings":
          return [
            `/book-clubs/${key[1]}/rankings`,
            `/book-clubs/${key[1]}/global-rankings`,
          ];
        case "yearReview":
          return [`/book-clubs/${key[1]}/year-review`];
      }
  }
}
