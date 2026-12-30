# dsh-ocg-usage

**OpenCode Go usage meter for DeepSeek Harness** — a slim status bar above the composer showing the three OpenCode Go quota buckets, aligned with the message input.

> 中文说明见下方 [中文](#中文)。

## What it shows

OpenCode Go limits three buckets separately (see the [official docs](https://opencode.ai/docs/console/go/)):

| Bucket | Allowance | Resets |
|---|---|---|
| 5-hour window `rolling` | 20% of the monthly allowance | five hours after first use |
| Week `weekly` | 50% of the monthly allowance | Monday 00:00 UTC |
| Month `monthly` | 100% | when a new paid period starts |

Watching only the monthly number makes it easy to hit the 5-hour window — and get a 429 — while the month still looks roomy. This bar shows all three at once:

```
OpenCode Go   5小时 ▇▇▁ 20%   本周 ▇▇ 21%   本月 ▇ 14%        更新于 17:32 · 点击刷新
```

- **Left/right aligned with the message input**, not the whole tab — it uses the same `--dsh-composer-*` CSS variables as the composer.
- Bars are green below 60%, amber 60–90%, red at ≥90% or when a bucket is `rate-limited` (shows `已限额`).
- Hover a bucket for its reset time and countdown.
- Refreshes every 5 minutes; click the bar to refresh immediately.
- On narrow screens (<640px) the right-hand hint hides and the tracks shrink.

## Install

### A. From a local folder (this repo checkout)

1. Copy the `dsh-ocg-usage` folder into your workspace, e.g. `D:\Deep_learn\dsh\dsh-ocg-usage`.
2. In DeepSeek Harness: **Plugins → Add plugin**, and paste the absolute folder path. Or use the plugin manager tool: `plugin_manager` `install_bundle` with that absolute path.
3. Make sure your profile stores `OPENCODE_GO_API_KEY` (usually under **Settings → Models**, or in `~/.dsh/.credentials.yaml` under `refs`).
4. Restart DeepSeek Harness (or reload the page once); the bar appears above the message input.

### B. From npm (after you publish it)

```sh
dsh plugin --profile <your-profile> add dsh-ocg-usage
```

Then restart the profile. Publish with `npm publish` from this folder — no build step, no dependencies.

### C. From GitHub

```sh
dsh plugin --profile <your-profile> add github:<owner>/dsh-ocg-usage
```

## Compatibility

- Built and tested on **DeepSeek Harness 0.2.2-rc.5** (desktop and `web` profiles).
- Requires the Web client (`dsh-web-app` bundle), because it renders in `conversation.input.dock`.
- No dependencies, no install scripts, no build step. Works on Windows/macOS/Linux.
- If your DSH build is much older than 0.2.1, the `dsh.client` declarations or the `/api` route registry may differ; upgrade DSH first.

## Data and privacy

The Host calls `GET https://opencode.ai/inference/go/v1/usage` with the same `OPENCODE_GO_API_KEY` your `opencode-go` route already uses (resolved through `ctx.credentials`). The page only calls this process's authenticated `GET /api/ocg-usage/read` — never `opencode.ai` directly and never with the key. The response contains percentages, statuses and reset instants only. Changing the key clears the one-minute cache.

## How it works

- **Host** (`index.js`): registers `GET /api/ocg-usage/read` on Connection's authenticated `/api` channel (waits for the `connection` service with `ctx.inject`, so it works regardless of composition order). `?refresh=1` bypasses a 1-minute cache; concurrent reads share one fetch.
- **Browser** (`client.js`): registers a `conversation.input.dock` slot; dictionaries live under the `dsh-ocg-usage` locale namespace (Chinese + English).
- The manifest opts into the Web client via `dsh.client` (`platform: "web"`).

## Configuration

None. Everything is derived from the existing `opencode-go` credential.

## Removing

Disable the bundle in Plugins, or remove it: `dsh plugin --profile <profile> remove dsh-ocg-usage`. Other dock components are unaffected.

## Publishing checklist (for the maintainer)

- `package.json` already points at `https://github.com/hu-four/dsh-ocg-usage` (update if you fork under another account).
- `npm pack --dry-run` and check the file list includes `index.js`, `client.js`, `cordis.patch.yml`, `locale/*.json`, `docs`, `icon.svg`, `README.md`, `LICENSE`.
- Bump `version` per change; `image` files under `docs/` are not needed.

---

## 中文

在输入框上方显示 OpenCode Go 的三个额度桶（5 小时 / 本周 / 本月），**宽度与输入框左右对齐**（不是整个 tab）：

```
OpenCode Go   5小时 ▇▇▁ 20%   本周 ▇▇ 21%   本月 ▇ 14%        更新于 17:32 · 点击刷新
```

- <60% 绿、60–90% 黄、≥90% 或已限额 红；悬停看重置时间与倒计时；每 5 分钟自动刷新，点一下立即刷新
- 密钥只在 Host 进程内使用，浏览器只访问本机的 `/api/ocg-usage/read`

### 安装（本地目录）

1. 把整个 `dsh-ocg-usage` 文件夹放到你的工作区，例如 `D:\Deep_learn\dsh\dsh-ocg-usage`
2. **插件 → 添加插件**，粘贴这个文件夹的绝对路径；或在插件管理工具里 `install_bundle` 指向它
3. 确认 profile 里已有 `OPENCODE_GO_API_KEY`（设置 → 模型，或 `~/.dsh/.credentials.yaml` 的 `refs`）
4. 重启 DeepSeek Harness（或刷新页面），输入框上方就会出现这条状态条

### 安装（发布到 npm 后）

```sh
dsh plugin --profile <你的 profile> add dsh-ocg-usage
```

### 兼容性

已在 **DeepSeek Harness 0.2.2-rc.5** 的桌面端和 `web` profile 实测；需要 Web 客户端（`dsh-web-app` bundle）。无依赖、无构建步骤。太旧的 DSH 版本可能不支持 `dsh.client` 声明或 `/api` 路由，请先升级。
