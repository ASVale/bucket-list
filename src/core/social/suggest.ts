/** Ranking people you may want to add. */

export interface SuggestionCandidate {
  id: string;
  username: string;
  interests: readonly string[];
  friendIds: readonly string[];
  /** Who their friends are is not for a stranger to know. */
  hidesFriends?: boolean;
}

export interface RankedSuggestion {
  id: string;
  /** The reasons, so a screen can say why: "2 friends in common". */
  mutualFriendIds: string[];
  /** There is one, and who it is is hidden. */
  mutualUnnamed: boolean;
  sharedInterests: string[];
}

/** A friend in common says more than an interest in common. */
const MUTUAL_FRIEND_WEIGHT = 3;
const INTEREST_WEIGHT = 1;

/**
 * Best first. People with nothing in common are left out. Ties go to the
 * alphabet, so the order never jumps about. Hidden friends count as one, so
 * that the order does not say how many there are.
 */
export function rankSuggestions(
  me: { friendIds: readonly string[]; interests: readonly string[] },
  candidates: readonly SuggestionCandidate[],
): RankedSuggestion[] {
  const friends = new Set(me.friendIds);
  const interests = new Set(me.interests);
  return candidates
    .map((candidate) => {
      const mutual = candidate.friendIds.filter((id) => friends.has(id));
      const mutualUnnamed = candidate.hidesFriends === true && mutual.length > 0;
      const mutualFriendIds = mutualUnnamed ? [] : mutual;
      const sharedInterests = candidate.interests.filter((id) => interests.has(id));
      return {
        username: candidate.username,
        score:
          (mutualUnnamed ? 1 : mutual.length) * MUTUAL_FRIEND_WEIGHT + sharedInterests.length * INTEREST_WEIGHT,
        suggestion: { id: candidate.id, mutualFriendIds, mutualUnnamed, sharedInterests },
      };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || (a.username < b.username ? -1 : 1))
    .map(({ suggestion }) => suggestion);
}
