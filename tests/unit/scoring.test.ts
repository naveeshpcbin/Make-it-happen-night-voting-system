import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  computeLeaderboard,
  type BallotSelectionInput,
  type NomineeInput,
} from "../../src/lib/voting/scoring.ts";

describe("scoring engine", () => {
  const nominees: NomineeInput[] = [
    { id: "p1", displayName: "PERSON 01", presentationTitle: "Talk 1", status: "active", sortOrder: 1 },
    { id: "p2", displayName: "PERSON 02", presentationTitle: "Talk 2", status: "active", sortOrder: 2 },
    { id: "p3", displayName: "PERSON 03", presentationTitle: "Talk 3", status: "active", sortOrder: 3 },
    { id: "p4", displayName: "PERSON 04", presentationTitle: "Talk 4", status: "active", sortOrder: 4 },
    { id: "p5", displayName: "PERSON 05", presentationTitle: "Archived", status: "archived", sortOrder: 5 },
  ];

  it("computes exact formula (3*3★ + 2*2★ + 1*1★) matching prompt example", () => {
    const selections: BallotSelectionInput[] = [
      { ballotStatus: "accepted", participantId: "p1", stars: 3 },
      { ballotStatus: "accepted", participantId: "p1", stars: 3 },
      { ballotStatus: "accepted", participantId: "p1", stars: 3 },
      { ballotStatus: "accepted", participantId: "p1", stars: 3 },
      { ballotStatus: "accepted", participantId: "p1", stars: 2 },
      { ballotStatus: "accepted", participantId: "p1", stars: 2 },
      { ballotStatus: "accepted", participantId: "p1", stars: 2 },
      { ballotStatus: "accepted", participantId: "p1", stars: 1 },
      { ballotStatus: "accepted", participantId: "p1", stars: 1 },
      { ballotStatus: "rejected", participantId: "p1", stars: 3 },
    ];

    const rows = computeLeaderboard(nominees, selections);
    const p1 = rows.find((r) => r.participantId === "p1");
    assert.ok(p1);
    assert.equal(p1.rank, 1);
    assert.equal(p1.threeStarVotes, 4);
    assert.equal(p1.twoStarVotes, 3);
    assert.equal(p1.oneStarVotes, 2);
    assert.equal(p1.totalPoints, 20);
  });

  it("handles standard competition ranking for ties and includes zero-vote active nominees", () => {
    const selections: BallotSelectionInput[] = [
      { ballotStatus: "accepted", participantId: "p1", stars: 3 },
      { ballotStatus: "accepted", participantId: "p1", stars: 3 },
      { ballotStatus: "accepted", participantId: "p2", stars: 3 },
      { ballotStatus: "accepted", participantId: "p2", stars: 2 },
      { ballotStatus: "accepted", participantId: "p2", stars: 1 },
      { ballotStatus: "accepted", participantId: "p3", stars: 1 },
    ];

    const rows = computeLeaderboard(nominees, selections);
    assert.deepEqual(
      rows.map((r) => ({ id: r.participantId, rank: r.rank, pts: r.totalPoints })),
      [
        { id: "p1", rank: 1, pts: 6 },
        { id: "p2", rank: 1, pts: 6 },
        { id: "p3", rank: 3, pts: 1 },
        { id: "p4", rank: 4, pts: 0 },
      ],
    );
    assert.equal(rows.find((r) => r.participantId === "p5"), undefined);
  });
});
