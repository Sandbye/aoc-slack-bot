# aoc-slack-bot

Posts Advent of Code activity from a private leaderboard into one Slack channel:

- **Day unlock**: when a puzzle opens (06:00 Danish time), a link with the puzzle title plus the current top 10.
- **Stars**: who solved which day and part, and how long after unlock.
- **Joins**: new members on the leaderboard.

Runs every 30 minutes during December, either as a Cloud Run job in GCP or as a GitHub Actions cron job. No runtime dependencies (Node 24 runs the TypeScript directly).

## Setup on GCP (Cloud Run job)

1. Slack channel and incoming webhook, and leaderboard access: steps 1 to 3 below.
2. `AOC_LEADERBOARD_ID=123456 deploy/gcp.sh` (defaults: `PROJECT=airwallettest`, `REGION=europe-west1`, `AUTH=view-key`). It asks for the webhook URL and the view key or session, and creates:
   - service account `aoc-slack-bot`
   - bucket `<project>-aoc-slack-bot-state`, mounted at `/state` for the state file
   - secrets `aoc-slack-webhook-url` and `aoc-view-key` (or `aoc-session`)
   - Cloud Run job `aoc-slack-bot`, built from the `Dockerfile` via Cloud Build
   - Cloud Scheduler job `aoc-slack-bot` on `7,37 * * 12 *` UTC
3. Run once by hand to take the baseline: `gcloud run jobs execute aoc-slack-bot --project airwallettest --region europe-west1`.

Ship a code change by re-running the `gcloud run jobs deploy` step from the script.

## Setup on GitHub Actions

1. **Slack channel**: create it, e.g. `#advent-of-code`.
2. **Slack app with an incoming webhook**: <https://api.slack.com/apps> → Create New App → From scratch → Incoming Webhooks → on → Add New Webhook to Workspace → pick the channel. Copy the webhook URL.
3. **Leaderboard access**: the leaderboard id is the number in `adventofcode.com/<year>/leaderboard/private/view/<id>`. Then either:
   - a **read-only view key** (preferred: it cannot act as you). The leaderboard owner creates one on the leaderboard page.
   - or the **`session` cookie** of a leaderboard member, from the browser dev tools on adventofcode.com. It acts as that account and expires eventually; renew it when the run fails with a non-200 leaderboard fetch.
4. **GitHub repo**: push this repo, then under Settings → Secrets and variables → Actions add:

   | Kind | Name | Value |
   |---|---|---|
   | Variable | `AOC_LEADERBOARD_ID` | leaderboard id |
   | Secret | `AOC_VIEW_KEY` or `AOC_SESSION` | from step 3 |
   | Secret | `SLACK_WEBHOOK_URL` | from step 2 |
   | Variable (optional) | `AOC_USER_AGENT` | e.g. `aoc-slack-bot (+https://github.com/<owner>/<repo>)`; the AoC author asks automated tools to identify themselves |

5. Run the `bot` workflow once by hand (Actions → bot → Run workflow). The first run stores a silent baseline of the leaderboard, so existing stars are not replayed.

Scheduled workflows only run from the default branch.

## Behaviour notes

- The leaderboard is fetched at most once per 15 minutes, as adventofcode.com asks.
- A day is announced only if its page actually exists. A page still missing 3 hours after unlock means the event has fewer days (2025 had 12), and the bot stops trying for that day.
- If a Slack post fails, the stars are retried on the next run; the workflow run goes red.
- State lives in the Actions cache (`.state/state.json`). If it is lost, the next run takes a new silent baseline.
- Cost: about 1.500 Actions minutes in December. Free on a public repo; on a private repo it fits the free tier only if little else runs.

## Local run

    npm ci
    npm test
    DRY_RUN=1 AOC_LEADERBOARD_ID=123456 AOC_VIEW_KEY=... node src/main.ts

`DRY_RUN=1` prints messages instead of posting. `AOC_YEAR` overrides the event year, `STATE_FILE` the state path.
