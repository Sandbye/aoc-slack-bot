import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { fetchLeaderboard, fetchPuzzlePage } from "./aoc.ts";
import { loadConfig } from "./config.ts";
import { emptyState, runOnce, type State } from "./run.ts";

async function loadState(path: string, year: number): Promise<State> {
  let raw: string;
  try {
    raw = await readFile(path, "utf8");
  } catch {
    console.log(`No state at ${path}, starting fresh (first leaderboard fetch is a silent baseline).`);
    return emptyState(year);
  }
  try {
    return JSON.parse(raw) as State;
  } catch {
    console.warn(`State at ${path} is not valid JSON, starting fresh.`);
    return emptyState(year);
  }
}

async function saveState(path: string, state: State): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  const tmp = `${path}.tmp`;
  await writeFile(tmp, JSON.stringify(state));
  await rename(tmp, path);
}

async function postToSlack(webhookUrl: string, text: string): Promise<void> {
  const res = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, unfurl_links: false, unfurl_media: false }),
  });
  if (!res.ok) throw new Error(`Slack post failed: HTTP ${res.status} ${await res.text()}`);
}

const config = loadConfig(process.env, new Date());
const state = await loadState(config.stateFile, config.aoc.year);

const result = await runOnce(state, config.aoc.year, {
  now: () => new Date(),
  fetchLeaderboard: () => fetchLeaderboard(config.aoc),
  fetchPuzzlePage: (day) => fetchPuzzlePage(config.aoc, day),
  post: async (text) => {
    if (config.dryRun || !config.slackWebhookUrl) {
      console.log(`--- would post ---\n${text}\n------------------`);
      return;
    }
    await postToSlack(config.slackWebhookUrl, text);
  },
});

await saveState(config.stateFile, result.state);
for (const err of result.errors) console.error(err.message);
if (result.errors.length > 0) process.exitCode = 1;
