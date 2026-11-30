import { latestUnlockedDay, unlockTime, type Leaderboard, type PuzzlePage } from "./aoc.ts";
import { diffLeaderboards } from "./diff.ts";
import { formatLeaderboardEvents, formatUnlock } from "./format.ts";

// adventofcode.com asks automated clients not to poll more often than this.
const MIN_FETCH_INTERVAL_MS = 15 * 60 * 1000;
// A day page still 404 this long after unlock means the event has fewer days.
const UNLOCK_GRACE_MS = 3 * 60 * 60 * 1000;
const MAX_ANNOUNCE_AGE_MS = 24 * 60 * 60 * 1000;

export interface State {
  year: number;
  snapshot: Leaderboard | null;
  lastFetchMs: number | null;
  announced: number[];
  skipped: number[];
}

export interface Deps {
  now: () => Date;
  fetchLeaderboard: () => Promise<Leaderboard>;
  fetchPuzzlePage: (day: number) => Promise<PuzzlePage>;
  post: (text: string) => Promise<void>;
}

export function emptyState(year: number): State {
  return { year, snapshot: null, lastFetchMs: null, announced: [], skipped: [] };
}

export async function runOnce(input: State, year: number, deps: Deps): Promise<{ state: State; errors: Error[] }> {
  const state: State = input.year === year ? structuredClone(input) : emptyState(year);
  const errors: Error[] = [];
  const now = deps.now();

  if (state.lastFetchMs === null || now.getTime() - state.lastFetchMs >= MIN_FETCH_INTERVAL_MS) {
    // Failed attempts count too, so a broken session does not hammer the site.
    state.lastFetchMs = now.getTime();
    try {
      const board = await deps.fetchLeaderboard();
      const text = formatLeaderboardEvents(year, diffLeaderboards(state.snapshot, board));
      // Snapshot only advances once Slack has the message, so a failed post is retried.
      if (text) await deps.post(text);
      state.snapshot = board;
    } catch (err) {
      errors.push(toError(err));
    }
  }

  const day = latestUnlockedDay(year, now);
  if (day !== null && !state.announced.includes(day) && !state.skipped.includes(day)) {
    const age = now.getTime() - unlockTime(year, day).getTime();
    if (age > MAX_ANNOUNCE_AGE_MS) {
      state.skipped.push(day);
    } else {
      try {
        const page = await deps.fetchPuzzlePage(day);
        if (page.status === "open") {
          await deps.post(formatUnlock(year, day, page.title, state.snapshot));
          state.announced.push(day);
        } else if (age > UNLOCK_GRACE_MS) {
          state.skipped.push(day);
        }
      } catch (err) {
        errors.push(toError(err));
      }
    }
  }

  return { state, errors };
}

function toError(err: unknown): Error {
  return err instanceof Error ? err : new Error(String(err));
}
