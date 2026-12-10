import { clsx } from 'clsx'
import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Bookmark, Check, Download, History } from 'lucide-react'
import { btn } from '../../components/ui'
import { InfoTip } from '../../components/controls'
import { fmtDate } from '../../lib/market'
import { STRATS, type Report } from './mock'

const usd = (v: number, d = 0) => (isFinite(v) ? `$${Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })}` : '∞')
export const money = (v: number, d = 0) => (Math.abs(v) < 0.5 && d === 0 ? '$0' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${usd(v, d)}`)
export const pct = (v: number, d = 1, sign = true) => `${v > 0 && sign ? '+' : v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(d)}%`
export const tone = (v: number) => (v > 0.005 ? 'text-pos' : v < -0.005 ? 'text-neg' : '')

export function Card({ title, aside, children, className }: { title?: ReactNode; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={clsx('min-w-0 rounded-xl border border-line bg-surface', className)}>
      {title && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3 sm:px-5">
          <h3 className="text-[14px] font-medium">{title}</h3>
          {aside}
        </div>
      )}
      <div className="p-4 sm:p-5">{children}</div>
    </section>
  )
}

function Tile({ label, tip, value, cls, sub, big }: { label: string; tip?: string; value: string; cls?: string; sub?: string; big?: boolean }) {
  return (
    <div className="bg-surface px-4 py-3">
      <dt className="flex items-center gap-1.5 text-[12px] text-dim">{label}{tip && <InfoTip text={tip} />}</dt>
      <dd className={clsx('num mt-1', big ? 'text-[22px]' : 'text-[16px]', cls)}>{value}</dd>
      {sub && <dd className="mt-0.5 text-[11.5px] text-dim">{sub}</dd>}
    </div>
  )
}

/* ── equity + drawdown chart ── */
function EquityChart({ R, bench }: { R: Report; bench: boolean }) {
  const { i18n } = useTranslation()
  const W = 760
  const H = 240
  const D = 70
  const pts = R.equity
  const g = useMemo(() => {
    const step = Math.max(1, Math.floor(pts.length / 300))
    const xs = pts.filter((_, i) => i % step === 0 || i === pts.length - 1)
    const vals = xs.flatMap((p) => (bench ? [p.v, p.b] : [p.v]))
    const lo = Math.min(...vals)
    const hi = Math.max(...vals)
    const pad = (hi - lo) * 0.08 || 1
    const y0 = lo - pad
    const y1 = hi + pad
    const sx = (i: number) => (i / (xs.length - 1)) * W
    const sy = (v: number) => 8 + ((H - 16) * (y1 - v)) / (y1 - y0)
    const line = (k: 'v' | 'b') => xs.map((p, i) => `${i ? 'L' : 'M'}${sx(i).toFixed(1)} ${sy(p[k]).toFixed(1)}`).join('')
    let pk = -Infinity
    const dds = xs.map((p) => ((pk = Math.max(pk, p.v)), (p.v - pk) / pk))
    const mdd = Math.min(-0.001, ...dds)
    const dy = (v: number) => 4 + ((D - 8) * v) / mdd
    const dd = `M0 4${dds.map((v, i) => `L${sx(i).toFixed(1)} ${dy(v).toFixed(1)}`).join('')}L${W} 4Z`
    const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => ({ x: f * W, d: xs[Math.round(f * (xs.length - 1))].d }))
    const grid = [0, 0.5, 1].map((f) => y0 + (y1 - y0) * f)
    return { v: line('v'), b: line('b'), dd, ticks, grid, sy, start: sy(R.config.capital), mdd }
  }, [pts, bench, R.config.capital])
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="block h-[220px] w-full sm:h-[260px]" role="img" aria-label="Equity">
        {g.grid.map((v, i) => (
          <line key={i} x1="0" x2={W} y1={g.sy(v)} y2={g.sy(v)} stroke="var(--line)" vectorEffect="non-scaling-stroke" />
        ))}
        <line x1="0" x2={W} y1={g.start} y2={g.start} stroke="var(--line-strong)" strokeDasharray="3 4" vectorEffect="non-scaling-stroke" />
        {bench && <path d={g.b} fill="none" stroke="var(--mut)" strokeOpacity=".7" strokeWidth="1.25" strokeDasharray="4 3" vectorEffect="non-scaling-stroke" />}
        <path d={g.v} fill="none" stroke="var(--accent)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      </svg>
      <svg viewBox={`0 0 ${W} ${D}`} preserveAspectRatio="none" className="mt-2 block h-[56px] w-full" aria-hidden>
        <line x1="0" x2={W} y1="4" y2="4" stroke="var(--line-strong)" vectorEffect="non-scaling-stroke" />
        <path d={g.dd} fill="var(--neg)" fillOpacity=".18" stroke="var(--neg)" strokeOpacity=".6" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="mt-1.5 flex justify-between text-[11px] text-dim">
        {g.ticks.map((x, i) => (
          <span key={i} className={clsx(i === 1 || i === 3 ? 'max-sm:hidden' : '')}>{fmtDate(x.d, i18n.language, true)}</span>
        ))}
      </div>
    </div>
  )
}

function Monthly({ R }: { R: Report }) {
  const { t } = useTranslation()
  const years = [...new Set(R.monthly.map((m) => m.y))]
  const mx = Math.max(0.005, ...R.monthly.map((m) => Math.abs(m.r)))
  const months = t('bt.r.months', { returnObjects: true }) as string[]
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[620px] border-separate border-spacing-[3px] text-center text-[11.5px]">
        <thead>
          <tr className="text-dim">
            <th className="w-12 text-left font-normal" />
            {months.map((m) => <th key={m} className="font-normal">{m}</th>)}
            <th className="pl-2 text-right font-normal">{t('bt.r.year')}</th>
          </tr>
        </thead>
        <tbody>
          {years.map((y) => {
            const row = R.monthly.filter((m) => m.y === y)
            const tot = row.reduce((a, m) => a * (1 + m.r), 1) - 1
            return (
              <tr key={y}>
                <td className="num text-left text-dim">{y}</td>
                {Array.from({ length: 12 }, (_, mo) => {
                  const m = row.find((x) => x.mo === mo)
                  if (!m) return <td key={mo} className="h-8 rounded bg-surface-2/40" />
                  const a = Math.min(1, Math.abs(m.r) / mx)
                  return (
                    <td key={mo} title={pct(m.r)} className="num h-8 rounded text-ink" style={{ background: `color-mix(in oklab, var(${m.r >= 0 ? '--pos' : '--neg'}) ${Math.round(8 + a * 45)}%, transparent)` }}>
                      {(m.r * 100).toFixed(1)}
                    </td>
                  )
                })}
                <td className={clsx('num pl-2 text-right', tone(tot))}>{pct(tot)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function Bars({ rows }: { rows: { label: string; n: number; pnl: number; sub?: string }[] }) {
  const mx = Math.max(1, ...rows.map((r) => Math.abs(r.pnl)))
  return (
    <ul className="grid gap-3">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 text-[13.5px]">
          <span className="truncate">{r.label} <span className="text-dim">· {r.n}{r.sub ? ` · ${r.sub}` : ''}</span></span>
          <span className={clsx('num', tone(r.pnl))}>{money(r.pnl)}</span>
          <span className="col-span-2 h-1.5 overflow-hidden rounded-full bg-surface-2">
            <i className={clsx('block h-full rounded-full', r.pnl >= 0 ? 'bg-pos/70' : 'bg-neg/70')} style={{ width: `${(Math.abs(r.pnl) / mx) * 100}%` }} />
          </span>
        </li>
      ))}
    </ul>
  )
}

function Histogram({ R }: { R: Report }) {
  const { t } = useTranslation()
  const mx = Math.max(1, ...R.hist.map((b) => b.n))
  return (
    <div>
      <div className="flex h-[140px] items-end gap-1">
        {R.hist.map((b, i) => (
          <div key={i} className="group relative flex h-full flex-1 items-end" title={`${money(b.lo)} … ${money(b.hi)}: ${b.n}`}>
            <i className={clsx('block w-full rounded-t-sm', (b.lo + b.hi) / 2 >= 0 ? 'bg-pos/60' : 'bg-neg/60')} style={{ height: `${Math.max(b.n ? 3 : 0, (b.n / mx) * 100)}%` }} />
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-[11px] text-dim">
        <span className="num">{money(R.hist[0]?.lo ?? 0)}</span>
        <span>{t('bt.r.histMid')}</span>
        <span className="num">{money(R.hist[R.hist.length - 1]?.hi ?? 0)}</span>
      </div>
    </div>
  )
}

const TO_HIST: Partial<Record<string, string>> = { ic: 'ic', csp: 'csp', cc: 'cc', lc: 'lc', strad: 'strad' }
function Trades({ R }: { R: Report }) {
  const { t, i18n } = useTranslation()
  const hp = TO_HIST[R.config.strat]
  const histUrl = (x: Report['trades'][number]) => `/historical?tk=${x.tk}&open=${x.open}&close=${x.close}&preset=${hp}&dte=${R.config.dte}`
  const [n, setN] = useState(15)
  const rows = [...R.trades].reverse()
  const d = (s: string) => fmtDate(s, i18n.language, true)
  return (
    <div>
      <div className="overflow-x-auto max-sm:hidden">
        <table className="w-full text-[13px]">
          <thead>
            <tr className="border-b border-line text-left text-[12px] text-dim">
              <th className="py-2 pr-3 font-normal">{t('bt.r.col.open')}</th>
              <th className="py-2 pr-3 font-normal">{t('bt.r.col.close')}</th>
              <th className="py-2 pr-3 font-normal">{t('bt.r.col.tk')}</th>
              <th className="py-2 pr-3 text-right font-normal">{t('bt.r.col.days')}</th>
              <th className="py-2 pr-3 text-right font-normal">{STRATS[R.config.strat].kind === 'credit' ? t('bt.r.col.got') : t('bt.r.col.paid')}</th>
              <th className="py-2 pr-3 font-normal">{t('bt.r.col.exit')}</th>
              <th className="py-2 text-right font-normal">{t('bt.r.col.pnl')}</th>
              {hp && <th className="w-10" />}
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, n).map((x) => (
              <tr key={x.id} className="border-b border-line last:border-b-0">
                <td className="py-2 pr-3 text-mut">{d(x.open)}</td>
                <td className="py-2 pr-3 text-mut">{d(x.close)}</td>
                <td className="py-2 pr-3 font-medium">{x.tk}</td>
                <td className="num py-2 pr-3 text-right text-mut">{x.days}</td>
                <td className="num py-2 pr-3 text-right text-mut">${x.entry.toFixed(2)}</td>
                <td className="py-2 pr-3 text-mut">{t(`bt.exitK.${x.exit}`)}</td>
                <td className={clsx('num py-2 text-right', tone(x.pnl))}>{money(x.pnl)}</td>
                {hp && (
                  <td className="py-2 pl-2 text-right">
                    <Link to={histUrl(x)} title={t('bt.r.openHist')} aria-label={t('bt.r.openHist')} className="inline-grid h-7 w-7 place-items-center rounded-md text-dim hover:bg-surface-2 hover:text-ink">
                      <History size={14} strokeWidth={1.75} />
                    </Link>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="sm:hidden">
        {rows.slice(0, n).map((x) => (
          <li key={x.id} className="flex items-center justify-between gap-3 border-b border-line py-2.5 last:border-b-0">
            <div className="min-w-0">
              <p className="text-[14px]"><span className="font-medium">{x.tk}</span> <span className="text-dim">· {t(`bt.exitK.${x.exit}`)}</span></p>
              <p className="mt-0.5 text-[12px] text-dim">{d(x.open)} → {d(x.close)} · {t('bt.b.days', { n: x.days })}</p>
            </div>
            <span className="flex items-center gap-2">
              <span className={clsx('num text-[14px]', tone(x.pnl))}>{money(x.pnl)}</span>
              {hp && (
                <Link to={histUrl(x)} aria-label={t('bt.r.openHist')} className="grid h-8 w-8 place-items-center rounded-md text-dim">
                  <History size={15} strokeWidth={1.75} />
                </Link>
              )}
            </span>
          </li>
        ))}
      </ul>
      {n < rows.length && (
        <button type="button" onClick={() => setN((v) => v + 30)} className={btn('secondary', 'sm', 'mt-4 w-full sm:w-auto')}>
          {t('bt.r.more', { n: rows.length - n })}
        </button>
      )}
    </div>
  )
}

function csv(R: Report) {
  const head = 'id,ticker,opened,closed,days,entry_per_share,exit_reason,pnl_usd,commission_usd'
  const body = R.trades.map((x) => [x.id, x.tk, x.open, x.close, x.days, x.entry, x.exit, x.pnl, x.comm.toFixed(2)].join(','))
  const blob = new Blob([[head, ...body].join('\n')], { type: 'text/csv' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `backtest-${R.config.strat}-${R.from}-${R.to}.csv`
  a.click()
  URL.revokeObjectURL(a.href)
}

export default function Results({ R, stale, onSave, savedTick }: { R: Report; stale: boolean; onSave: () => void; savedTick: number }) {
  const { t, i18n } = useTranslation()
  const [bench, setBench] = useState(true)
  const [saved, setSaved] = useState(-1)
  const m = R.m
  const c = R.config
  const lang = i18n.language

  if (!R.trades.length)
    return (
      <div className="mt-10 rounded-xl border border-dashed border-line-strong px-5 py-10 text-center">
        <p className="text-[16px] font-medium">{t('bt.r.none')}</p>
        <p className="mx-auto mt-2 max-w-[460px] text-[14px] leading-relaxed text-mut">{R.skipped ? t('bt.r.noneMoney') : t('bt.r.noneEntry')}</p>
      </div>
    )

  const beat = m.ret - m.bench
  const verdict = t(m.net >= 0 ? 'bt.r.vUp' : 'bt.r.vDown', { y: t(`bt.sum.yrs.${c.years}`), v: money(m.net), p: pct(m.ret), dd: pct(-m.dd) }) + ' ' + t(beat >= 0 ? 'bt.r.vBeat' : 'bt.r.vLag', { b: pct(m.bench) })

  return (
    <div className="mt-12 grid grid-cols-[minmax(0,1fr)] gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="display text-[28px] leading-tight sm:text-[34px]">{t('bt.r.title')}</h2>
          <p className="mt-1 text-[13px] text-dim">
            {fmtDate(R.from, lang, true)} → {fmtDate(R.to, lang, true)} · {t(`bt.s.${c.strat}.n`)} · {c.tickers.join(', ')}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => (onSave(), setSaved(savedTick + 1))} disabled={saved === savedTick} className={btn('secondary', 'sm')}>
            {saved === savedTick ? <Check size={14} strokeWidth={2} className="text-pos" /> : <Bookmark size={14} strokeWidth={1.75} />}
            {saved === savedTick ? t('bt.r.saved') : t('bt.r.save')}
          </button>
          <button type="button" onClick={() => csv(R)} className={btn('secondary', 'sm')}>
            <Download size={14} strokeWidth={1.75} /> CSV
          </button>
          <Link to="/demo" className={btn('secondary', 'sm')}>{t('bt.r.paper')}</Link>
        </div>
      </div>

      {stale && <p className="rounded-lg border border-accent/30 bg-accent/8 px-3.5 py-2.5 text-[13.5px]">{t('bt.r.stale')}</p>}

      <p className="max-w-[760px] text-[16px] leading-relaxed">{verdict}</p>

      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line lg:grid-cols-4">
        <Tile big label={t('bt.r.net')} value={money(m.net)} cls={tone(m.net)} sub={t('bt.r.netSub', { v: usd(c.capital) })} />
        <Tile big label={t('bt.r.ret')} value={pct(m.ret)} cls={tone(m.ret)} sub={t('bt.r.perYear', { v: pct(m.cagr) })} />
        <Tile big label={t('bt.r.dd')} tip={t('bt.r.ddTip')} value={pct(-m.dd)} cls="text-neg" sub={money(-m.ddUsd)} />
        <Tile big label={t('bt.r.win')} value={pct(m.win, 0, false)} sub={t('bt.r.ofN', { n: m.n })} />
      </dl>
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-4">
        <Tile label={t('bt.r.avgWin')} value={money(m.avgWin)} cls="text-pos" />
        <Tile label={t('bt.r.avgLoss')} value={money(m.avgLoss)} cls="text-neg" />
        <Tile label={t('bt.r.pf')} tip={t('bt.r.pfTip')} value={isFinite(m.pf) ? m.pf.toFixed(2) : '∞'} />
        <Tile label={t('bt.r.avg')} tip={t('bt.r.avgTip')} value={money(m.avg)} cls={tone(m.avg)} />
        <Tile label={t('bt.r.best')} value={money(m.best)} cls="text-pos" />
        <Tile label={t('bt.r.worst')} value={money(m.worst)} cls="text-neg" />
        <Tile label={t('bt.r.hold')} value={t('bt.b.days', { n: Math.round(m.hold) })} />
        <Tile label={t('bt.r.lossRun')} tip={t('bt.r.lossRunTip')} value={String(m.lossRun)} />
        <Tile label={t('bt.r.sharpe')} tip={t('bt.r.sharpeTip')} value={m.sharpe.toFixed(2)} />
        <Tile label={t('bt.r.comm')} value={usd(m.comm)} />
        <Tile label={t('bt.r.bench')} value={pct(m.bench)} cls={tone(m.bench)} sub={t('bt.r.benchDd', { v: pct(-m.benchDd) })} />
        <Tile label={t('bt.r.skipped')} tip={t('bt.r.skippedTip')} value={String(R.skipped)} />
      </dl>

      <Card
        title={t('bt.r.equity')}
        aside={
          <button type="button" onClick={() => setBench((b) => !b)} aria-pressed={bench} className="flex items-center gap-2 text-[12.5px] text-mut hover:text-ink">
            <i className={clsx('h-0 w-5 border-t-[1.5px] border-dashed', bench ? 'border-mut' : 'border-line-strong')} />
            {t('bt.r.withSpy')}
          </button>
        }
      >
        <div className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-[12px] text-dim">
          <span className="flex items-center gap-2"><i className="h-0.5 w-5 rounded bg-accent" />{t('bt.r.lineYou')}</span>
          {bench && <span className="flex items-center gap-2"><i className="h-0 w-5 border-t-[1.5px] border-dashed border-mut" />{t('bt.r.lineSpy')}</span>}
          <span className="flex items-center gap-2"><i className="h-2 w-3 rounded-sm bg-neg/30" />{t('bt.r.lineDd')}</span>
        </div>
        <EquityChart R={R} bench={bench} />
      </Card>

      <Card title={t('bt.r.monthly')}>
        <Monthly R={R} />
      </Card>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
        <Card title={t('bt.r.byExit')}>
          <Bars rows={R.byExit.map((x) => ({ label: t(`bt.exitK.${x.k}`), n: x.n, pnl: x.pnl }))} />
        </Card>
        <Card title={t('bt.r.byTicker')}>
          <Bars rows={R.byTicker.map((x) => ({ label: x.k, n: x.n, pnl: x.pnl, sub: t('bt.r.winShort', { v: pct(x.win, 0, false) }) }))} />
        </Card>
      </div>

      <Card title={t('bt.r.dist')}>
        <Histogram R={R} />
      </Card>

      <Card title={t('bt.r.trades', { n: R.trades.length })}>
        <Trades R={R} />
      </Card>

      <p className="text-[12.5px] leading-relaxed text-dim">{t('bt.r.note')}</p>
    </div>
  )
}
