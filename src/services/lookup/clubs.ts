/** Club badges from TheSportsDB, for the example list only: used by `scripts/lookup/links.mjs`. */
import { CREDITS, isPictureAddress, listOf, recordOf } from './clean';
import { plain } from './match';
import { getJson } from './net';

/** Welsh clubs play in the English leagues. */
const COUNTRIES = ['England', 'Wales'];
const clubName = (name: string) => plain(name).replace(/\b(afc|fc)\b/g, '').replace(/\s+/g, ' ').trim();

export function pickClub(answer: unknown, title: string) {
  const wanted = clubName(title);
  const ours = listOf(recordOf(answer).teams)
    .map(recordOf)
    .filter((team) => team.strSport === 'Soccer' && COUNTRIES.includes(String(team.strCountry)));
  const named = (fits: (name: string) => boolean) => ours.filter((team) =>
    [String(team.strTeam ?? ''), ...String(team.strTeamAlternate ?? '').split(',')].some((name) => fits(clubName(name))));
  const exact = named((name) => name === wanted);
  // "Brighton" is "Brighton and Hove Albion".
  const found = exact.length ? exact : named((name) => name.startsWith(`${wanted} and `));
  const [team] = found;
  const badge = team?.strBadge;
  if (found.length !== 1 || !isPictureAddress(badge) || !/^\d+$/.test(String(team.idTeam))) return null;
  return {
    url: badge,
    source: 'thesportsdb',
    sourceUrl: `https://www.thesportsdb.com/team/${String(team.idTeam)}`,
    credit: CREDITS.thesportsdb,
  };
}

export async function findClub(title: string) {
  return pickClub(
    await getJson(`https://www.thesportsdb.com/api/v1/json/123/searchteams.php?t=${encodeURIComponent(title)}`),
    title,
  );
}
