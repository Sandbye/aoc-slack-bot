import { test } from "node:test";
import assert from "node:assert/strict";
import { loadConfig } from "../src/config.ts";

const base = {
  AOC_LEADERBOARD_ID: "123456",
  AOC_SESSION: "abc",
  SLACK_WEBHOOK_URL: "https://hooks.slack.com/services/T/B/X",
};
const now = new Date("2026-12-01T00:00:00Z");

test("a complete environment produces a config with defaults", () => {
  const c = loadConfig(base, now);
  assert.equal(c.aoc.year, 2026);
  assert.equal(c.aoc.leaderboardId, "123456");
  assert.equal(c.aoc.userAgent, "aoc-slack-bot");
  assert.equal(c.stateFile, ".state/state.json");
  assert.equal(c.dryRun, false);
});

test("every missing variable is named in one error", () => {
  assert.throws(() => loadConfig({}, now), /AOC_LEADERBOARD_ID.*AOC_SESSION or AOC_VIEW_KEY.*SLACK_WEBHOOK_URL/);
});

test("a view key can stand in for the session cookie", () => {
  const { AOC_SESSION: _, ...rest } = base;
  assert.equal(loadConfig({ ...rest, AOC_VIEW_KEY: "key" }, now).aoc.viewKey, "key");
});

test("dry run needs no Slack webhook", () => {
  const { SLACK_WEBHOOK_URL: _, ...rest } = base;
  assert.equal(loadConfig({ ...rest, DRY_RUN: "1" }, now).dryRun, true);
});

test("the leaderboard id must be numeric", () => {
  assert.throws(() => loadConfig({ ...base, AOC_LEADERBOARD_ID: "123/../x" }, now), /AOC_LEADERBOARD_ID must be numeric/);
});

test("the webhook must be a Slack https URL", () => {
  assert.throws(() => loadConfig({ ...base, SLACK_WEBHOOK_URL: "http://example.com/hook" }, now), /SLACK_WEBHOOK_URL/);
});

test("AOC_YEAR overrides the current year", () => {
  assert.equal(loadConfig({ ...base, AOC_YEAR: "2025" }, now).aoc.year, 2025);
});

test("an empty variable counts as missing", () => {
  assert.throws(() => loadConfig({ ...base, AOC_SESSION: "" }, now), /AOC_SESSION or AOC_VIEW_KEY/);
});
