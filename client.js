/**
 * dsh-ocg-usage/client — browser half.
 *
 * Draws one compact status bar in `conversation.input.dock` above the composer:
 * OpenCode Go's 5-hour, weekly and monthly meters, refreshed every five minutes
 * and on click. Reads `/api/ocg-usage/read` (authenticated by the page's own
 * browser session); it never sees a key.
 *
 * Width follows the composer card: the same side clearance, dock inset and
 * max width the composer itself uses, so the bar left/right-aligns with the
 * input box rather than with the tab.
 */

(function installOcgUsageMeter(root) {
  if (typeof root.__ModuleLoader__ === 'undefined') return

  root.__ModuleLoader__.load({
    id: 'dsh-ocg-usage',
    factory(require) {
      const React = require('react')
      const h = React.createElement

      const REFRESH_MS = 5 * 60 * 1000
      const ENDPOINT = '/api/ocg-usage/read'
      const METER_ORDER = ['rolling', 'weekly', 'monthly']

      const CSS = `
.dsh-ocg-meter{display:flex;align-items:center;gap:10px;box-sizing:border-box;width:calc(100% - var(--dsh-composer-side-clearance) - var(--dsh-composer-side-clearance) - var(--dsh-composer-dock-inset) - var(--dsh-composer-dock-inset));max-width:var(--dsh-composer-card-max-width);margin:0 auto;padding:4px 10px;font-size:11px;line-height:1.2;color:var(--dsw-text-secondary,#8b8b93);border-radius:8px;cursor:pointer;user-select:none}
.dsh-ocg-meter:hover{background:var(--dsw-surface-hover,rgba(127,127,127,.08))}
.dsh-ocg-meter:focus-visible{outline:2px solid var(--dsw-accent,#3d7cf2);outline-offset:1px}
.dsh-ocg-label{font-weight:600;white-space:nowrap;opacity:.9}
.dsh-ocg-bucket{display:flex;align-items:center;gap:5px;white-space:nowrap}
.dsh-ocg-bucket-label{opacity:.75}
.dsh-ocg-track{position:relative;width:46px;height:4px;border-radius:2px;background:var(--dsw-border-subtle,rgba(127,127,127,.25));overflow:hidden}
.dsh-ocg-fill{position:absolute;inset:0 auto 0 0;border-radius:2px;transition:width .3s ease}
.dsh-ocg-pct{font-variant-numeric:tabular-nums;opacity:.9}
.dsh-ocg-spacer{flex:1}
.dsh-ocg-hint{opacity:.6;white-space:nowrap}
.dsh-ocg-error{color:var(--dsw-text-danger,#c04a3a);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:46ch}
@media (max-width:640px){.dsh-ocg-hint{display:none}.dsh-ocg-track{width:32px}}
`

      const DICT = {
        zh: {
          label: 'OpenCode Go',
          rolling: '5小时',
          weekly: '本周',
          monthly: '本月',
          refresh: '点击刷新',
          loading: '读取中…',
          updated: '更新于',
          resets: '重置',
          rateLimited: '已限额',
          missingKey: '未找到 OPENCODE_GO_API_KEY',
          unauthorized: '密钥无效或无权限',
          network: '无法连接 opencode.ai',
          http: '服务返回错误',
          invalid: '响应格式无法识别',
          failed: '读取失败',
        },
        en: {
          label: 'OpenCode Go',
          rolling: '5h',
          weekly: 'Week',
          monthly: 'Month',
          refresh: 'Click to refresh',
          loading: 'Loading…',
          updated: 'Updated',
          resets: 'resets',
          rateLimited: 'Limited',
          missingKey: 'OPENCODE_GO_API_KEY not configured',
          unauthorized: 'Key rejected',
          network: 'Cannot reach opencode.ai',
          http: 'Service error',
          invalid: 'Unrecognized response',
          failed: 'Failed',
        },
      }

      const ReasonKey = {
        'missing-key': 'missingKey',
        unauthorized: 'unauthorized',
        network: 'network',
        http: 'http',
        'invalid-response': 'invalid',
      }

      function colorFor(percent, limited) {
        if (limited || percent >= 90) return 'var(--dsw-danger,#d64545)'
        if (percent >= 60) return 'var(--dsw-warning,#d18b2a)'
        return 'var(--dsw-success,#3aa76d)'
      }

      function formatClock(ms) {
        if (!Number.isFinite(ms)) return ''
        const d = new Date(ms)
        return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
      }

      function formatCountdown(resetsAt) {
        const target = Date.parse(resetsAt ?? '')
        if (!Number.isFinite(target)) return ''
        const diff = target - Date.now()
        if (diff <= 0) return '<1m'
        const minutes = Math.floor(diff / 60000)
        if (minutes < 60) return `${minutes}m`
        const hours = Math.floor(minutes / 60)
        if (hours < 48) return `${hours}h${minutes % 60 ? String(minutes % 60).padStart(2, '0') : ''}`
        return `${Math.floor(hours / 24)}d`
      }

      // Namespace formatter; the slot-injected `t` seat replaces it once mounted.
      let fallbackT = (key) => DICT.en[key] ?? key

      async function readMeters(refresh) {
        const response = await fetch(`${ENDPOINT}${refresh ? '?refresh=1' : ''}`, {
          credentials: 'same-origin',
          headers: { accept: 'application/json' },
        })
        if (response.status === 401) return { ok: false, reason: 'unauthorized' }
        if (!response.ok) return { ok: false, reason: 'http', message: `HTTP ${response.status}` }
        return response.json()
      }

      function MeterBar(props) {
        const t = typeof props?.t === 'function' ? props.t : fallbackT
        const [state, setState] = React.useState({ status: 'loading' })
        const [, setTick] = React.useState(0)
        const alive = React.useRef(true)

        const load = React.useCallback(async (refresh) => {
          setState((prev) => (prev.status === 'ready' ? prev : { status: 'loading' }))
          try {
            const result = await readMeters(Boolean(refresh))
            if (alive.current) setState({ status: 'ready', result })
          } catch (error) {
            if (alive.current) setState({ status: 'error', message: error instanceof Error ? error.message : String(error) })
          }
        }, [])

        React.useEffect(() => {
          alive.current = true
          void load(false)
          const timer = setInterval(() => { void load(false) }, REFRESH_MS)
          const ticker = setInterval(() => { setTick((n) => n + 1) }, 60_000)
          return () => { alive.current = false; clearInterval(timer); clearInterval(ticker) }
        }, [load])

        let body
        if (state.status === 'loading') {
          body = h('span', { className: 'dsh-ocg-bucket-label' }, t('loading'))
        } else if (state.status === 'error') {
          body = h('span', { className: 'dsh-ocg-error', title: state.message }, state.message)
        } else if (state.result?.ok !== true) {
          const text = t(ReasonKey[state.result?.reason] ?? 'failed')
          body = h('span', { className: 'dsh-ocg-error', title: text }, text)
        } else {
          const meters = state.result.meters ?? {}
          body = METER_ORDER.map((name) => {
            const meter = meters[name] ?? { percent: 0, status: 'ok', resetsAt: null }
            const limited = meter.status === 'rate-limited'
            return h('span', {
              key: name,
              className: 'dsh-ocg-bucket',
              title: `${t(name)} · ${t('resets')} ${meter.resetsAt ?? '-'} · ${formatCountdown(meter.resetsAt)}`,
            },
            h('span', { className: 'dsh-ocg-bucket-label' }, t(name)),
            h('span', { className: 'dsh-ocg-track' },
              h('span', { className: 'dsh-ocg-fill', style: { width: `${meter.percent}%`, background: colorFor(meter.percent, limited) } })),
            h('span', {
              className: 'dsh-ocg-pct',
              style: limited ? { color: 'var(--dsw-danger,#d64545)', fontWeight: 600 } : null,
            }, limited ? t('rateLimited') : `${meter.percent}%`))
          })
        }

        const hint = state.status === 'ready' && state.result?.ok
          ? `${t('updated')} ${formatClock(state.result.fetchedAt)} · ${t('refresh')}`
          : t('refresh')

        return h('div', {
          className: 'dsh-ocg-meter',
          role: 'status',
          tabIndex: 0,
          title: hint,
          'aria-label': `${t('label')} · ${hint}`,
          onClick: () => { void load(true) },
          onKeyDown: (event) => {
            if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); void load(true) }
          },
        },
        h('style', null, CSS),
        h('span', { className: 'dsh-ocg-label' }, t('label')),
        body,
        h('span', { className: 'dsh-ocg-spacer' }),
        h('span', { className: 'dsh-ocg-hint' }, hint))
      }

      return {
        inject: ['slots', 'locale'],
        apply(ctx) {
          ctx.effect(() => ctx.locale.register('dsh-ocg-usage', DICT), 'ocg-usage: dictionaries')
          const bound = typeof ctx.locale.bind === 'function' ? ctx.locale.bind('dsh-ocg-usage') : undefined
          if (bound !== undefined) {
            fallbackT = (key) => {
              const translated = bound(key)
              return translated === key ? (DICT.en[key] ?? key) : translated
            }
          }
          ctx.slots.inject('conversation.input.dock', () => ctx.slots.register({
            name: 'conversation.input.dock',
            id: 'ocg-usage',
            order: 20,
            locale: 'dsh-ocg-usage',
          }, MeterBar))
        },
      }
    },
  })
})(typeof window === 'undefined' ? globalThis : window)