/** Ranking people you may want to add. */

export interface SuggestionCandidate {
  id: string;
  username: string;
  interests: readonly string[];
  friendIds: readonly string[];
}

export interface RankedSuggestion {
  id: string;
  /** The reasons, so a screen can say why: "2 friends in common". */
  mutualFriendIds: string[];
  sharedInterests: string[];
}

/** A friend in common says more than an interest in common. */
const MUTUAL_FRIEND_WEIGHT = 3;
const INTEREST_WEIGHT = 1;

/**
 * Best first. People with nothing in common are left out. Ties go to the
 * alphabet, so the order never jumps about.
 */
export function rankSuggestions(
  me: { friendIds: readonly string[]; interests: readonly string[] },
  candidates: readonly SuggestionCandidate[],
): RankedSuggestion[] {
  const friends = new Set(me.friendIds);
  const interests = new Set(me.interests);
  return candidates
    .map((candidate) => {
      const mutualFriendIds = candidate.friendIds.filter((id) => friends.has(id));
      const sharedInterests = candidate.interests.filter((id) => interests.has(id));
      return {
        username: candidate.username,
        score:
          mutualFriendIds.length * MUTUAL_FRIEND_WEIGHT + sharedInterests.length * INTEREST_WEIGHT,
        suggestion: { id: candidate.id, mutualFriendIds, sharedInterests },
      };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || (a.username < b.username ? -1 : 1))
    .map(({ suggestion }) => suggestion);
}
