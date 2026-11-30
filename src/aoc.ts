const BASE_URL = "https://adventofcode.com";
const LAST_POSSIBLE_DAY = 25;

export interface StarInfo {
  get_star_ts: number;
  star_index: number;
}

export interface Member {
  id: number;
  name: string | null;
  stars: number;
  local_score: number;
  last_star_ts: number;
  completion_day_level: Record<string, Record<string, StarInfo>>;
}

export interface Leaderboard {
  event: string;
  owner_id: number;
  members: Record<string, Member>;
}

export interface AocConfig {
  year: number;
  leaderboardId: string;
  session?: string;
  viewKey?: string;
  userAgent: string;
}

// Puzzles unlock at midnight EST (UTC-5) all December.
export function unlockTime(year: number, day: number): Date {
  return new Date(Date.UTC(year, 11, day, 5));
}

export function latestUnlockedDay(year: number, now: Date): number | null {
  if (now < unlockTime(year, 1)) return null;
  for (let day = LAST_POSSIBLE_DAY; day >= 1; day--) {
    if (now >= unlockTime(year, day)) return day;
  }
  return null;
}

export function puzzleUrl(year: number, day: number): string {
  return `${BASE_URL}/${year}/day/${day}`;
}

export function leaderboardUrl(year: number, leaderboardId: string): string {
  return `${BASE_URL}/${year}/leaderboard/private/view/${leaderboardId}`;
}

export function parsePuzzleTitle(html: string): string | null {
  const match = /<h2>--- Day \d+: (.+?) ---<\/h2>/.exec(html);
  return match?.[1] ? decodeEntities(match[1]) : null;
}

function decodeEntities(text: string): string {
  return text
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number(dec)))
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function headers(config: AocConfig): Record<string, string> {
  const h: Record<string, string> = { "User-Agent": config.userAgent };
  if (config.session) h["Cookie"] = `session=${config.session}`;
  return h;
}

export async function fetchLeaderboard(config: AocConfig): Promise<Leaderboard> {
  const query = config.viewKey ? `?view_key=${encodeURIComponent(config.viewKey)}` : "";
  const url = `${leaderboardUrl(config.year, config.leaderboardId)}.json${query}`;
  const res = await fetch(url, { headers: headers(config), redirect: "manual" });
  // An expired session redirects to the login page instead of failing.
  if (res.status !== 200) {
    throw new Error(`Leaderboard fetch failed: HTTP ${res.status}. Check AOC_SESSION or AOC_VIEW_KEY.`);
  }
  const body = (await res.json()) as Leaderboard;
  if (typeof body !== "object" || body === null || typeof body.members !== "object") {
    throw new Error("Leaderboard response has no members object");
  }
  return body;
}

export type PuzzlePage = { status: "open"; title: string | null } | { status: "not-found" };

export async function fetchPuzzlePage(config: AocConfig, day: number): Promise<PuzzlePage> {
  const res = await fetch(puzzleUrl(config.year, day), { headers: { "User-Agent": config.userAgent } });
  if (res.status === 404) return { status: "not-found" };
  if (!res.ok) throw new Error(`Puzzle page fetch for day ${day} failed: HTTP ${res.status}`);
  return { status: "open", title: parsePuzzleTitle(await res.text()) };
}
