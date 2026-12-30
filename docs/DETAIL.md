# OpenCode Go usage meter

Shows OpenCode Go's **5-hour window / week / month** usage buckets in a slim bar above the composer. The bar is **left/right aligned with the message input** (it reuses the composer's `--dsh-composer-*` variables, not the whole tab). It refreshes every five minutes, refreshes immediately when clicked, and shows each bucket's reset time and countdown on hover. Bars are green below 60%, amber from 60–90%, and red at 90% or when the bucket is rate-limited.

## Why

OpenCode Go limits each of three buckets separately (see the [official docs](https://opencode.ai/docs/console/go/)):

| Bucket | Allowance | Resets |
|---|---|---|
| 5-hour window `rolling` | 20% of the monthly allowance | five hours after first use |
| Week `weekly` | 50% of the monthly allowance | Monday 00:00 UTC |
| Month `monthly` | 100% | when a new paid period starts |

Watching only the monthly figure makes it easy to hit the 5-hour window — and get a 429 — while the month still looks roomy.

## Data and privacy

The Host calls `GET https://opencode.ai/inference/go/v1/usage` with the same `OPENCODE_GO_API_KEY` the `opencode-go` route already uses (resolved through `ctx.credentials`). The page only calls this process's `/api/ocg-usage/read`, which returns percentages, statuses and reset instants; **the key never reaches the browser or the session log**. Storing a new key clears the one-minute cache.

## How it works

- Host row `ocg-usage` registers `GET /api/ocg-usage/read` on the authenticated `/api` channel (`?refresh=1` bypasses the one-minute cache; concurrent reads share one fetch); it waits for the `connection` service with `ctx.inject(['connection'])`, so composition order does not matter;
- Browser half renders the bar in the `conversation.input.dock` slot, with its dictionaries registered under the `dsh-ocg-usage` locale namespace so it follows the interface language (Chinese/English).

## Configuration and removal

No configuration. Disabling the bundle removes the bar and the Host route; other dock components are unaffected.
