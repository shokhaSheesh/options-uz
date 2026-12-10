import { clsx } from 'clsx'
import { useRef, useState, type PointerEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { InfoTip, Segmented, Select } from '../../components/controls'
import { Tag } from '../../components/ui'
import { fmtDate, getTicker } from '../../lib/market'
import { Card } from '../backtest/Results'
import { NotFound } from '../states/Pages'
import { COMPANIES, RANGES, SEGMENTS, big, change, eps, inRange, nextReport, periods, prevOf, type Mode, type Period, type Range } from './data'

type Tab = 'overview' | 'income' | 'balance' | 'cash' | 'earnings'
const TABS: Tab[] = ['overview', 'income', 'balance', 'cash', 'earnings']
const LS = 'ouz_fn_pref'
const C1 = 'var(--accent)'
const C2 = 'var(--mut)'
const C3 = 'var(--pos)'
const pct = (v: number, sign = true) => `${v > 0 && sign ? '+' : v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(1)}%`
const pp = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(1)}`
const sharesF = (v: number) => (v >= 1e9 ? `${(v / 1e9).toFixed(2)}B` : `${(v / 1e6).toFixed(0)}M`)

function loadPref(): { mode: Mode; range: Range } {
  try {
    const p = JSON.parse(localStorage.getItem(LS) ?? '{}')
    return { mode: p.mode === 'A' ? 'A' : 'Q', range: RANGES.includes(p.range) ? p.range : '3' }
  } catch {
    return { mode: 'Q', range: '3' }
  }
}

export default function Financials() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const nav = useNavigate()
  const { tk: raw } = useParams()
  const [sp, setSp] = useSearchParams()
  const tk = (raw ?? 'NVDA').toUpperCase()
  const [pref, setPref] = useState(loadPref)
  const tab: Tab = TABS.includes(sp.get('tab') as Tab) ? (sp.get('tab') as Tab) : 'overview'
  const go = (x: Tab) => setSp(x === 'overview' ? {} : { tab: x }, { replace: true })
  const upd = (p: Partial<typeof pref>) => {
    const n = { ...pref, ...p }
    setPref(n)
    localStorage.setItem(LS, JSON.stringify(n))
  }
  if (!COMPANIES.includes(tk)) return <NotFound />
  const { mode, range } = pref
  const all = periods(tk, mode)
  const P = inRange(all, mode, range)
  const name = getTicker(tk)?.name ?? tk

  return (
    <div className="wrap pb-24 pt-5 sm:pt-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2.5 text-[26px] font-semibold leading-none sm:text-[30px]">
            {t('fn.title')} <Tag pro>Pro</Tag>
          </h1>
          <p className="mt-2 max-w-[640px] text-[13.5px] text-mut">{t('fn.subtitle')}</p>
        </div>
        <span className="rounded-md border border-line px-2.5 py-1.5 text-[12px] text-dim">{t('bt.sample')}</span>
      </div>

      <section className="mt-6 grid grid-cols-2 gap-4 rounded-xl border border-line bg-surface p-4 sm:p-5 md:grid-cols-[1.3fr_1fr_1fr]">
        <div className="col-span-2 min-w-0 md:col-span-1">
          <p className="mb-1.5 text-[12px] text-dim">{t('fn.company')}</p>
          <Select
            label={t('fn.company')}
            value={tk}
            onChange={(v) => nav(`/financials/${v}${tab === 'overview' ? '' : `?tab=${tab}`}`, { replace: true })}
            options={COMPANIES.map((x) => ({ value: x, label: x, hint: getTicker(x)?.short }))}
            className="w-full"
            buttonClass="h-10 rounded-lg border-line-strong px-3 text-[14px]"
          />
        </div>
        <div className="min-w-0 max-sm:col-span-2">
          <p className="mb-1.5 text-[12px] text-dim">{t('fn.view')}</p>
          <Segmented label={t('fn.view')} value={mode} onChange={(m) => upd({ mode: m })} options={[{ value: 'Q', label: t('fn.mode.Q') }, { value: 'A', label: t('fn.mode.A') }]} />
        </div>
        <div className="min-w-0 max-sm:col-span-2">
          <p className="mb-1.5 text-[12px] text-dim">{t('fn.range')}</p>
          <Segmented label={t('fn.range')} value={range} onChange={(r) => upd({ range: r })} options={RANGES.map((r) => ({ value: r, label: t(`fn.years.${r}`) }))} />
        </div>
      </section>

      <nav aria-label={t('fn.title')} className="sticky top-12 z-20 -mx-5 mt-5 border-b border-line bg-bg/92 px-5 backdrop-blur-md md:top-14">
        <div className="flex gap-1 overflow-x-auto [scrollbar-width:none]">
          {TABS.map((x) => (
            <button key={x} type="button" onClick={() => go(x)} aria-current={tab === x ? 'page' : undefined} className={clsx('relative flex h-11 shrink-0 items-center justify-center whitespace-nowrap px-3 text-[14px] transition-colors max-sm:flex-1 max-sm:px-2 max-sm:text-[13px]', tab === x ? 'text-ink' : 'text-mut hover:text-ink')}>
              <span className="sm:hidden">{t(`fn.tabS.${x}`)}</span>
              <span className="max-sm:hidden">{t(`fn.tab.${x}`)}</span>
              {tab === x && <i className="absolute inset-x-2 -bottom-px h-0.5 rounded bg-accent" />}
            </button>
          ))}
        </div>
      </nav>

      <div className="mt-5">
        {tab === 'overview' && <Overview tk={tk} name={name} all={all} P={P} mode={mode} lang={lang} />}
        {tab === 'income' && <Income P={P} mode={mode} />}
        {tab === 'balance' && <Balance P={P} />}
        {tab === 'cash' && <CashTab P={P} />}
        {tab === 'earnings' && <Earnings tk={tk} mode={mode} range={range} />}
      </div>

      <p className="mt-6 text-[12px] text-dim">{t('fn.disc')}</p>
    </div>
  )
}

/* ── overview ── */
function Overview({ tk, name, all, P, mode, lang }: { tk: string; name: string; all: Period[]; P: Period[]; mode: Mode; lang: string }) {
  const { t } = useTranslation()
  const i = all.length - 1
  const p = all[i]
  const y = prevOf(all, i, 'yoy')
  const q = mode === 'Q' ? prevOf(all, i, 'qoq') : null
  const om = (x: Period) => x.inc.oi / x.inc.rev
  const rev = change(p.inc.rev, y?.inc.rev)
  const ni = change(p.inc.ni, y?.inc.ni)
  const segs = SEGMENTS[tk]
  const from = mode === 'Q' ? shiftMonths(p.d, -3) : shiftMonths(p.d, -12)
  const phr: string[] = []
  if (rev) phr.push(t(rev.abs >= 0 ? 'fn.s.revUp' : 'fn.s.revDown', { v: rev.pct != null ? pct(Math.abs(rev.pct), false) : big(Math.abs(rev.abs)), a: big(Math.abs(rev.abs)) }))
  if (ni) phr.push(ni.pct != null ? t(ni.abs >= 0 ? 'fn.s.niUp' : 'fn.s.niDown', { v: pct(Math.abs(ni.pct), false) }) : t(p.inc.ni >= 0 ? 'fn.s.niTurn' : 'fn.s.niLoss', { v: big(p.inc.ni) }))
  if (y) phr.push(t('fn.s.margin', { v: pct(om(p), false), d: pp(om(p) - om(y)) }))

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <section className="rounded-xl border border-line bg-surface p-4 sm:p-5">
        <p className="text-[12px] text-dim">
          {name} · {p.label} · {fmtDate(from, lang, true)} – {fmtDate(p.d, lang, true)}
        </p>
        <p className="mt-2 text-[15px] leading-relaxed">
          {y ? t(mode === 'Q' ? 'fn.s.leadQ' : 'fn.s.leadA') : ''} {phr.join(', ')}.
        </p>
        <p className="mt-2 text-[12.5px] text-mut">{t('fn.s.next', { d: fmtDate(nextReport(tk), lang, true) })}</p>
      </section>

      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line lg:grid-cols-4">
        <Tile label={t('fn.k.rev')} tip={t('fn.k.revTip')} value={big(p.inc.rev)} y={change(p.inc.rev, y?.inc.rev)} q={q ? change(p.inc.rev, q.inc.rev) : null} fmt={big} />
        <Tile label={t('fn.k.ni')} tip={t('fn.k.niTip')} value={big(p.inc.ni)} cls={p.inc.ni < 0 ? 'text-neg' : undefined} y={change(p.inc.ni, y?.inc.ni)} q={q ? change(p.inc.ni, q.inc.ni) : null} fmt={big} />
        <Tile label={t('fn.k.eps')} tip={t('fn.k.epsTip')} value={p.earn ? eps(p.earn.eps) : '—'} y={p.earn && y?.earn ? change(p.earn.eps, y.earn.eps) : null} q={p.earn && q?.earn ? change(p.earn.eps, q.earn.eps) : null} fmt={(v, s) => eps(v, s)} />
        <div className="bg-surface px-4 py-3.5">
          <dt className="flex items-center gap-1.5 text-[12px] text-dim">{t('fn.k.om')}<InfoTip text={t('fn.k.omTip')} /></dt>
          <dd className="num mt-1 text-[22px] leading-tight">{pct(om(p), false)}</dd>
          {y && <Chg v={om(p) - om(y)} text={`${pp(om(p) - om(y))} ${t('fn.pts')}`} label={t('fn.yoy')} />}
          {q && <Chg v={om(p) - om(q)} text={`${pp(om(p) - om(q))} ${t('fn.pts')}`} label={t('fn.qoq')} />}
        </div>
      </dl>

      <Card title={t('fn.c.revNi')}>
        <Bars P={P} series={[{ name: t('fn.k.rev'), color: C1, get: (x) => x.inc.rev }, { name: t('fn.k.ni'), color: C2, get: (x) => x.inc.ni }]} fmt={big} />
      </Card>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
        <Card title={<>{t('fn.k.eps')} <InfoTip text={t('fn.k.epsTip')} /></>}>
          <Bars P={P.filter((x) => x.earn)} series={[{ name: t('fn.k.eps'), color: C1, get: (x) => x.earn!.eps }]} fmt={(v) => eps(v)} h={150} />
        </Card>
        <Card title={<>{t('fn.c.fcf')} <InfoTip text={t('fn.c.fcfTip')} /></>}>
          <Bars P={P} series={[{ name: t('fn.c.fcfS'), color: C3, get: (x) => x.cash.fcf }]} fmt={big} h={150} />
        </Card>
      </div>
      {segs ? (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
          {(['product', 'region'] as const).map((k) => (
            <Card key={k} title={<>{t(`fn.c.${k}`)} <span className="font-normal text-dim">· {p.label}</span></>}>
              <ul className="grid gap-2.5">
                {segs[k].map((s) => (
                  <li key={s.name} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1">
                    <span className="truncate text-[13.5px]">{s.name}</span>
                    <span className="num text-[12.5px] text-mut">{big(p.inc.rev * s.share)} · {(s.share * 100).toFixed(1)}%</span>
                    <span className="col-span-2 h-1.5 rounded-full bg-surface-2"><i className="block h-full rounded-full bg-accent/70" style={{ width: `${s.share * 100}%` }} /></span>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      ) : (
        <p className="text-[12.5px] text-dim">{t('fn.c.noSeg')}</p>
      )}
    </div>
  )
}
function shiftMonths(d: string, n: number) {
  const dt = new Date(d + 'T00:00:00Z')
  dt.setUTCDate(1)
  dt.setUTCMonth(dt.getUTCMonth() + n + 1)
  return dt.toISOString().slice(0, 10)
}

function Chg({ v, text, label }: { v: number; text: string; label: string }) {
  return (
    <dd className="mt-0.5 flex flex-wrap items-baseline gap-x-1.5 text-[11.5px]">
      <span className={clsx('num font-medium', v > 0 ? 'text-pos' : v < 0 ? 'text-neg' : 'text-mut')}>
        {v > 0 ? '▲' : v < 0 ? '▼' : '•'} {text}
      </span>
      <span className="text-dim">{label}</span>
    </dd>
  )
}
function Tile({ label, tip, value, cls, y, q, fmt }: { label: string; tip: string; value: string; cls?: string; y: ReturnType<typeof change>; q: ReturnType<typeof change>; fmt: (v: number, sign?: boolean) => string }) {
  const { t } = useTranslation()
  const txt = (c: NonNullable<ReturnType<typeof change>>) => (c.pct != null ? pct(c.pct) : fmt(c.abs, true))
  return (
    <div className="bg-surface px-4 py-3.5">
      <dt className="flex items-center gap-1.5 text-[12px] text-dim">{label}<InfoTip text={tip} /></dt>
      <dd className={clsx('num mt-1 text-[22px] leading-tight', cls)}>{value}</dd>
      {y && <Chg v={y.abs} text={txt(y)} label={t('fn.yoy')} />}
      {q && <Chg v={q.abs} text={txt(q)} label={t('fn.qoq')} />}
    </div>
  )
}

/* ── bar chart (grouped), with a hover readout ── */
type BSeries = { name: string; color: string; get: (p: Period) => number; dot?: boolean }
function Bars({ P, series, fmt, h = 210 }: { P: Period[]; series: BSeries[]; fmt: (v: number) => string; h?: number }) {
  const [hi, setHi] = useState<number | null>(null)
  const box = useRef<SVGSVGElement>(null)
  if (!P.length) return null
  const W = 720
  const vals = P.map((p) => series.map((s) => s.get(p)))
  const flat = vals.flat()
  const top = Math.max(0, ...flat) * 1.08 || 1
  const lo = Math.min(0, ...flat) * 1.08
  const sy = (v: number) => (h * (top - v)) / (top - lo)
  const slot = W / P.length
  const bars = series.filter((s) => !s.dot)
  const bw = Math.min(26, (slot * 0.7) / Math.max(1, bars.length))
  const k = hi ?? P.length - 1
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const r = box.current!.getBoundingClientRect()
    setHi(Math.max(0, Math.min(P.length - 1, Math.floor(((e.clientX - r.left) / r.width) * P.length))))
  }
  const grid = [top / 1.08, lo < 0 ? lo / 1.08 : top / 2.16]
  const every = Math.ceil(P.length / 8)
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-[12.5px]">
        <span className="num text-dim">{P[k].label}</span>
        {series.map((s, j) => (
          <span key={s.name} className="flex items-center gap-1.5">
            <i className={clsx(s.dot ? 'h-2 w-2 rounded-full' : 'h-2.5 w-2.5 rounded-sm')} style={{ background: s.color }} />
            <span className="text-mut">{s.name}</span>
            <b className={clsx('num font-medium', vals[k][j] < 0 && 'text-neg')}>{fmt(vals[k][j])}</b>
          </span>
        ))}
      </div>
      <div className="relative">
        <svg ref={box} viewBox={`0 0 ${W} ${h}`} preserveAspectRatio="none" onPointerMove={move} onPointerLeave={() => setHi(null)} className="block w-full touch-pan-y" style={{ height: h }} role="img" aria-label={series.map((s) => s.name).join(', ')}>
          {grid.map((v, i) => (
            <line key={i} x1="0" x2={W} y1={sy(v)} y2={sy(v)} stroke="var(--line)" vectorEffect="non-scaling-stroke" />
          ))}
          <line x1="0" x2={W} y1={sy(0)} y2={sy(0)} stroke="var(--line-strong)" vectorEffect="non-scaling-stroke" />
          {hi != null && <rect x={hi * slot} width={slot} y="0" height={h} fill="var(--ink)" fillOpacity=".04" />}
          {P.map((_, i) =>
            bars.map((s, j) => {
              const v = vals[i][series.indexOf(s)]
              const x = i * slot + slot / 2 - (bars.length * bw) / 2 + j * bw
              return <rect key={`${i}-${j}`} x={x + 1} width={bw - 2} y={Math.min(sy(v), sy(0))} height={Math.max(1, Math.abs(sy(v) - sy(0)))} rx="2" fill={v < 0 ? 'var(--neg)' : s.color} fillOpacity={s.color === C2 ? 0.55 : 0.85} />
            }),
          )}
        </svg>
        {/* dots are drawn in HTML so they stay round */}
        {series.filter((s) => s.dot).map((s) =>
          P.map((p, i) => (
            <i key={s.name + i} className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface" style={{ left: `${((i + 0.5) / P.length) * 100}%`, top: sy(s.get(p)), background: s.color }} />
          )),
        )}
        {grid.map((v, i) => (
          <span key={i} className="num pointer-events-none absolute left-0 -translate-y-full rounded bg-surface/80 px-0.5 pb-0.5 text-[10.5px] text-dim" style={{ top: sy(v) }}>
            {fmt(v)}
          </span>
        ))}
      </div>
      <div className="mt-1.5 flex text-[10.5px] text-dim">
        {P.map((p, i) => (
          <span key={p.d} className="num flex-1 truncate text-center">{i % every === (P.length - 1) % every ? p.label.replace('FY', '').replace(' ', ' ') : ''}</span>
        ))}
      </div>
    </div>
  )
}

/* ── statement table: newest first, sticky first column ── */
type Row = { k: string; get: (p: Period) => number | null; kind?: 'money' | 'pct' | 'eps' | 'shares'; strong?: boolean; tip?: boolean }
function Table({ P, rows, ns }: { P: Period[]; rows: Row[]; ns: string }) {
  const { t, i18n } = useTranslation()
  const cols = [...P].reverse()
  const f = (v: number | null, kind: Row['kind']) => (v == null ? '—' : kind === 'pct' ? pct(v, false) : kind === 'eps' ? eps(v) : kind === 'shares' ? sharesF(v) : big(v))
  return (
    <div className="-mx-4 overflow-x-auto sm:-mx-5">
      <table className="w-full min-w-max border-separate border-spacing-0 text-[13px]">
        <thead>
          <tr>
            <th className="sticky left-0 z-10 bg-surface px-4 pb-2 text-left text-[12px] font-normal text-dim sm:px-5">{t('fn.metric')}</th>
            {cols.map((p) => (
              <th key={p.d} className="px-3 pb-2 text-right font-normal">
                <span className="block text-[12.5px] font-medium">{p.label}</span>
                <span className="num block text-[11px] text-dim">{fmtDate(p.d, i18n.language, true)}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.k} className="group">
              <th className={clsx('sticky left-0 z-10 border-t border-line bg-surface px-4 py-2 text-left font-normal group-hover:bg-surface-2 sm:px-5', r.strong ? 'text-ink' : 'text-mut')}>
                <span className="flex items-center gap-1.5 whitespace-nowrap">
                  {t(`${ns}.${r.k}`)}
                  {r.tip && <InfoTip text={t(`${ns}.${r.k}Tip`)} align="left" />}
                </span>
              </th>
              {cols.map((p) => {
                const v = r.get(p)
                return (
                  <td key={p.d} className={clsx('num whitespace-nowrap border-t border-line px-3 py-2 text-right group-hover:bg-surface-2', r.strong && 'font-medium', v != null && v < 0 && 'text-neg')}>
                    {f(v, r.kind)}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Income({ P, mode }: { P: Period[]; mode: Mode }) {
  const { t } = useTranslation()
  const rows: Row[] = [
    { k: 'rev', get: (p) => p.inc.rev, strong: true },
    { k: 'cogs', get: (p) => p.inc.cogs, tip: true },
    { k: 'gp', get: (p) => p.inc.gp, strong: true },
    { k: 'gm', get: (p) => p.inc.gp / p.inc.rev, kind: 'pct' },
    { k: 'rd', get: (p) => p.inc.rd || null },
    { k: 'sga', get: (p) => p.inc.sga, tip: true },
    { k: 'oi', get: (p) => p.inc.oi, strong: true, tip: true },
    { k: 'om', get: (p) => p.inc.oi / p.inc.rev, kind: 'pct' },
    { k: 'ebitda', get: (p) => p.inc.ebitda, tip: true },
    { k: 'int', get: (p) => p.inc.intexp },
    { k: 'ibt', get: (p) => p.inc.ibt },
    { k: 'tax', get: (p) => p.inc.tax },
    { k: 'ni', get: (p) => p.inc.ni, strong: true },
    { k: 'nm', get: (p) => p.inc.ni / p.inc.rev, kind: 'pct' },
    { k: 'eps', get: (p) => p.earn?.eps ?? null, kind: 'eps', tip: true },
    { k: 'epsG', get: (p) => p.earn?.epsGaap ?? null, kind: 'eps', tip: true },
  ]
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <Card title={t('fn.c.inc')}>
        <Bars P={P} series={[{ name: t('fn.r.rev'), color: C1, get: (x) => x.inc.rev }, { name: t('fn.r.gp'), color: C2, get: (x) => x.inc.gp }, { name: t('fn.r.oi'), color: C3, get: (x) => x.inc.oi }]} fmt={big} />
      </Card>
      <Card title={t(mode === 'Q' ? 'fn.c.tableQ' : 'fn.c.tableA')}>
        <Table P={P} rows={rows} ns="fn.r" />
      </Card>
    </div>
  )
}
function Balance({ P }: { P: Period[] }) {
  const { t } = useTranslation()
  const last = P[P.length - 1].bal
  const rows: Row[] = [
    { k: 'cash', get: (p) => p.bal.cash },
    { k: 'sti', get: (p) => p.bal.sti },
    { k: 'recv', get: (p) => p.bal.recv, tip: true },
    { k: 'inv', get: (p) => p.bal.inv },
    { k: 'tca', get: (p) => p.bal.tca, tip: true },
    { k: 'ta', get: (p) => p.bal.ta, strong: true },
    { k: 'tcl', get: (p) => p.bal.tcl, tip: true },
    { k: 'tl', get: (p) => p.bal.tl, strong: true },
    { k: 'eq', get: (p) => p.bal.eq, strong: true, tip: true },
    { k: 'debt', get: (p) => p.bal.debt },
    { k: 'ltd', get: (p) => p.bal.ltd },
    { k: 'shares', get: (p) => p.bal.shares, kind: 'shares' },
  ]
  const netCash = last.cash + last.sti - last.debt
  const cr = last.tca / last.tcl
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line">
        <div className="bg-surface px-4 py-3.5">
          <p className="flex items-center gap-1.5 text-[12px] text-dim">{t(netCash >= 0 ? 'fn.b.netCash' : 'fn.b.netDebt')}<InfoTip text={t('fn.b.netTip')} /></p>
          <p className={clsx('num mt-1 text-[22px]', netCash < 0 && 'text-neg')}>{big(Math.abs(netCash))}</p>
        </div>
        <div className="bg-surface px-4 py-3.5">
          <p className="flex items-center gap-1.5 text-[12px] text-dim">{t('fn.b.cr')}<InfoTip text={t('fn.b.crTip')} /></p>
          <p className={clsx('num mt-1 text-[22px]', cr < 1 && 'text-neg')}>{cr.toFixed(2)}</p>
        </div>
      </div>
      <Card title={t('fn.c.bal')}>
        <Bars P={P} series={[{ name: t('fn.r.ta'), color: C1, get: (x) => x.bal.ta }, { name: t('fn.r.tl'), color: C2, get: (x) => x.bal.tl }]} fmt={big} />
      </Card>
      <Card title={t('fn.c.balT')}>
        <Table P={P} rows={rows} ns="fn.r" />
      </Card>
    </div>
  )
}
function CashTab({ P }: { P: Period[] }) {
  const { t } = useTranslation()
  const rows: Row[] = [
    { k: 'ocf', get: (p) => p.cash.ocf, strong: true, tip: true },
    { k: 'capex', get: (p) => p.cash.capex, tip: true },
    { k: 'fcf', get: (p) => p.cash.fcf, strong: true, tip: true },
    { k: 'icf', get: (p) => p.cash.icf },
    { k: 'fincf', get: (p) => p.cash.fincf },
    { k: 'div', get: (p) => (p.cash.div ? p.cash.div : null) },
    { k: 'buy', get: (p) => (p.cash.buyback ? p.cash.buyback : null), tip: true },
    { k: 'sbc', get: (p) => p.cash.sbc, tip: true },
  ]
  const ttm = P.slice(-4)
  const back = -ttm.reduce((s, p) => s + p.cash.div + p.cash.buyback, 0)
  const fcf = ttm.reduce((s, p) => s + p.cash.fcf, 0)
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <Card title={t('fn.c.cash')}>
        <Bars P={P} series={[{ name: t('fn.r.ocf'), color: C1, get: (x) => x.cash.ocf }, { name: t('fn.r.fcf'), color: C3, get: (x) => x.cash.fcf }]} fmt={big} />
        {back > 0 && fcf > 0 && <p className="mt-3 text-[13px] text-mut">{t('fn.c.returned', { v: big(back), p: Math.round((back / fcf) * 100) })}</p>}
      </Card>
      <Card title={t('fn.c.cashT')}>
        <Table P={P} rows={rows} ns="fn.r" />
      </Card>
    </div>
  )
}

function Earnings({ tk, mode, range }: { tk: string; mode: Mode; range: Range }) {
  const { t, i18n } = useTranslation()
  // estimates exist for quarters only, so this tab always shows quarters
  const P = inRange(periods(tk, 'Q'), 'Q', range).filter((p) => p.earn)
  const beats = P.filter((p) => p.earn!.sur > 0).length
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <section className="rounded-xl border border-line bg-surface p-4 sm:p-5">
        <p className="text-[15px]">{t('fn.e.beat', { n: beats, of: P.length })}</p>
        <p className="mt-1 text-[12.5px] text-mut">{t('fn.e.beatSub')}</p>
      </section>
      <Card title={t('fn.e.chart')}>
        <Bars P={P} series={[{ name: t('fn.e.rep'), color: C1, get: (x) => x.earn!.eps }, { name: t('fn.e.est'), color: 'var(--ink)', get: (x) => x.earn!.est, dot: true }]} fmt={(v) => eps(v)} />
      </Card>
      <Card title={t('fn.e.table')}>
        <div className="-mx-4 overflow-x-auto sm:-mx-5">
          <table className="w-full min-w-[520px] text-[13px]">
            <thead>
              <tr className="text-[12px] text-dim">
                {['q', 'date', 'rep', 'est', 'sur'].map((c, i) => (
                  <th key={c} className={clsx('px-3 pb-2 font-normal first:pl-4 last:pr-4 sm:first:pl-5 sm:last:pr-5', i < 2 ? 'text-left' : 'text-right')}>{t(`fn.e.col.${c}`)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...P].reverse().map((p) => {
                const e = p.earn!
                return (
                  <tr key={p.d} className="border-t border-line">
                    <td className="py-2 pl-4 pr-3 font-medium sm:pl-5">{p.label}</td>
                    <td className="num px-3 py-2 text-mut">{fmtDate(e.rdate, i18n.language, true)}</td>
                    <td className="num px-3 py-2 text-right">{eps(e.eps)}</td>
                    <td className="num px-3 py-2 text-right text-mut">{eps(e.est)}</td>
                    <td className={clsx('num py-2 pl-3 pr-4 text-right sm:pr-5', e.sur >= 0 ? 'text-pos' : 'text-neg')}>
                      {eps(e.sur, true)} <span className="text-[11.5px]">({pct(e.surPct)})</span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {mode === 'A' && <p className="mt-3 text-[12px] text-dim">{t('fn.e.qOnly')}</p>}
      </Card>
    </div>
  )
}

