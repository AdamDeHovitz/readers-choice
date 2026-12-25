import { globSync, readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { z } from "zod";
import { contracts } from "@readers-choice/contract";

/**
 * What the website can do and the mobile app can't. Everything on the
 * website is either in the app or listed in apps/mobile/parity.json with a
 * reason; mobile-parity.test.ts fails otherwise, so a feature can't ship on
 * the web alone without anyone deciding that.
 *
 * "Everything" is every operation and each field it takes, every server action that isn't an
 * operation yet, every route handler outside the app's own API, and every
 * page.
 */
const reason = z.string().trim().min(1);

export const ledgerSchema = z.strictObject({
  /** Gaps to close: feature -> what it's waiting for. */
  missing: z.record(z.string(), reason),
  /** Never coming to the app: feature -> why not. */
  webOnly: z.record(z.string(), reason),
  /** Web page -> the app's screen for it, a file under apps/mobile/src/app. */
  screens: z.record(z.string(), z.string()),
});
export type Ledger = z.output<typeof ledgerSchema>;

const ROOT = path.join(__dirname, "..");
const WEB_APP = path.join(ROOT, "apps/web/app");
const MOBILE_SRC = path.join(ROOT, "apps/mobile/src");

const read = (...parts: string[]) => readFileSync(path.join(...parts), "utf8");

export function readLedger(): Ledger {
  return ledgerSchema.parse(JSON.parse(read(ROOT, "apps/mobile/parity.json")));
}

/** Contracts the app imports from the given source, e.g. "themes.suggestTheme". */
export function contractImports(source: string): string[] {
  const statements = source.matchAll(
    /import\s*\{([^}]*)\}\s*from\s*"@readers-choice\/contract\/([\w-]+)"/g
  );
  return [...statements].flatMap(([, names, file]) => {
    // year-review.ts is the yearReview domain.
    const domain = file.replace(/-(\w)/g, (_, c: string) => c.toUpperCase());
    return names
      .split(",")
      .map((name) => name.trim().split(/\s+as\s+/)[0])
      .filter((name) => name && !name.startsWith("type "))
      .map((name) => `${domain}.${name}`);
  });
}

