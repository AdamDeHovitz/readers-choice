import {
  MutationObserver,
  QueryClient,
  QueryObserver,
} from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  saveRanking,
  setVote,
  setVotingMethod,
} from "@readers-choice/contract/meetings";
import type {
  InputOf,
  OperationContract,
} from "@readers-choice/contract/operation";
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
        { queryKey, update: toggle }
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

describe("ballot writes from different operations", () => {
  const A1 = "00000000-0000-4000-8000-0000000000a1";
  const B1 = "00000000-0000-4000-8000-0000000000b1";
  const key = ["meeting", "m1"];
  interface Ballot {
    method: "approval" | "ranked";
    ranking: string[];
    votes: string[];
  }
  let server: Ballot;
  let offline: boolean;
  let client: QueryClient;
  let sent: string[];
  let finish: (() => void)[];

  const shown = () => client.getQueryData<Ballot>(key);

  /** Make a write that the server applies, or that fails while offline. */
  function write<C extends OperationContract>(
    contract: C,
    input: InputOf<C>,
    update: (ballot: Ballot) => Ballot
  ) {
    const run = () =>
      new Promise((resolve, reject) => {
        sent.push(contract.name);
        finish.push(() => {
          if (offline) return reject(new OperationError("unavailable", "No"));
          server = update(server);
          resolve({ data: undefined, invalidate: [key] });
        });
      });
    new MutationObserver(
      client,
      operationMutationOptions<C, Ballot>(client, run as never, contract, {
        queryKey: key,
        update,
        serial: true,
      })
    )
      .mutate(input)
      .catch(() => {});
    return settle();
  }
  const switchToRanked = () =>
    write(setVotingMethod, { meetingId: A1, method: "ranked" }, () => ({
      method: "ranked",
      ranking: [],
      votes: [],
    }));
  const rank = (ranking: string[]) =>
    write(saveRanking, { meetingId: A1, ranking }, (ballot) => ({
      ...ballot,
      ranking,
    }));
  const vote = (voted: boolean) =>
    write(setVote, { bookOptionId: B1, voted }, (ballot) => ({
      ...ballot,
      votes: voted ? [B1] : [],
    }));
  const finishNext = async () => {
    finish.shift()?.();
    await settle();
  };

  beforeEach(async () => {
    server = { method: "approval", ranking: [], votes: [] };
    offline = false;
    sent = [];
    finish = [];
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    new QueryObserver<Ballot>(client, {
      queryKey: key,
      queryFn: async () => {
        if (offline) throw new Error("offline");
        return server;
      },
    }).subscribe(() => {});
    await settle();
  });

  it("keeps a book added while the switch to ranking is under way", async () => {
    await switchToRanked();
    await rank([A1]);
    expect(sent).toEqual(["meetings.setVotingMethod"]); // one at a time
    await finishNext();
    expect(shown()?.ranking).toEqual([A1]);
    await finishNext();
    expect(server).toEqual({ method: "ranked", ranking: [A1], votes: [] });
    expect(shown()).toEqual(server);
  });

  it("shows what the server has after a vote and its undoing both fail", async () => {
    offline = true;
    await vote(true);
    await vote(false);
    await finishNext();
    await finishNext();
    expect(shown()).toEqual(server);
  });

  it("brings back the ballot when switching or ranking fails offline", async () => {
    await vote(true);
    await finishNext();
    offline = true;
    await switchToRanked();
    await rank([A1]);
    await finishNext();
    await finishNext();
    expect(shown()).toEqual({ method: "approval", ranking: [], votes: [B1] });
  });
});
