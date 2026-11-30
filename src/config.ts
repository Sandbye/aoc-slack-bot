import type { AocConfig } from "./aoc.ts";

export interface Config {
  aoc: AocConfig;
  slackWebhookUrl: string | null;
  stateFile: string;
  dryRun: boolean;
}

export function loadConfig(env: Record<string, string | undefined>, now: Date): Config {
  const get = (key: string) => (env[key] ? env[key] : undefined);
  const dryRun = get("DRY_RUN") === "1";
  const problems: string[] = [];

  const leaderboardId = get("AOC_LEADERBOARD_ID");
  if (!leaderboardId) problems.push("AOC_LEADERBOARD_ID is missing");
  else if (!/^\d+$/.test(leaderboardId)) problems.push("AOC_LEADERBOARD_ID must be numeric");

  const session = get("AOC_SESSION");
  const viewKey = get("AOC_VIEW_KEY");
  if (!session && !viewKey) problems.push("AOC_SESSION or AOC_VIEW_KEY is missing");

  const webhook = get("SLACK_WEBHOOK_URL");
  if (!webhook && !dryRun) problems.push("SLACK_WEBHOOK_URL is missing");
  else if (webhook && !webhook.startsWith("https://hooks.slack.com/")) {
    problems.push("SLACK_WEBHOOK_URL must start with https://hooks.slack.com/");
  }

  const year = Number(get("AOC_YEAR") ?? now.getUTCFullYear());
  if (!Number.isInteger(year) || year < 2015) problems.push("AOC_YEAR must be a year from 2015 on");

  if (problems.length > 0) throw new Error(`Invalid configuration: ${problems.join("; ")}`);

  return {
    aoc: {
      year,
      leaderboardId: leaderboardId!,
      session,
      viewKey,
      userAgent: get("AOC_USER_AGENT") ?? "aoc-slack-bot",
    },
    slackWebhookUrl: webhook ?? null,
    stateFile: get("STATE_FILE") ?? ".state/state.json",
    dryRun,
  };
}
