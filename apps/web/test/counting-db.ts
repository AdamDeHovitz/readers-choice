import type { Db } from "@/server/db";

export type SampleTables = Record<string, object[]>;

export interface QueryStats {
  /** Times the code waited for the database before it could ask for more. */
  rounds: number;
  /** Every query sent, by table. */
  queries: string[];
}

/**
 * A stand-in for the Supabase client that measures how code uses the
 * database. Every query to a table gets the same sample rows, whatever its
 * filters say, so this is for counting and not for checking results
 * (`fakeDb` does that).
 *
 * Queries wait until the code has nothing else to do, then all resolve
 * together, which is one round. Queries sent together share a round; a query
 * that needs an earlier one's answer starts another. Each round costs a trip
 * to the database, so rounds are what a reader waits for.
 */
export function countingDb(tables: SampleTables) {
  const stats: QueryStats = { rounds: 0, queries: [] };
  let waiting: (() => void)[] = [];

  function send(name: string, result: object): Promise<object> {
    stats.queries.push(name);
    return new Promise((resolve) => {
      if (waiting.length === 0) {
        // Runs after every pending promise callback, so queries sent in
        // parallel are all in `waiting` by then.
        setImmediate(() => {
          const round = waiting;
          waiting = [];
          stats.rounds++;
          for (const answer of round) answer();
        });
      }
      waiting.push(() => resolve({ error: null, ...result }));
    });
  }

  function query(name: string, rows: object[]): unknown {
    return new Proxy(
      {},
      {
        get(_, prop: string) {
          if (prop === "then") {
            return (
              resolve: (value: unknown) => void,
              reject: (cause: unknown) => void
            ) =>
              send(name, { data: rows, count: rows.length }).then(
                resolve,
                reject
              );
          }
          if (prop === "single" || prop === "maybeSingle") {
            return () => send(name, { data: rows[0] ?? null });
          }
          return () => query(name, rows);
        },
      }
    );
  }

  const db = {
    from(table: string) {
      const rows = tables[table];
      if (!rows) throw new Error(`countingDb: no sample rows for "${table}"`);
      return query(table, rows);
    },
    rpc: (name: string) => send(`${name}()`, { data: true }),
  } as unknown as Db;

  return { db, stats };
}
