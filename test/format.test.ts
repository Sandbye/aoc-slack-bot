import { test } from "node:test";
import assert from "node:assert/strict";
import { formatDuration, formatLeaderboardEvents, formatStandings, formatUnlock, escapeSlack } from "../src/format.ts";
import type { Leaderboard, Member } from "../src/aoc.ts";

const unlockDay3 = Date.UTC(2026, 11, 3, 5) / 1000;

function member(id: number, name: string | null, local_score: number, stars: number): Member {
  return { id, name, local_score, stars, last_star_ts: 0, completion_day_level: {} };
}

test("durations read as minutes, hours and days", () => {
  assert.equal(formatDuration(45), "45s");
  assert.equal(formatDuration(23 * 60 + 5), "23m");
  assert.equal(formatDuration(83 * 60), "1h 23m");
  assert.equal(formatDuration(26 * 3600), "1d 2h");
});

test("Slack control characters in names are escaped", () => {
  assert.equal(escapeSlack("<b>&co"), "&lt;b&gt;&amp;co");
});

test("a star line names the member, the day, the part and the time since unlock", () => {
  const text = formatLeaderboardEvents(2026, {
    joined: [],
    stars: [{ memberId: 1, name: "Alice", day: 3, part: 2, ts: unlockDay3 + 83 * 60 }],
  });
  assert.equal(text, "★ *Alice* solved day 3 part 2 (1h 23m after unlock)");
});

test("part 1 uses a hollow star and part 2 a filled one", () => {
  const text = formatLeaderboardEvents(2026, {
    joined: [],
    stars: [
      { memberId: 1, name: "Alice", day: 3, part: 1, ts: unlockDay3 + 60 },
      { memberId: 1, name: "Alice", day: 3, part: 2, ts: unlockDay3 + 120 },
    ],
  });
  assert.match(text!, /^☆ .*part 1/m);
  assert.match(text!, /^★ .*part 2/m);
});

test("joins are listed before stars", () => {
  const text = formatLeaderboardEvents(2026, {
    joined: [{ memberId: 2, name: "Bob" }],
    stars: [{ memberId: 2, name: "Bob", day: 3, part: 1, ts: unlockDay3 + 60 }],
  });
  assert.deepEqual(text!.split("\n").map((l) => l.slice(0, 2)), [":w", "☆ "]);
  assert.match(text!, /\*Bob\* joined the leaderboard/);
});

test("nothing to report yields null so no message is sent", () => {
  assert.equal(formatLeaderboardEvents(2026, { joined: [], stars: [] }), null);
});

test("long bursts are capped with a remainder count", () => {
  const stars = Array.from({ length: 45 }, (_, i) => ({ memberId: i, name: `M${i}`, day: 3, part: 1, ts: unlockDay3 + i }));
  const lines = formatLeaderboardEvents(2026, { joined: [], stars })!.split("\n");
  assert.equal(lines.length, 41);
  assert.equal(lines.at(-1), "…and 5 more");
});

test("standings rank by local score, then stars, and show the top 10", () => {
  const members = Array.from({ length: 12 }, (_, i) => member(i, `M${i}`, i * 10, i));
  members.push(member(99, null, 110, 20));
  const board: Leaderboard = { event: "2026", owner_id: 1, members: Object.fromEntries(members.map((m) => [String(m.id), m])) };
  const lines = formatStandings(board).split("\n");
  assert.equal(lines.length, 10);
  assert.equal(lines[0], "1. *anonymous user #99*: 110 pts, 20★");
  assert.equal(lines[1], "2. *M11*: 110 pts, 11★");
  assert.equal(lines[2], "3. *M10*: 100 pts, 10★");
});

test("unlock message links the puzzle and includes its title", () => {
  const text = formatUnlock(2026, 3, "Lobby Layout", null);
  assert.equal(text, ":christmas_tree: *Day 3 is live:* <https://adventofcode.com/2026/day/3|Lobby Layout>");
});

test("unlock message falls back to the day number when the title is unknown", () => {
  assert.match(formatUnlock(2026, 3, null, null), /<https:\/\/adventofcode.com\/2026\/day\/3\|Day 3>$/);
});

test("unlock message appends standings when a leaderboard is known", () => {
  const board: Leaderboard = { event: "2026", owner_id: 1, members: { "1": member(1, "Alice", 50, 4) } };
  const text = formatUnlock(2026, 3, "Lobby Layout", board);
  assert.match(text, /\n\n\*Standings\*\n1\. \*Alice\*: 50 pts, 4★$/);
});
