export interface NomineeInput {
  id: string;
  displayName: string;
  presentationTitle: string | null;
  status: "active" | "inactive" | "archived";
  sortOrder: number;
}

export interface BallotSelectionInput {
  ballotStatus: "accepted" | "rejected" | "pending_review";
  participantId: string;
  stars: 1 | 2 | 3;
}

export interface ComputedLeaderboardRow {
  rank: number;
  participantId: string;
  displayName: string;
  presentationTitle: string | null;
  status: "active" | "inactive" | "archived";
  sortOrder: number;
  threeStarVotes: number;
  twoStarVotes: number;
  oneStarVotes: number;
  totalPoints: number;
}

export function computeLeaderboard(
  nominees: NomineeInput[],
  selections: BallotSelectionInput[],
): ComputedLeaderboardRow[] {
  const activeNominees = nominees.filter((n) => n.status === "active");
  const tallyMap = new Map<
    string,
    { three: number; two: number; one: number }
  >();

  for (const nominee of activeNominees) {
    tallyMap.set(nominee.id, { three: 0, two: 0, one: 0 });
  }

  for (const sel of selections) {
    if (sel.ballotStatus !== "accepted") continue;
    const bucket = tallyMap.get(sel.participantId);
    if (!bucket) continue;
    if (sel.stars === 3) bucket.three += 1;
    else if (sel.stars === 2) bucket.two += 1;
    else if (sel.stars === 1) bucket.one += 1;
  }

  const rows = activeNominees.map((nominee) => {
    const counts = tallyMap.get(nominee.id) ?? { three: 0, two: 0, one: 0 };
    const totalPoints = counts.three * 3 + counts.two * 2 + counts.one * 1;
    return {
      rank: 1,
      participantId: nominee.id,
      displayName: nominee.displayName,
      presentationTitle: nominee.presentationTitle,
      status: nominee.status,
      sortOrder: nominee.sortOrder,
      threeStarVotes: counts.three,
      twoStarVotes: counts.two,
      oneStarVotes: counts.one,
      totalPoints,
    };
  });

  rows.sort((a, b) => {
    if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
    if (b.threeStarVotes !== a.threeStarVotes)
      return b.threeStarVotes - a.threeStarVotes;
    if (b.twoStarVotes !== a.twoStarVotes)
      return b.twoStarVotes - a.twoStarVotes;
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return a.displayName.localeCompare(b.displayName);
  });

  // Standard competition ranking (1, 1, 3) based on totalPoints
  let currentRank = 1;
  for (let i = 0; i < rows.length; i++) {
    if (i > 0 && rows[i].totalPoints < rows[i - 1].totalPoints) {
      currentRank = i + 1;
    }
    rows[i].rank = currentRank;
  }

  return rows;
}
