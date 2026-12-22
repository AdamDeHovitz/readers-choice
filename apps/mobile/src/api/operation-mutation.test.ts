import {
  MutationObserver,
  QueryClient,
  QueryObserver,
} from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { toggleThemeUpvote } from "@readers-choice/contract/themes";
import { OperationError } from "./operation-error";
import { operationMutationOptions } from "./operation-mutation";

const A = "00000000-0000-4000-8000-00000000000a";
const B = "00000000-0000-4000-8000-00000000000b";
const queryKey = ["themes"];
type Votes = Record<string, boolean>;

const settle = () => new Promise((resolve) => setTimeout(resolve, 5));

describe("overlapping optimistic writes", () => {
  let server: Votes;
  let offline: boolean;
  let client: QueryClient;
  let seen: Votes[];
  /** Finish the write for a theme, as a success or a failure. */
  let finish: Record<string, (ok: boolean) => void>;

  const shown = () => client.getQueryData<Votes>(queryKey);

  function upvote(themeId: string) {
    const toggle = (votes: Votes) => ({ ...votes, [themeId]: !votes[themeId] });
    const run = vi.fn(
      () =>
        new Promise((resolve, reject) => {
          finish[themeId] = (ok) => {
            if (!ok) return reject(new OperationError("unavailable", "No"));
            server = toggle(server);
            resolve({ data: { upvoted: true }, invalidate: [queryKey] });
          };
        })
    );
    const observer = new MutationObserver(
      client,
      operationMutationOptions<typeof toggleThemeUpvote, Votes>(
        client,
        run as never,
        toggleThemeUpvote,
        { queryKey, update: toggle, undo: toggle }
      )
    );
    observer.mutate({ themeId }).catch(() => {});
  }

  beforeEach(async () => {
    server = { [A]: false, [B]: false };
    offline = false;
    finish = {};
    seen = [];
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    new QueryObserver<Votes>(client, {
      queryKey,
      queryFn: async () => {
        if (offline) throw new Error("offline");
        return { ...server };
      },
    }).subscribe(({ data }) => data && seen.push(data));
    await settle();
    upvote(A);
    upvote(B);
    await settle();
  });

  it("shows both at once", () => {
    expect(shown()).toEqual({ [A]: true, [B]: true });
  });

  it("never flips the second back when the first finishes", async () => {
    seen = [];
    finish[A](true);
    await settle();
    finish[B](true);
    await settle();
    expect(seen.every((votes) => votes[B])).toBe(true);
    expect(shown()).toEqual({ [A]: true, [B]: true });
  });

  it("undoes only the one that failed", async () => {
    finish[A](false);
    await settle();
    expect(shown()).toEqual({ [A]: false, [B]: true });
    finish[B](true);
    await settle();
    expect(shown()).toEqual({ [A]: false, [B]: true });
  });

  it("undoes both when both fail offline", async () => {
    offline = true;
    finish[A](false);
    await settle();
    finish[B](false);
    await settle();
    expect(shown()).toEqual({ [A]: false, [B]: false });
  });
});
