#!/usr/bin/env bash
# One-time setup of the bot as a Cloud Run job on a Cloud Scheduler trigger.
# Usage: AOC_LEADERBOARD_ID=123456 [AUTH=view-key|session] [PROJECT=..] [REGION=..] deploy/gcp.sh
# Re-deploy code only: run the "gcloud run jobs deploy" step again.
set -euo pipefail

PROJECT=${PROJECT:-airwallettest}
REGION=${REGION:-europe-west1}
AUTH=${AUTH:-view-key}
: "${AOC_LEADERBOARD_ID:?set AOC_LEADERBOARD_ID}"

JOB=aoc-slack-bot
SA="$JOB@$PROJECT.iam.gserviceaccount.com"
BUCKET="$PROJECT-aoc-slack-bot-state"
WEBHOOK_SECRET=aoc-slack-webhook-url
case "$AUTH" in
  view-key) AUTH_SECRET=aoc-view-key; AUTH_ENV=AOC_VIEW_KEY ;;
  session) AUTH_SECRET=aoc-session; AUTH_ENV=AOC_SESSION ;;
  *) echo "AUTH must be view-key or session" >&2; exit 1 ;;
esac

gcloud iam service-accounts create "$JOB" --project "$PROJECT" --display-name "Advent of Code Slack bot"

gcloud storage buckets create "gs://$BUCKET" --project "$PROJECT" --location "$REGION" \
  --uniform-bucket-level-access --public-access-prevention
gcloud storage buckets add-iam-policy-binding "gs://$BUCKET" \
  --member "serviceAccount:$SA" --role roles/storage.objectUser

for secret in "$WEBHOOK_SECRET" "$AUTH_SECRET"; do
  read -rsp "Value for secret $secret: " value; echo
  printf '%s' "$value" | gcloud secrets create "$secret" --project "$PROJECT" \
    --replication-policy automatic --data-file=-
  gcloud secrets add-iam-policy-binding "$secret" --project "$PROJECT" \
    --member "serviceAccount:$SA" --role roles/secretmanager.secretAccessor
done

gcloud run jobs deploy "$JOB" --source . --project "$PROJECT" --region "$REGION" \
  --service-account "$SA" --max-retries 0 --task-timeout 2m \
  --set-env-vars "AOC_LEADERBOARD_ID=$AOC_LEADERBOARD_ID,STATE_FILE=/state/state.json" \
  --set-secrets "SLACK_WEBHOOK_URL=$WEBHOOK_SECRET:latest,$AUTH_ENV=$AUTH_SECRET:latest" \
  --add-volume "name=state,type=cloud-storage,bucket=$BUCKET,mount-options=uid=1000;gid=1000" \
  --add-volume-mount "volume=state,mount-path=/state"

gcloud run jobs add-iam-policy-binding "$JOB" --project "$PROJECT" --region "$REGION" \
  --member "serviceAccount:$SA" --role roles/run.invoker

# Every 30 min in December; 05:07 UTC lands right after the 05:00 UTC unlock.
gcloud scheduler jobs create http "$JOB" --project "$PROJECT" --location "$REGION" \
  --schedule "7,37 * * 12 *" --time-zone UTC --http-method POST \
  --uri "https://run.googleapis.com/v2/projects/$PROJECT/locations/$REGION/jobs/$JOB:run" \
  --oauth-service-account-email "$SA"