/** Every property set in an object literal: `{ book: x }` or `{ book }`. */
export function fieldsSet(source: string): Set<string> {
  const fields = new Set<string>();
  const visit = (node: ts.Node) => {
    if (
      ts.isPropertyAssignment(node) ||
      ts.isShorthandPropertyAssignment(node)
    ) {
      if (ts.isIdentifier(node.name) || ts.isStringLiteral(node.name)) {
        fields.add(node.name.text);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(
    ts.createSourceFile(
      "app.tsx",
      source,
      ts.ScriptTarget.Latest,
      false,
      ts.ScriptKind.TSX
    )
  );
  return fields;
}

/**
 * Every operation's name, and whether the app's code imports its contract.
 * For those it does, also each input field ("meetings.create book"), and
 * whether a file that imports the contract sets it: an option added to an
 * operation the app already has is a feature too. It goes by file, so a field
 * two operations share can hide a gap, and a field built elsewhere looks missing.
 */
export function operationsInApp(): Map<string, boolean> {
  const files = globSync("**/*.{ts,tsx}", { cwd: MOBILE_SRC })
    .filter((file) => !/\.test\.tsx?$/.test(file))
    .map((file) => read(MOBILE_SRC, file))
    .map((source) => ({
      fields: fieldsSet(source),
      imports: contractImports(source),
    }));
  return new Map(
    Object.entries(contracts).flatMap(([domain, exports]) =>
      Object.entries(exports).flatMap(([exportName, contract]) => {
        const users = files.filter(({ imports }) =>
          imports.includes(`${domain}.${exportName}`)
        );
        const inputs = users.length > 0 ? inputFields(contract.input) : [];
        return [
          [contract.name, users.length > 0] as const,
          ...inputs.map(
            (field) =>
              [
                `${contract.name} ${field}`,
                users.some(({ fields }) => fields.has(field)),
              ] as const
          ),
        ];
      })
    )
  );
}

function inputFields(input: z.ZodType): string[] {
  const { properties } = z.toJSONSchema(input, {
    io: "input",
    unrepresentable: "any",
  });
  return Object.keys(properties ?? {});
}

/**
 * A "use server" file's exports that don't wrap an operation. Types don't
 * count. An export it can't name (`export { x }`, `export default`) is
 * returned whole, so it's reported rather than missed.
 */
export function plainActions(source: string): string[] {
  const exports = source.matchAll(
    /^export (?!type |interface )(?:(?:async function|function|const|let) (\w+)(\s*=\s*serverAction\()?|.*)/gm
  );
  return [...exports]
    .filter(([, , wraps]) => !wraps)
    .map(([line, name]) => name ?? line);
}

/** Server actions that aren't operations, which the app has no way to call. */
export function webOnlyActions(): string[] {
  return globSync("actions/*.ts", { cwd: WEB_APP })
    .filter((file) => !file.endsWith(".test.ts"))
    .flatMap((file) =>
      plainActions(read(WEB_APP, file)).map(
        (name) => `action ${path.basename(file, ".ts")}.${name}`
      )
    );
}

/**
 * Route handlers outside /api/v1, which is the app's own API: things like
 * creating an account, which the website does without a server action.
 */
export function webRoutes(): string[] {
  return globSync(["**/route.ts", ".well-known/**/route.ts"], { cwd: WEB_APP })
    .map((file) => `route /${path.dirname(file).split(path.sep).join("/")}`)
    .filter((route) => !route.startsWith("route /api/v1/"));
}

/** Every page by its URL, e.g. "page /book-clubs/[id]/schedule". */
export function webPages(): string[] {
  return globSync("**/page.tsx", { cwd: WEB_APP }).map((file) => {
    const segments = path
      .dirname(file)
      .split(path.sep)
      .filter((segment) => segment !== "." && !/^\(.*\)$/.test(segment));
    return `page /${segments.join("/")}`;
  });
}

export function screenExists(file: string): boolean {
  return globSync("**/*.tsx", { cwd: path.join(MOBILE_SRC, "app") }).includes(
    file
  );
}

/** What the website has, by kind. */
export interface WebFeatures {
  /** Operation name -> whether the app has it. */
  operations: Map<string, boolean>;
  actions: string[];
  routes: string[];
  pages: string[];
}

/** Problems with the ledger, each saying how to fix it. Empty when it's right. */
export function parityProblems(
  ledger: Ledger,
  web: WebFeatures,
  hasScreen: (file: string) => boolean
): string[] {
  const inApp = new Map(web.operations);
  for (const feature of [...web.actions, ...web.routes]) {
    inApp.set(feature, false);
  }
  for (const page of web.pages) inApp.set(page, page in ledger.screens);

  const listed = [
    ...Object.keys(ledger.missing),
    ...Object.keys(ledger.webOnly),
  ];
  const problems: string[] = [];
  for (const [feature, present] of inApp) {
    if (!present && !listed.includes(feature)) {
      problems.push(
        `"${feature}" is on the website but not in the mobile app. Add it to the app, or list it in apps/mobile/parity.json: under "missing" with what it's waiting for, or "webOnly" with why the app will never have it.`
      );
    }
    if (present && listed.includes(feature)) {
      problems.push(
        `"${feature}" is in the mobile app now. Delete its line under "missing" or "webOnly" in apps/mobile/parity.json.`
      );
    }
  }
  for (const feature of [...listed, ...Object.keys(ledger.screens)]) {
    if (!inApp.has(feature)) {
      problems.push(
        `"${feature}" is in apps/mobile/parity.json but not on the website. It was renamed, removed, or became an operation: update its line.`
      );
    }
  }
  for (const feature of Object.keys(ledger.missing)) {
    if (feature in ledger.webOnly) {
      problems.push(`"${feature}" is under both "missing" and "webOnly".`);
    }
  }
  for (const [page, file] of Object.entries(ledger.screens)) {
    if (!hasScreen(file)) {
      problems.push(
        `"${page}" names the screen ${file}, which isn't in apps/mobile/src/app.`
      );
    }
  }
  return problems;
}
