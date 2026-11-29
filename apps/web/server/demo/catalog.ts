import { z } from "zod";
import catalogJson from "./catalog.json";

/**
 * The demo club's content (catalog.json): its members, and one "month" per
 * meeting, each a theme and the books nominated for it. buildDemoClub turns
 * it into dated rows.
 *
 * Covers are Open Library URLs, checked when the catalog was written.
 */

/** Meetings the club shows at once: a year of past ones, plus voting and nominating. */
export const PAST_MEETINGS = 12;
export const WINDOW_MEETINGS = PAST_MEETINGS + 2;

const key = z.string().regex(/^[a-z0-9-]+$/, "Keys are lowercase slugs");

const book = z.object({
  key,
  title: z.string().min(1),
  author: z.string().min(1),
  description: z.string().min(1),
  pageCount: z.number().int().positive().nullable(),
  publishedYear: z.number().int(),
  coverUrl: z.string().startsWith("https://covers.openlibrary.org/"),
  /** The nominator's note, shown with the nomination. */
  note: z.string().min(1).optional(),
});

const theme = z.object({
  name: z.string().min(1),
  description: z.string().min(1).nullable(),
});

export const demoCatalogSchema = z
  .object({
    club: z.object({ name: z.string().min(1), description: z.string() }),
    /** The shared account every visitor signs in as. */
    visitor: z.object({ name: z.string().min(1) }),
    /** Made-up members. The first one created the club. */
    members: z
      .array(
        z.object({
          key,
          name: z.string().min(1),
          admin: z.boolean().default(false),
        })
      )
      .min(4),
    meetingDetails: z.array(z.string().min(1)),
    /** Theme suggestions no meeting uses. */
    themeIdeas: z.array(theme),
    /** Shown in rotation; a new one comes up for nominations each month. */
    months: z
      .array(
        z.object({
          key,
          theme,
          books: z.array(book).min(2),
        })
      )
      .min(WINDOW_MEETINGS),
  })
  .superRefine((catalog, ctx) => {
    const unique = (label: string, values: string[]) => {
      const seen = new Set<string>();
      for (const value of values) {
        if (seen.has(value)) {
          ctx.addIssue({
            code: "custom",
            message: `Duplicate ${label}: ${value}`,
          });
        }
        seen.add(value);
      }
    };
    unique(
      "member key",
      catalog.members.map((m) => m.key)
    );
    unique(
      "month key",
      catalog.months.map((m) => m.key)
    );
    unique(
      "book key",
      catalog.months.flatMap((m) => m.books.map((b) => b.key))
    );
    // Theme names are unique per club in the database.
    unique("theme name", [
      ...catalog.months.map((m) => m.theme.name),
      ...catalog.themeIdeas.map((t) => t.name),
    ]);
  });

export type DemoCatalog = z.infer<typeof demoCatalogSchema>;
export type DemoMonth = DemoCatalog["months"][number];
export type DemoBook = DemoMonth["books"][number];

export const demoCatalog: DemoCatalog = demoCatalogSchema.parse(catalogJson);
