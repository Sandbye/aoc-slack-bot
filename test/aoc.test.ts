import { test } from "node:test";
import assert from "node:assert/strict";
import { latestUnlockedDay, parsePuzzleTitle, unlockTime } from "../src/aoc.ts";

test("puzzles unlock at midnight EST, which is 05:00 UTC", () => {
  assert.equal(unlockTime(2026, 1).toISOString(), "2026-12-01T05:00:00.000Z");
  assert.equal(unlockTime(2026, 12).toISOString(), "2026-12-12T05:00:00.000Z");
});

test("no day is unlocked before 1 December 05:00 UTC", () => {
  assert.equal(latestUnlockedDay(2026, new Date("2026-12-01T04:59:59Z")), null);
  assert.equal(latestUnlockedDay(2026, new Date("2026-11-30T12:00:00Z")), null);
});

test("latest unlocked day follows the clock", () => {
  assert.equal(latestUnlockedDay(2026, new Date("2026-12-01T05:00:00Z")), 1);
  assert.equal(latestUnlockedDay(2026, new Date("2026-12-03T04:59:00Z")), 2);
  assert.equal(latestUnlockedDay(2026, new Date("2026-12-03T05:30:00Z")), 3);
});

test("no day past 25 is ever unlocked", () => {
  assert.equal(latestUnlockedDay(2026, new Date("2026-12-31T12:00:00Z")), 25);
  assert.equal(latestUnlockedDay(2026, new Date("2027-01-15T12:00:00Z")), 25);
});

test("puzzle title is read from the day page heading", () => {
  const html = "<main><article><h2>--- Day 1: Secret Entrance ---</h2><p>...</p></article></main>";
  assert.equal(parsePuzzleTitle(html), "Secret Entrance");
});

test("puzzle title is null when the heading is missing", () => {
  assert.equal(parsePuzzleTitle("<html><body>404 Not Found</body></html>"), null);
});

test("puzzle title decodes HTML entities", () => {
  assert.equal(parsePuzzleTitle("<h2>--- Day 4: Rock &amp; Roll ---</h2>"), "Rock & Roll");
});
