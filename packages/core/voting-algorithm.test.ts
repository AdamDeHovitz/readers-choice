import { describe, it, expect } from "vitest";
import type { ApprovalBallot, RankedBallot } from "./voting-algorithm";
import { runHybridIRV } from "./voting-algorithm";

describe("Hybrid IRV Voting Algorithm", () => {
  describe("Basic majority wins", () => {
    it("should declare winner when one book has majority of approval votes", () => {
      const bookIds = ["A", "B", "C"];
      const approvalBallots: ApprovalBallot[] = [
        { voterId: "voter1", approvedBookIds: ["A"] },
        { voterId: "voter2", approvedBookIds: ["A"] },
        { voterId: "voter3", approvedBookIds: ["A"] },
        { voterId: "voter4", approvedBookIds: ["B"] },
        { voterId: "voter5", approvedBookIds: ["C"] },
      ];
      const rankedBallots: RankedBallot[] = [];

      const result = runHybridIRV(bookIds, approvalBallots, rankedBallots);

      expect(result.winner).toBe("A");
      expect(result.rounds.length).toBe(1);
      expect(result.rounds[0].winner).toBe("A");
      expect(result.voterBreakdown).toEqual({
        approvalVoters: 5,
        rankedVoters: 0,
        totalVoters: 5,
      });
    });

    it("should declare winner when one book has majority of ranked first-choice votes", () => {
      const bookIds = ["A", "B", "C"];
      const approvalBallots: ApprovalBallot[] = [];
      const rankedBallots: RankedBallot[] = [
        { voterId: "voter1", rankings: [{ bookId: "A", rank: 1 }] },
        { voterId: "voter2", rankings: [{ bookId: "A", rank: 1 }] },
        { voterId: "voter3", rankings: [{ bookId: "A", rank: 1 }] },
        { voterId: "voter4", rankings: [{ bookId: "B", rank: 1 }] },
        { voterId: "voter5", rankings: [{ bookId: "C", rank: 1 }] },
      ];

      const result = runHybridIRV(bookIds, approvalBallots, rankedBallots);

      expect(result.winner).toBe("A");
      expect(result.rounds.length).toBe(1);
    });
  });

  describe("Mixed approval and ranked ballots", () => {
    it("should handle voter who uses both approval and ranked (edge case - shouldn't happen)", () => {
      // In the real system, a voter picks one method. But algorithm should handle it.
      const bookIds = ["A", "B"];
      const approvalBallots: ApprovalBallot[] = [
        { voterId: "voter1", approvedBookIds: ["A"] },
      ];
      const rankedBallots: RankedBallot[] = [
        { voterId: "voter1", rankings: [{ bookId: "B", rank: 1 }] }, // Same voter!
        { voterId: "voter2", rankings: [{ bookId: "B", rank: 1 }] },
      ];

      const result = runHybridIRV(bookIds, approvalBallots, rankedBallots);

      // voter1 counted in both: approval gives A support, ranked gives B support
      // This is an edge case - in practice prevented by UI
      // A: 1 (approval from voter1)
      // B: 2 (ranked from voter1 and voter2)
      // But voter1 is counted twice in totalVoters since they're in both maps
      // Actually, the algorithm uses Set for allVoterIds, so voter1 counted once
      expect(result.voterBreakdown.totalVoters).toBe(2); // voter1 and voter2
    });
  });

  describe("Exhausted voters", () => {
    it("should mark approval voter as exhausted when all their books are eliminated", () => {
      const bookIds = ["A", "B", "C"];
      const approvalBallots: ApprovalBallot[] = [
        { voterId: "voter1", approvedBookIds: ["C"] }, // Only approves C
        { voterId: "voter2", approvedBookIds: ["A"] },
        { voterId: "voter3", approvedBookIds: ["A"] },
        { voterId: "voter4", approvedBookIds: ["B"] },
        { voterId: "voter5", approvedBookIds: ["B"] },
      ];
      const rankedBallots: RankedBallot[] = [];

      const result = runHybridIRV(bookIds, approvalBallots, rankedBallots);

      // Round 1: A=2, B=2, C=1. C eliminated.
      // voter1 becomes exhausted.
      // Round 2: 4 active voters, A=2, B=2. Need 3. Tie, tiebreaker.

      expect(result.rounds[0].eliminated?.bookId).toBe("C");
      // After round 1, there should be 1 exhausted voter
      expect(result.rounds.length).toBeGreaterThanOrEqual(2);
      if (result.rounds.length >= 2) {
        expect(result.rounds[1].exhaustedVoters).toBe(1);
        expect(result.rounds[1].activeVoters).toBe(4);
      }
    });

    it("should move ranked votes to the next choice, exhausting voters without one", () => {
      const voters = (count: number, ...bookIds: string[]): RankedBallot[] =>
        Array.from({ length: count }, (_, i) => ({
          voterId: `${bookIds.join("")}${i}`,
          rankings: bookIds.map((bookId, r) => ({ bookId, rank: r + 1 })),
        }));
      const result = runHybridIRV(
        ["A", "B", "C"],
        [],
        [
          ...voters(4, "A"),
          ...voters(4, "B"),
          ...voters(2, "C", "A"),
          ...voters(1, "C"),
        ]
      );

      expect(result.rounds[0].eliminated?.bookId).toBe("C");
      expect(result.rounds[0].transfers).toEqual([
        { fromBookId: "C", toBookId: "A", count: 2 },
      ]);
      expect(result.rounds[1]).toMatchObject({
        bookSupport: [
          { bookId: "A", support: 6 },
          { bookId: "B", support: 4 },
        ],
        exhaustedVoters: 1,
        activeVoters: 10,
        majorityThreshold: 6,
        winner: "A",
      });
    });
  });

  describe("Tiebreakers", () => {
    it("should eliminate the tied book that loses the most head-to-head matchups", () => {
      // B and C tie on support (1 each). The approval voters approve neither,
      // but the ranked voter for A prefers B to C, so C loses head-to-head.
      const result = runHybridIRV(
        ["A", "B", "C"],
        [
          { voterId: "v1", approvedBookIds: ["A"] },
          { voterId: "v2", approvedBookIds: ["B"] },
          { voterId: "v3", approvedBookIds: ["C"] },
        ],
        [
          {
            voterId: "v4",
            rankings: [
              { bookId: "A", rank: 1 },
              { bookId: "B", rank: 2 },
              { bookId: "C", rank: 3 },
            ],
          },
        ],
        1
      );

      expect(result.rounds[0].eliminated).toEqual({
        bookId: "C",
        reason: "tiebreaker_head_to_head",
      });
    });

    it("should judge ties on whole ballots, not approval counts alone", () => {
      // A, B and C tie on support (2 each) behind D. C has the fewest
      // approvals, but every ranked voter prefers it, so it wins both of its
      // matchups and A, which loses both, is eliminated instead.
      const result = runHybridIRV(
        ["A", "B", "C", "D"],
        [
          { voterId: "a1", approvedBookIds: ["A", "B"] },
          { voterId: "a2", approvedBookIds: ["A", "B"] },
          { voterId: "a3", approvedBookIds: ["C"] },
          { voterId: "a4", approvedBookIds: ["D"] },
        ],
        [
          {
            voterId: "r1",
            rankings: [
              { bookId: "C", rank: 1 },
              { bookId: "B", rank: 2 },
            ],
          },
          ...["r2", "r3"].map((voterId) => ({
            voterId,
            rankings: [
              { bookId: "D", rank: 1 },
              { bookId: "C", rank: 2 },
              { bookId: "B", rank: 3 },
            ],
          })),
        ],
        1
      );

      expect(result.rounds[0].bookSupport.map((s) => s.support)).toEqual([
        3, 2, 2, 2,
      ]);
      expect(result.rounds[0].eliminated).toEqual({
        bookId: "A",
        reason: "tiebreaker_head_to_head",
      });
    });

    it("should fall back to the book on the fewest ballots", () => {
      // B and C tie on support and split head-to-head 2-2, but B is on three
      // ballots and C on two.
      const result = runHybridIRV(
        ["A", "B", "C"],
        [
          { voterId: "x", approvedBookIds: ["B"] },
          { voterId: "y", approvedBookIds: ["C"] },
        ],
        [
          {
            voterId: "p",
            rankings: [
              { bookId: "A", rank: 1 },
              { bookId: "B", rank: 2 },
            ],
          },
          {
            voterId: "q",
            rankings: [
              { bookId: "A", rank: 1 },
              { bookId: "C", rank: 2 },
              { bookId: "B", rank: 3 },
            ],
          },
        ],
        1
      );

      expect(result.rounds[0].eliminated).toEqual({
        bookId: "C",
        reason: "tiebreaker_ballot_mentions",
      });
      expect(result.winner).toBe("A");
    });

    it("should break a tie between books that both reach a majority", () => {
      // A and B both have 3 of 4 voters. The approval voters like them
      // equally; the ranked voter prefers B, so B wins rather than whichever
      // book is listed first.
      const result = runHybridIRV(
        ["A", "B", "C"],
        [
          { voterId: "v1", approvedBookIds: ["A", "B"] },
          { voterId: "v2", approvedBookIds: ["A", "B"] },
          { voterId: "v3", approvedBookIds: ["A", "B"] },
        ],
        [
          {
            voterId: "r1",
            rankings: [
              { bookId: "C", rank: 1 },
              { bookId: "B", rank: 2 },
            ],
          },
        ],
        1
      );

      expect(result.winner).toBe("B");
      expect(result.rounds).toHaveLength(1);
      expect(result.rounds[0].winnerTiebreak).toBe("tiebreaker_head_to_head");
    });

    it("should use random tiebreaker when all else equal (with seed for determinism)", () => {
      const bookIds = ["A", "B"];
      const approvalBallots: ApprovalBallot[] = [
        { voterId: "voter1", approvedBookIds: ["A"] },
        { voterId: "voter2", approvedBookIds: ["B"] },
      ];
      const rankedBallots: RankedBallot[] = [];

      const result1 = runHybridIRV(
        bookIds,
        approvalBallots,
        rankedBallots,
        12345
      );
      const result2 = runHybridIRV(
        bookIds,
        approvalBallots,
        rankedBallots,
        12345
      );

      // Same seed, same outcome
      expect(result1).toEqual(result2);

      // Winner is one of the tied books, and the round records the random tiebreak
      expect(["A", "B"]).toContain(result1.winner);
      expect(result1.rounds).toHaveLength(1);
      const eliminated = result1.rounds[0].eliminated;
      expect(eliminated?.reason).toBe("tiebreaker_random");
      expect(["A", "B"]).toContain(eliminated?.bookId);
      expect(eliminated?.bookId).not.toBe(result1.winner);
      expect(result1.rounds[0].winner).toBe(result1.winner);
    });

    it("should let some seed select each tied book", () => {
      const bookIds = ["A", "B", "C"];
      const approvalBallots: ApprovalBallot[] = [
        { voterId: "voter1", approvedBookIds: ["A"] },
        { voterId: "voter2", approvedBookIds: ["B"] },
        { voterId: "voter3", approvedBookIds: ["C"] },
      ];

      const winners = new Set<string | null>();
      for (let seed = 0; seed < 50; seed++) {
        const result = runHybridIRV(bookIds, approvalBallots, [], seed);
        winners.add(result.winner);
        // The same seed always gives the same result
        expect(runHybridIRV(bookIds, approvalBallots, [], seed)).toEqual(
          result
        );
        // Every elimination in a perfect three-way tie is random
        for (const round of result.rounds.filter((r) => r.eliminated)) {
          expect(round.eliminated?.reason).toBe("tiebreaker_random");
        }
      }

      expect(winners).toEqual(new Set(["A", "B", "C"]));
    });
  });

  describe("Tally rules 1 (meetings voted before the current rules)", () => {
    it("should break a tie for last by approvals on approval ballots only", () => {
      // Same ballots as the whole-ballot test above: rules 2 eliminate A,
      // rules 1 eliminate C, which has the fewest approvals.
      const result = runHybridIRV(
        ["A", "B", "C", "D"],
        [
          { voterId: "a1", approvedBookIds: ["A", "B"] },
          { voterId: "a2", approvedBookIds: ["A", "B"] },
          { voterId: "a3", approvedBookIds: ["C"] },
          { voterId: "a4", approvedBookIds: ["D"] },
        ],
        [
          {
            voterId: "r1",
            rankings: [
              { bookId: "C", rank: 1 },
              { bookId: "B", rank: 2 },
            ],
          },
          ...["r2", "r3"].map((voterId) => ({
            voterId,
            rankings: [
              { bookId: "D", rank: 1 },
              { bookId: "C", rank: 2 },
              { bookId: "B", rank: 3 },
            ],
          })),
        ],
        1,
        1
      );

      expect(result.rounds[0].eliminated).toEqual({
        bookId: "C",
        reason: "tiebreaker_approval",
      });
    });

    it("should give a tie for the most support to the first candidate", () => {
      const result = runHybridIRV(
        ["A", "B", "C"],
        [
          { voterId: "v1", approvedBookIds: ["A", "B"] },
          { voterId: "v2", approvedBookIds: ["A", "B"] },
          { voterId: "v3", approvedBookIds: ["A", "B"] },
        ],
        [
          {
            voterId: "r1",
            rankings: [
              { bookId: "C", rank: 1 },
              { bookId: "B", rank: 2 },
            ],
          },
        ],
        1,
        1
      );

      expect(result.winner).toBe("A");
      expect(result.rounds[0].winnerTiebreak).toBeNull();
    });
  });

  describe("Edge cases", () => {
    it("should handle single book (automatic winner)", () => {
      const bookIds = ["A"];
      const approvalBallots: ApprovalBallot[] = [
        { voterId: "voter1", approvedBookIds: ["A"] },
      ];
      const rankedBallots: RankedBallot[] = [];

      const result = runHybridIRV(bookIds, approvalBallots, rankedBallots);

      expect(result.winner).toBe("A");
    });

    it("should handle no votes", () => {
      const bookIds = ["A", "B", "C"];
      const approvalBallots: ApprovalBallot[] = [];
      const rankedBallots: RankedBallot[] = [];

      const result = runHybridIRV(bookIds, approvalBallots, rankedBallots);

      // No voters, all books have 0 support. Random elimination until one left.
      expect(result.winner).not.toBeNull();
      expect(result.voterBreakdown.totalVoters).toBe(0);
    });
  });

  describe("Majority threshold calculation", () => {
    it("should require >50% (strict majority)", () => {
      const bookIds = ["A", "B"];
      const approvalBallots: ApprovalBallot[] = [
        { voterId: "voter1", approvedBookIds: ["A"] },
        { voterId: "voter2", approvedBookIds: ["A"] },
        { voterId: "voter3", approvedBookIds: ["B"] },
        { voterId: "voter4", approvedBookIds: ["B"] },
      ];
      const rankedBallots: RankedBallot[] = [];

      const result = runHybridIRV(bookIds, approvalBallots, rankedBallots);

      // 4 voters, need 3 for majority (floor(4/2) + 1 = 3)
      // A=2, B=2. Neither has majority. Tie, tiebreaker eliminates one.
      // With only 2 books, when one is eliminated, the other wins as last remaining.
      expect(result.rounds[0].majorityThreshold).toBe(3);
      expect(result.winner).not.toBeNull(); // Winner determined by elimination
      expect(["A", "B"]).toContain(result.winner);
    });
  });
  describe("Ballot validation edge cases", () => {
    it("should return no winner and no rounds when there are no books", () => {
      const result = runHybridIRV(
        [],
        [{ voterId: "v1", approvedBookIds: ["A"] }],
        [{ voterId: "v2", rankings: [{ bookId: "A", rank: 1 }] }]
      );

      expect(result.winner).toBeNull();
      expect(result.rounds).toEqual([]);
      expect(result.voterBreakdown).toEqual({
        approvalVoters: 1,
        rankedVoters: 1,
        totalVoters: 2,
      });
    });

    it("should ignore duplicate book IDs in the candidate list", () => {
      const result = runHybridIRV(
        ["A", "A", "B"],
        [
          { voterId: "v1", approvedBookIds: ["A"] },
          { voterId: "v2", approvedBookIds: ["A"] },
          { voterId: "v3", approvedBookIds: ["B"] },
        ],
        []
      );
      expect(result.winner).toBe("A");
      expect(result.rounds[0].bookSupport).toHaveLength(2);
    });

    it("should ignore approvals of unknown book IDs", () => {
      const result = runHybridIRV(
        ["A", "B"],
        [
          { voterId: "v1", approvedBookIds: ["A", "ghost"] },
          { voterId: "v2", approvedBookIds: ["ghost"] },
          { voterId: "v3", approvedBookIds: ["B"] },
          { voterId: "v4", approvedBookIds: ["A"] },
        ],
        []
      );

      const round1 = result.rounds[0];
      expect(round1.bookSupport.map((b) => b.bookId).sort()).toEqual([
        "A",
        "B",
      ]);
      // v2 only voted for an unknown book and is exhausted immediately
      expect(round1.exhaustedVoters).toBe(1);
      expect(round1.activeVoters).toBe(3);
      expect(round1.majorityThreshold).toBe(2);
      expect(result.winner).toBe("A");
    });

    it("should skip unknown book IDs in rankings and use the next valid choice", () => {
      const result = runHybridIRV(
        ["A", "B", "C"],
        [],
        [
          {
            voterId: "v1",
            rankings: [
              { bookId: "ghost", rank: 1 },
              { bookId: "B", rank: 2 },
            ],
          },
          { voterId: "v2", rankings: [{ bookId: "B", rank: 1 }] },
          { voterId: "v3", rankings: [{ bookId: "A", rank: 1 }] },
        ]
      );

      const support = result.rounds[0].bookSupport;
      expect(support.find((b) => b.bookId === "B")?.support).toBe(2);
      expect(support.find((b) => b.bookId === "ghost")).toBeUndefined();
      expect(result.winner).toBe("B");
    });

    it("should exhaust a ranked voter whose rankings are all unknown", () => {
      const result = runHybridIRV(
        ["A", "B"],
        [],
        [
          { voterId: "v1", rankings: [{ bookId: "ghost", rank: 1 }] },
          { voterId: "v2", rankings: [{ bookId: "A", rank: 1 }] },
        ]
      );
      expect(result.rounds[0].exhaustedVoters).toBe(1);
      expect(result.rounds[0].activeVoters).toBe(1);
      expect(result.winner).toBe("A");
    });

    it("should break duplicate ranks by candidate order, not ballot order", () => {
      const forward: RankedBallot[] = [
        {
          voterId: "v1",
          rankings: [
            { bookId: "A", rank: 1 },
            { bookId: "B", rank: 1 },
          ],
        },
      ];
      const reversed: RankedBallot[] = [
        {
          voterId: "v1",
          rankings: [
            { bookId: "B", rank: 1 },
            { bookId: "A", rank: 1 },
          ],
        },
      ];

      const r1 = runHybridIRV(["A", "B"], [], forward);
      const r2 = runHybridIRV(["A", "B"], [], reversed);

      expect(r1.winner).toBe("A");
      expect(r2.winner).toBe("A");
      expect(r1).toEqual(r2);

      // Candidate order decides, so listing B first flips the result
      expect(runHybridIRV(["B", "A"], [], reversed).winner).toBe("B");
    });

    it("should count a book ranked twice only once, at its best rank", () => {
      const result = runHybridIRV(
        ["A", "B", "C"],
        [],
        [
          {
            voterId: "v1",
            rankings: [
              { bookId: "C", rank: 3 },
              { bookId: "A", rank: 1 },
              { bookId: "A", rank: 2 },
            ],
          },
          { voterId: "v2", rankings: [{ bookId: "B", rank: 1 }] },
          { voterId: "v3", rankings: [{ bookId: "B", rank: 1 }] },
          { voterId: "v4", rankings: [{ bookId: "C", rank: 1 }] },
          { voterId: "v5", rankings: [{ bookId: "C", rank: 1 }] },
        ]
      );

      const round1 = result.rounds[0];
      expect(round1.bookSupport.find((b) => b.bookId === "A")?.support).toBe(1);
      expect(round1.eliminated).toEqual({
        bookId: "A",
        reason: "lowest_support",
      });
      // v1 transfers to C, their next distinct choice
      expect(round1.transfers).toEqual([
        { fromBookId: "A", toBookId: "C", count: 1 },
      ]);
      expect(result.winner).toBe("C");
    });
  });
});
