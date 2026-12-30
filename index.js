/**
 * dsh-ocg-usage — Host half.
 *
 * Reads OpenCode Go's published usage endpoint (`GET /inference/go/v1/usage`)
 * with the API key the `opencode-go` pi-ai route already uses, and publishes the
 * three meters to the Web page through one endpoint on the shared `/api`
 * channel (`/api/ocg-usage/read`, authenticated by Connection's browser session).
 *
 * The key never leaves the Host: the response carries only percentages,
 * statuses, reset instants, and a short error reason. Nothing depends on a
 * package import, so the row activates in any profile composition.
 */

const USAGE_URL = 'https://opencode.ai/inference/go/v1/usage'
const ROUTE_PATH = '/api/ocg-usage/read'
const CACHE_TTL_MS = 60_000
const FETCH_TIMEOUT_MS = 20_000
const METERS = ['rolling', 'weekly', 'monthly']
const DEFAULT_KEY_REF = 'OPENCODE_GO_API_KEY'

/** One bucket of the OpenCode Go allowance, clamped to the wire contract. */
function normalizeMeter(source) {
  const percent = Number(source?.percent)
  return {
    status: source?.status === 'rate-limited' ? 'rate-limited' : 'ok',
    percent: Number.isFinite(percent) ? Math.max(0, Math.min(100, Math.round(percent))) : 0,
    resetsAt: typeof source?.resetsAt === 'string' ? source.resetsAt : null,
  }
}

/** Keep contributor text out of a user-visible failure message. */
function safeMessage(error) {
  const text = error instanceof Error ? error.message : 'usage request failed'
  return String(text).slice(0, 200)
}

function jsonResponse(value, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })
}

/** Resolve the Go key through the credential seam, then the launch environment. */
async function apiKey(ctx) {
  const credentials = ctx.get('credentials')
  if (credentials !== undefined) {
    const hit = await credentials.resolve(DEFAULT_KEY_REF)
    if (typeof hit?.value === 'string' && hit.value.length > 0) return hit.value
  }
  const env = process.env[DEFAULT_KEY_REF]
  return typeof env === 'string' && env.length > 0 ? env : undefined
}

/** Fetch and shape the meters; never throws. */
async function readMeters(ctx) {
  const key = await apiKey(ctx)
  if (key === undefined) return { ok: false, reason: 'missing-key' }

  let response
  try {
    response = await fetch(USAGE_URL, {
      headers: {
        authorization: `Bearer ${key}`,
        accept: 'application/json',
        'user-agent': 'opensource-coding-agent · ocg-usage-meter',
      },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    })
  } catch (error) {
    return { ok: false, reason: 'network', message: safeMessage(error) }
  }
  if (!response.ok) {
    const unauthorized = response.status === 401 || response.status === 403
    return { ok: false, reason: unauthorized ? 'unauthorized' : 'http', message: `HTTP ${response.status}` }
  }

  let body
  try {
    body = await response.json()
  } catch {
    return { ok: false, reason: 'invalid-response' }
  }
  const usage = body?.usage
  if (usage === undefined || typeof usage !== 'object') return { ok: false, reason: 'invalid-response' }

  return {
    ok: true,
    fetchedAt: Date.now(),
    meters: Object.fromEntries(METERS.map(name => [name, normalizeMeter(usage[name])])),
  }
}

/**
 * @param {object} ctx - Host Cordis context of this plugin row.
 */
export function apply(ctx) {
  let cached
  let inflight

  const read = async (refresh) => {
    const now = Date.now()
    if (!refresh && cached !== undefined && now - cached.at < CACHE_TTL_MS) return { ...cached.value, cached: true }
    if (inflight !== undefined) return inflight
    inflight = readMeters(ctx).then(
      (value) => {
        if (value.ok) cached = { at: Date.now(), value }
        return { ...value, cached: false }
      },
      (error) => ({ ok: false, reason: 'failed', message: safeMessage(error) }),
    ).finally(() => { inflight = undefined })
    return inflight
  }

  // The connection service may mount AFTER this row (e.g. the web bundle composes
  // `connection` later in the stack), so wait for it instead of probing once at
  // apply time — a one-shot `ctx.get` would silently skip the route forever.
  ctx.inject(['connection'], (connectionCtx) => {
    const connection = connectionCtx.get('connection')
    if (connection === undefined || connection.fetch === undefined) return
    connectionCtx.effect(() => connection.fetch.register({
      path: ROUTE_PATH,
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: async (request) => {
        const refresh = new URL(request.url).searchParams.get('refresh') === '1'
        return jsonResponse(await read(refresh))
      },
    }), 'ocg-usage: /api/ocg-usage/read route')
  })

  ctx.effect(() => ctx.on('credentials/reference-updated', (ref) => {
    if (String(ref) === DEFAULT_KEY_REF) cached = undefined
  }), 'ocg-usage: forget the cached reading when the key changes')
}

export const name = 'ocg-usage'
