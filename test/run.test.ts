import { test } from "node:test";
import assert from "node:assert/strict";
import { emptyState, runOnce, type Deps, type State } from "../src/run.ts";
import type { Leaderboard, PuzzlePage } from "../src/aoc.ts";

const YEAR = 2026;
const at = (iso: string) => new Date(iso);

function board(stars: Record<string, number>): Leaderboard {
  const completion: Record<string, Record<string, { get_star_ts: number; star_index: number }>> = {};
  for (const [key, ts] of Object.entries(stars)) {
    const [day, part] = key.split(".") as [string, string];
    (completion[day] ??= {})[part] = { get_star_ts: ts, star_index: 0 };
  }
  return {
    event: String(YEAR),
    owner_id: 1,
    members: { "1": { id: 1, name: "Alice", stars: Object.keys(stars).length, local_score: 10, last_star_ts: 0, completion_day_level: completion } },
  };
}

function fakeDeps(opts: { now: Date; board?: Leaderboard; page?: PuzzlePage; postFails?: boolean }) {
  const posted: string[] = [];
  const calls = { leaderboard: 0, page: 0 };
  const deps: Deps = {
    now: () => opts.now,
    fetchLeaderboard: async () => {
      calls.leaderboard++;
      if (!opts.board) throw new Error("leaderboard down");
      return opts.board;
    },
    fetchPuzzlePage: async () => {
      calls.page++;
      return opts.page ?? { status: "open", title: "Secret Entrance" };
    },
    post: async (text) => {
      if (opts.postFails) throw new Error("slack down");
      posted.push(text);
    },
  };
  return { deps, posted, calls };
}

const day1Star = Date.UTC(YEAR, 11, 1, 5, 30) / 1000;

test("first run records a baseline without posting stars", async () => {
  const { deps, posted } = fakeDeps({ now: at("2026-11-30T12:00:00Z"), board: board({ "1.1": day1Star }) });
  const { state } = await runOnce(emptyState(YEAR), YEAR, deps);
  assert.deepEqual(posted, []);
  assert.ok(state.snapshot);
});

test("new stars since the last snapshot are posted", async () => {
  const prev: State = { ...emptyState(YEAR), snapshot: board({}), lastFetchMs: at("2026-12-01T05:00:00Z").getTime() };
  const { deps, posted } = fakeDeps({ now: at("2026-12-01T05:40:00Z"), board: board({ "1.1": day1Star }) });
  await runOnce({ ...prev, announced: [1] }, YEAR, deps);
  assert.equal(posted.length, 1);
  assert.match(posted[0]!, /Alice\* solved day 1 part 1 \(30m after unlock\)/);
});

test("the leaderboard is fetched at most once per 15 minutes", async () => {
  const prev: State = { ...emptyState(YEAR), snapshot: board({}), lastFetchMs: at("2026-12-01T05:30:00Z").getTime() };
  const { deps, calls } = fakeDeps({ now: at("2026-12-01T05:44:00Z"), board: board({}) });
  await runOnce({ ...prev, announced: [1] }, YEAR, deps);
  assert.equal(calls.leaderboard, 0);
});

test("a failed Slack post keeps the old snapshot so the stars are retried", async () => {
  const prev: State = { ...emptyState(YEAR), snapshot: board({}), announced: [1] };
  const { deps } = fakeDeps({ now: at("2026-12-01T06:00:00Z"), board: board({ "1.1": day1Star }), postFails: true });
  const { state, errors } = await runOnce(prev, YEAR, deps);
  assert.deepEqual(state.snapshot, board({}));
  assert.equal(errors.length, 1);
});

test("a failed leaderboard fetch is reported and the unlock is still handled", async () => {
  const { deps, posted } = fakeDeps({ now: at("2026-12-01T05:10:00Z") });
  const { state, errors } = await runOnce(emptyState(YEAR), YEAR, deps);
  assert.equal(errors.length, 1);
  assert.deepEqual(state.announced, [1]);
  assert.equal(posted.length, 1);
});

test("a failed leaderboard fetch still counts toward the 15 minute throttle", async () => {
  const { deps } = fakeDeps({ now: at("2026-12-01T05:10:00Z") });
  const { state } = await runOnce(emptyState(YEAR), YEAR, deps);
  assert.equal(state.lastFetchMs, at("2026-12-01T05:10:00Z").getTime());
});

test("an unlocked day is announced once with its title", async () => {
  const { deps, posted } = fakeDeps({ now: at("2026-12-01T05:10:00Z"), board: board({}) });
  const first = await runOnce(emptyState(YEAR), YEAR, deps);
  assert.match(posted[0]!, /Day 1 is live:\* <https:\/\/adventofcode.com\/2026\/day\/1\|Secret Entrance>/);
  await runOnce(first.state, YEAR, deps);
  assert.equal(posted.length, 1);
});

test("nothing is announced before the event starts", async () => {
  const { deps, posted, calls } = fakeDeps({ now: at("2026-11-30T23:00:00Z"), board: board({}) });
  await runOnce(emptyState(YEAR), YEAR, deps);
  assert.deepEqual(posted, []);
  assert.equal(calls.page, 0);
});

test("a day page that is still 404 shortly after unlock is retried next run", async () => {
  const { deps, posted } = fakeDeps({ now: at("2026-12-13T05:20:00Z"), board: board({}), page: { status: "not-found" } });
  const { state } = await runOnce(emptyState(YEAR), YEAR, deps);
  assert.deepEqual(posted, []);
  assert.deepEqual(state.announced, []);
  assert.deepEqual(state.skipped, []);
});

test("a day page still 404 three hours after unlock means the event has ended", async () => {
  const { deps, posted } = fakeDeps({ now: at("2026-12-13T08:30:00Z"), board: board({}), page: { status: "not-found" } });
  const { state } = await runOnce(emptyState(YEAR), YEAR, deps);
  assert.deepEqual(posted, []);
  assert.deepEqual(state.skipped, [13]);
});

test("a day unlocked over 24 hours ago is skipped, not announced late", async () => {
  const { deps, posted, calls } = fakeDeps({ now: at("2026-12-27T12:00:00Z"), board: board({}) });
  const { state } = await runOnce(emptyState(YEAR), YEAR, deps);
  assert.equal(calls.page, 0);
  assert.deepEqual(posted, []);
  assert.deepEqual(state.skipped, [25]);
});

test("state from another year is discarded", async () => {
  const old: State = { ...emptyState(2025), announced: [1, 2, 3], snapshot: board({}) };
  const { deps } = fakeDeps({ now: at("2026-11-30T12:00:00Z"), board: board({}) });
  const { state } = await runOnce(old, YEAR, deps);
  assert.equal(state.year, YEAR);
  assert.deepEqual(state.announced, []);
});
