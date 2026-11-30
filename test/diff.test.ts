import { test } from "node:test";
import assert from "node:assert/strict";
import { diffLeaderboards, memberName } from "../src/diff.ts";
import type { Leaderboard, Member } from "../src/aoc.ts";

function member(id: number, name: string | null, stars: Record<string, Record<string, number>>): Member {
  const completion_day_level: Member["completion_day_level"] = {};
  for (const [day, parts] of Object.entries(stars)) {
    completion_day_level[day] = {};
    for (const [part, ts] of Object.entries(parts)) {
      completion_day_level[day]![part] = { get_star_ts: ts, star_index: 0 };
    }
  }
  return {
    id,
    name,
    stars: Object.values(stars).reduce((n, p) => n + Object.keys(p).length, 0),
    local_score: 0,
    last_star_ts: 0,
    completion_day_level,
  };
}

function board(...members: Member[]): Leaderboard {
  return { event: "2026", owner_id: 1, members: Object.fromEntries(members.map((m) => [String(m.id), m])) };
}

test("no previous snapshot yields no events", () => {
  const next = board(member(1, "Alice", { "1": { "1": 100 } }));
  assert.deepEqual(diffLeaderboards(null, next), { joined: [], stars: [] });
});

test("a new star is reported with member, day, part and timestamp", () => {
  const prev = board(member(1, "Alice", { "1": { "1": 100 } }));
  const next = board(member(1, "Alice", { "1": { "1": 100, "2": 200 } }));
  assert.deepEqual(diffLeaderboards(prev, next).stars, [{ memberId: 1, name: "Alice", day: 1, part: 2, ts: 200 }]);
});

test("stars already in the previous snapshot are not reported again", () => {
  const prev = board(member(1, "Alice", { "1": { "1": 100, "2": 200 } }));
  const next = board(member(1, "Alice", { "1": { "1": 100, "2": 200 } }));
  assert.deepEqual(diffLeaderboards(prev, next).stars, []);
});

test("stars are ordered by the time they were earned", () => {
  const prev = board(member(1, "Alice", {}), member(2, "Bob", {}));
  const next = board(member(1, "Alice", { "1": { "1": 300 } }), member(2, "Bob", { "1": { "1": 100, "2": 200 } }));
  assert.deepEqual(
    diffLeaderboards(prev, next).stars.map((s) => [s.name, s.part, s.ts]),
    [["Bob", 1, 100], ["Bob", 2, 200], ["Alice", 1, 300]],
  );
});

test("a member who joins is reported along with stars they already hold", () => {
  const prev = board(member(1, "Alice", {}));
  const next = board(member(1, "Alice", {}), member(2, "Bob", { "1": { "1": 100 } }));
  const events = diffLeaderboards(prev, next);
  assert.deepEqual(events.joined, [{ memberId: 2, name: "Bob" }]);
  assert.deepEqual(events.stars, [{ memberId: 2, name: "Bob", day: 1, part: 1, ts: 100 }]);
});

test("a member who leaves produces no events", () => {
  const prev = board(member(1, "Alice", {}), member(2, "Bob", { "1": { "1": 100 } }));
  const next = board(member(1, "Alice", {}));
  assert.deepEqual(diffLeaderboards(prev, next), { joined: [], stars: [] });
});

test("anonymous members get a stable placeholder name", () => {
  assert.equal(memberName(member(42, null, {})), "anonymous user #42");
  assert.equal(memberName(member(42, "Alice", {})), "Alice");
});
