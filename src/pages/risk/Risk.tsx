import { clsx } from 'clsx'
import { useMemo, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Calculator } from 'lucide-react'
import { InfoTip, Segmented, Select } from '../../components/controls'
import { btn } from '../../components/ui'
import { EXPIRIES, fmtDate, getTicker } from '../../lib/market'
import { blank, encodeState, newId } from '../calculator/model'
import { Card, pct } from '../backtest/Results'
import { NotFound } from '../states/Pages'
import * as D from './data'

const ACC = 'var(--accent)'
const MUT = 'var(--mut)'
const p1 = (v: number) => pct(v, 1)
const pAbs = (v: number) => pct(Math.abs(v), 1, false)
const x2 = (v: number) => v.toFixed(2)

function useDur() {
  const { t } = useTranslation()
  return (a: string, b: string) => {
    const n = D.diffDays(a, b)
    return n > 75 ? t('rk.mo', { n: Math.round(n / 30.4) }) : t('rk.days', { n })
  }
}

export default function Risk() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const nav = useNavigate()
  const { tk: raw } = useParams()
  const tk = (raw ?? 'NVDA').toUpperCase()
  const ok = D.STOCKS.includes(tk)
  const [bench0, setBench] = useState<D.Bench>('SPY')
  const [per, setPer] = useState<D.Period>('1Y')
  const bench: D.Bench = tk === bench0 ? (bench0 === 'SPY' ? 'QQQ' : 'SPY') : bench0
  const d = useMemo(() => (ok ? D.riskData(tk, bench) : null), [ok, tk, bench])
  const dur = useDur()
  if (!d) return <NotFound />

  const bName = t(`rk.bench.${bench}`)
  const s = d.periods[per]
  const n = D.PERIODS[per]
  const dates = d.dates.slice(-n - 1)
  const a = d.a.slice(-n - 1)
  const b = d.b.slice(-n - 1)
  const worst = D.worstFall(dates, a)
  // the level is always measured against the S&P 500, whichever fund is picked for comparison
  const lvl = D.levelOf(s.vol / D.riskData('QQQ', 'SPY').periods[per].volB)

  return (
    <div className="wrap pb-24 pt-5 sm:pt-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-semibold leading-none sm:text-[30px]">{t('rk.title')}</h1>
          <p className="mt-2 max-w-[640px] text-[13.5px] text-mut">{t('rk.subtitle')}</p>
        </div>
        <span className="rounded-md border border-line px-2.5 py-1.5 text-[12px] text-dim">{t('bt.sample')}</span>
      </div>

      {/* what to look at */}
      <section className="mt-6 grid grid-cols-2 gap-4 rounded-xl border border-line bg-surface p-4 sm:p-5 md:grid-cols-[1.2fr_1fr_1fr]">
        <Field label={t('rk.stock')} className="col-span-2 md:col-span-1">
          <Select
            label={t('rk.stock')}
            value={tk}
            onChange={(v) => nav(`/risk/${v}`, { replace: true })}
            options={D.STOCKS.map((x) => ({ value: x, label: x, hint: getTicker(x)?.short }))}
            className="w-full"
            buttonClass="h-10 rounded-lg border-line-strong px-3 text-[14px]"
          />
        </Field>
        <Field label={t('rk.vs')} tip={t('rk.vsTip')} className="max-sm:col-span-2">
          <Segmented label={t('rk.vs')} value={bench} onChange={setBench} options={D.BENCHES.filter((x) => x !== tk).map((x) => ({ value: x, label: t(`rk.bench.${x}`) }))} />
        </Field>
        <Field label={t('rk.period')} className="max-sm:col-span-2">
          <Segmented label={t('rk.period')} value={per} onChange={setPer} options={D.PERIOD_KEYS.map((k) => ({ value: k, label: t(`rk.per.${k}`) }))} />
        </Field>
      </section>

      {/* in short */}
      <section className="mt-4 grid gap-5 rounded-xl border border-line bg-surface p-4 sm:p-5 md:grid-cols-[260px_1fr]">
        <div>
          <p className="text-[12px] text-dim">{t('rk.lvlTitle', { tk })}</p>
          <p className={clsx('mt-1 text-[24px] font-semibold leading-tight', lvl === 'low' ? 'text-pos' : lvl === 'vhigh' ? 'text-neg' : '')}>{t(`rk.lvl.${lvl}`)}</p>
          <div className="mt-3 grid grid-cols-4 gap-1" aria-hidden>
            {D.LEVELS.map((x, i) => (
              <i key={x} className={clsx('h-1.5 rounded-full', i <= D.LEVELS.indexOf(lvl) ? (lvl === 'low' ? 'bg-pos' : lvl === 'vhigh' ? 'bg-neg' : 'bg-accent') : 'bg-surface-2')} />
            ))}
          </div>
          <p className="mt-2 text-[12.5px] text-mut">{t(`rk.lvlD.${lvl}`)}</p>
        </div>
        <ul className="grid gap-2.5 text-[14px] leading-relaxed md:border-l md:border-line md:pl-5">
          <Bullet>{t(s.beta < 0.8 ? 'rk.s.betaLow' : 'rk.s.beta', { b: bName, tk, v: s.beta.toFixed(1) })}</Bullet>
          <Bullet>{t('rk.s.vol', { v: Math.round(s.vol * 100), vb: Math.round(s.volB * 100), b: bName })}</Bullet>
          <Bullet>
            {worst.back
              ? t('rk.s.ddBack', { v: p1(worst.depth), dur: dur(worst.peak, worst.back) })
              : t('rk.s.ddOpen', { v: p1(worst.depth), d: fmtDate(worst.peak, lang, true) })}
          </Bullet>
          <Bullet>
            {d.earnings ? t('rk.s.earn', { v: pAbs(d.earnings.avg), d: fmtDate(d.earnings.next.date, lang, true) }) : t('rk.s.fund')}
          </Bullet>
        </ul>
      </section>

      {/* four numbers */}
      <dl className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line lg:grid-cols-4">
        <Tile label={t('rk.t.beta')} tip={t('rk.t.betaTip', { b: bName })} value={`${x2(s.beta)}×`} sub={t('rk.t.betaSub', { b: bName })} />
        <Tile label={t('rk.t.vol')} tip={t('rk.t.volTip')} value={`±${Math.round(s.vol * 100)}%`} sub={`${bName}: ±${Math.round(s.volB * 100)}%`} />
        <Tile label={t('rk.t.sharpe')} tip={t('rk.t.sharpeTip', { r: (D.RF * 100).toFixed(1) })} value={x2(s.sharpe)} cls={s.sharpe < 0 ? 'text-neg' : undefined} sub={`${bName}: ${x2(s.sharpeB)}`} />
        <Tile label={t('rk.t.dd')} tip={t('rk.t.ddTip')} value={p1(s.maxDD)} cls="text-neg" sub={`${bName}: ${p1(s.maxDDB)}`} />
      </dl>

      {/* growth + rolling beta */}
      <Card className="mt-4" title={<>{t('rk.c.growth')} <span className="font-normal text-dim">· {t(`rk.per.${per}`)}</span></>}>
        <LineChart
          dates={dates}
          series={[
            { name: tk, color: ACC, vals: a.map((v) => v / a[0] - 1) },
            { name: bName, color: MUT, vals: b.map((v) => v / b[0] - 1), dash: true },
          ]}
          fmt={p1}
          label={t('rk.c.growth')}
        />
        <div className="mt-6 border-t border-line pt-4">
          <h4 className="flex items-center gap-1.5 text-[13px] font-medium">
            {t('rk.c.rb')} <InfoTip text={t('rk.c.rbTip', { b: bName })} />
          </h4>
          <LineChart dates={dates} series={[{ name: t('rk.t.beta'), color: ACC, vals: d.rollBeta.slice(-n - 1) }]} fmt={x2} base={1} zero={false} h={110} label={t('rk.c.rb')} />
        </div>
      </Card>

      <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
        <Card title={<>{t('rk.c.scatter')} <span className="font-normal text-dim">· {t('rk.per.1Y')}</span></>}>
          <Scatter d={d} bName={bName} />
        </Card>
        <Card title={<>{t('rk.c.hist')} <span className="font-normal text-dim">· {t('rk.per.1Y')}</span></>}>
          <Histogram h={d.hist} />
        </Card>
      </div>

      {/* falls */}
      <Card className="mt-4" title={<>{t('rk.c.dd')} <span className="font-normal text-dim">· {t(`rk.per.${per}`)}</span></>}>
        <LineChart
          dates={dates}
          series={[
            { name: tk, color: 'var(--neg)', vals: D.ddSeries(a), fill: true },
            { name: bName, color: MUT, vals: D.ddSeries(b), dash: true },
          ]}
          fmt={p1}
          label={t('rk.c.dd')}
        />
      </Card>

      <Episodes d={d} bName={bName} />
      <Earnings d={d} />
      <Options d={d} />

      <p className="mt-6 text-[12px] text-dim">{t('rk.disc')}</p>
    </div>
  )
}

function Field({ label, tip, children, className }: { label: string; tip?: string; children: ReactNode; className?: string }) {
  return (
    <div className={clsx('min-w-0', className)}>
      <div className="mb-1.5 flex items-center gap-1.5 text-[12px] text-dim">
        {label}
        {tip && <InfoTip text={tip} />}
      </div>
      {children}
    </div>
  )
}
const Bullet = ({ children }: { children: ReactNode }) => (
  <li className="flex gap-2.5">
    <i className="mt-[9px] h-1.5 w-1.5 flex-none rounded-full bg-accent" />
    <span>{children}</span>
  </li>
)
function Tile({ label, tip, value, cls, sub }: { label: string; tip: string; value: string; cls?: string; sub: string }) {
  return (
    <div className="bg-surface px-4 py-3.5">
      <dt className="flex items-center gap-1.5 text-[12px] text-dim">
        {label}
        <InfoTip text={tip} />
      </dt>
      <dd className={clsx('num mt-1 text-[22px] leading-tight', cls)}>{value}</dd>
      <dd className="mt-0.5 text-[11.5px] text-dim">{sub}</dd>
    </div>
  )
}

/* ── line chart with a hover readout ── */
type Series = { name: string; color: string; vals: (number | null)[]; dash?: boolean; fill?: boolean }
function LineChart({ dates, series, fmt, h = 200, zero = true, base, label }: { dates: string[]; series: Series[]; fmt: (v: number) => string; h?: number; zero?: boolean; base?: number; label: string }) {
  const { i18n } = useTranslation()
  const [hi, setHi] = useState<number | null>(null)
  const box = useRef<SVGSVGElement>(null)
  const W = 720
  const n = dates.length
  const all = series.flatMap((s) => s.vals.filter((v): v is number => v != null))
  const extra = zero ? [0] : base != null ? [base] : []
  let lo = Math.min(...all, ...extra)
  let top = Math.max(...all, ...extra)
  const pad = (top - lo) * 0.08 || 0.01
  lo -= pad
  top += pad
  const sx = (i: number) => (i / Math.max(1, n - 1)) * W
  const sy = (v: number) => (h * (top - v)) / (top - lo)
  const step = Math.max(1, Math.floor(n / 400))
  const path = (vals: (number | null)[]) => {
    let s = ''
    let pen = false
    for (let i = 0; i < n; i++) {
      if (i % step && i !== n - 1) continue
      const v = vals[i]
      if (v == null) {
        pen = false
        continue
      }
      s += `${pen ? 'L' : 'M'}${sx(i).toFixed(1)} ${sy(v).toFixed(1)}`
      pen = true
    }
    return s
  }
  const ref = zero ? 0 : base
  const grid = [top - pad, (top + lo) / 2, lo + pad]
  const k = hi ?? n - 1
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const r = box.current!.getBoundingClientRect()
    setHi(Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left) / r.width) * (n - 1)))))
  }
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-[12.5px]">
        <span className="num text-dim">{fmtDate(dates[k], i18n.language, true)}</span>
        {series.map((s) => (
          <span key={s.name} className="flex items-center gap-1.5">
            <i className="h-0.5 w-3 rounded" style={{ background: s.color }} />
            <span className="text-mut">{s.name}</span>
            <b className="num font-medium">{s.vals[k] != null ? fmt(s.vals[k]!) : '—'}</b>
          </span>
        ))}
      </div>
      <div className="relative">
        <svg ref={box} viewBox={`0 0 ${W} ${h}`} preserveAspectRatio="none" onPointerMove={move} onPointerLeave={() => setHi(null)} className="block w-full touch-pan-y" style={{ height: h }} role="img" aria-label={label}>
          {grid.map((v, i) => (
            <line key={i} x1="0" x2={W} y1={sy(v)} y2={sy(v)} stroke="var(--line)" vectorEffect="non-scaling-stroke" />
          ))}
          {ref != null && <line x1="0" x2={W} y1={sy(ref)} y2={sy(ref)} stroke="var(--line-strong)" strokeDasharray="3 4" vectorEffect="non-scaling-stroke" />}
          {series.map((s) =>
            s.fill ? <path key={s.name + 'f'} d={`${path(s.vals)}L${W} ${sy(0)}L0 ${sy(0)}Z`} fill={s.color} fillOpacity=".12" /> : null,
          )}
          {series.map((s) => (
            <path key={s.name} d={path(s.vals)} fill="none" stroke={s.color} strokeWidth={s.dash ? 1.25 : 1.75} strokeDasharray={s.dash ? '4 3' : undefined} vectorEffect="non-scaling-stroke" />
          ))}
          {hi != null && <line x1={sx(k)} x2={sx(k)} y1="0" y2={h} stroke="var(--ink)" strokeOpacity=".3" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />}
        </svg>
        {grid.map((v, i) => (
          <span key={i} className="num pointer-events-none absolute right-0 -translate-y-full pb-0.5 text-[10.5px] text-dim" style={{ top: sy(v) }}>
            {fmt(v)}
          </span>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] text-dim">
        <span className="num">{fmtDate(dates[0], i18n.language, true)}</span>
        <span className="num">{fmtDate(dates[n - 1], i18n.language, true)}</span>
      </div>
    </div>
  )
}

/* ── each day: stock vs market ── */
function Scatter({ d, bName }: { d: D.RiskData; bName: string }) {
  const { t, i18n } = useTranslation()
  const [hi, setHi] = useState<number | null>(null)
  const box = useRef<SVGSVGElement>(null)
  const { x, y, dates } = d.scatter
  const W = 400
  const H = 280
  // each axis gets its own scale, so a calm market and a jumpy stock both fill the box
  const lx = Math.max(...x.map(Math.abs)) * 1.08
  const ly = Math.max(...y.map(Math.abs)) * 1.08
  const sx = (v: number) => ((v + lx) / (2 * lx)) * W
  const sy = (v: number) => ((ly - v) / (2 * ly)) * H
  const bt = d.periods['1Y'].beta
  const mx = x.reduce((s, v) => s + v, 0) / x.length
  const my = y.reduce((s, v) => s + v, 0) / y.length
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const r = box.current!.getBoundingClientRect()
    const px = ((e.clientX - r.left) / r.width) * W
    const py = ((e.clientY - r.top) / r.height) * H
    let best = 0
    let bd = Infinity
    x.forEach((v, i) => {
      const dd = (sx(v) - px) ** 2 + (sy(y[i]) - py) ** 2
      if (dd < bd) (bd = dd), (best = i)
    })
    setHi(bd < 400 ? best : null)
  }
  return (
    <div>
      <div className="mb-2 h-[18px] text-[12.5px]">
        {hi != null ? (
          <span className="flex flex-wrap gap-x-3">
            <span className="num text-dim">{fmtDate(dates[hi], i18n.language, true)}</span>
            <span className="text-mut">{bName} <b className="num font-medium text-ink">{pct(x[hi], 1)}</b></span>
            <span className="text-mut">{d.tk} <b className="num font-medium text-ink">{pct(y[hi], 1)}</b></span>
          </span>
        ) : (
          <span className="text-dim">{t('rk.c.scatterHint')}</span>
        )}
      </div>
      <div className="relative">
        <svg ref={box} viewBox={`0 0 ${W} ${H}`} onPointerMove={move} onPointerLeave={() => setHi(null)} className="block h-auto w-full touch-pan-y" role="img" aria-label={t('rk.c.scatter')}>
          <line x1={sx(0)} x2={sx(0)} y1="0" y2={H} stroke="var(--line-strong)" />
          <line x1="0" x2={W} y1={sy(0)} y2={sy(0)} stroke="var(--line-strong)" />
          {x.map((v, i) => (
            <circle key={i} cx={sx(v)} cy={sy(y[i])} r={hi === i ? 4.5 : 2.4} fill={ACC} fillOpacity={hi === i ? 1 : 0.4} />
          ))}
          <line x1={sx(-lx)} y1={sy(my + bt * (-lx - mx))} x2={sx(lx)} y2={sy(my + bt * (lx - mx))} stroke="var(--ink)" strokeOpacity=".55" strokeWidth="1.25" strokeDasharray="5 4" />
        </svg>
        <span className="pointer-events-none absolute left-1 top-0 text-[11px] text-dim">↑ {d.tk}</span>
        <span className="pointer-events-none absolute bottom-0 right-1 text-[11px] text-dim">{bName} →</span>
      </div>
      <p className="mt-3 text-[12.5px] text-mut">{t('rk.c.scatterNote', { n: x.length, b: bName, tk: d.tk, v: bt.toFixed(1) })}</p>
    </div>
  )
}

/* ── how big daily moves are ── */
function Histogram({ h }: { h: D.Hist1 }) {
  const { t } = useTranslation()
  const [hi, setHi] = useState<number | null>(null)
  const box = useRef<SVGSVGElement>(null)
  const W = 400
  const H = 170
  const nb = h.counts.length
  const mx = Math.max(...h.counts, ...h.normal)
  const bw = W / nb
  const sy = (v: number) => H - (v / mx) * (H - 4)
  const curve = h.normal.map((v, i) => `${i ? 'L' : 'M'}${(i * bw + bw / 2).toFixed(1)} ${sy(v).toFixed(1)}`).join('')
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const r = box.current!.getBoundingClientRect()
    setHi(Math.max(0, Math.min(nb - 1, Math.floor(((e.clientX - r.left) / r.width) * nb))))
  }
  const lo = (i: number) => h.lo + i * h.w
  return (
    <div>
      <div className="mb-2 h-[18px] text-[12.5px]">
        {hi != null ? (
          <span className="flex flex-wrap gap-x-3">
            <span className="num text-dim">{pct(lo(hi), 1)} … {pct(lo(hi + 1), 1)}</span>
            <span className="text-mut">{t('rk.c.histDays')} <b className="num font-medium text-ink">{h.counts[hi]}</b></span>
            <span className="text-mut">{t('rk.c.histModelS')} <b className="num font-medium text-ink">{h.normal[hi].toFixed(1)}</b></span>
          </span>
        ) : (
          <span className="flex flex-wrap gap-x-4 text-dim">
            <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-neg/60" /><i className="-ml-1 h-2.5 w-2.5 rounded-sm bg-pos/60" />{t('rk.c.histReal')}</span>
            <span className="flex items-center gap-1.5"><i className="h-0 w-3 border-t border-dashed border-mut" />{t('rk.c.histModel')}</span>
          </span>
        )}
      </div>
      <svg ref={box} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" onPointerMove={move} onPointerLeave={() => setHi(null)} className="block h-[170px] w-full touch-pan-y" role="img" aria-label={t('rk.c.hist')}>
        {h.counts.map((c, i) => (
          <rect key={i} x={i * bw + 0.6} width={Math.max(1, bw - 1.2)} y={sy(c)} height={H - sy(c)} rx="1" fill={lo(i) + h.w / 2 < 0 ? 'var(--neg)' : 'var(--pos)'} fillOpacity={hi === i ? 0.85 : 0.5} />
        ))}
        <path d={curve} fill="none" stroke="var(--mut)" strokeWidth="1.5" strokeDasharray="4 3" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="mt-1.5 flex justify-between text-[11px] text-dim">
        <span className="num">{pct(h.lo, 0)}</span>
        <span className="num">0%</span>
        <span className="num">{pct(-h.lo, 0)}</span>
      </div>
      <p className="mt-3 text-[12.5px] text-mut">
        {t('rk.c.histNote', { w: pct(h.worst, 1), b: pct(h.best, 1), s: pct(h.sd, 1, false) })}{' '}
        {t('rk.c.tail', { r: h.tailReal, e: h.tailModel < 1 ? '<1' : Math.round(h.tailModel) })}
      </p>
    </div>
  )
}

/* ── big falls and recovery ── */
function Episodes({ d, bName }: { d: D.RiskData; bName: string }) {
  const { t, i18n } = useTranslation()
  const dur = useDur()
  const [who, setWho] = useState<'tk' | 'bench'>('tk')
  const list = [...d.episodes[who]].sort((x, y) => x.depth - y.depth).slice(0, 8).sort((x, y) => x.start.localeCompare(y.start))
  const t0 = Date.parse(d.cover.from)
  const t1 = Date.parse(d.cover.to)
  const X = (s: string) => ((Date.parse(s) - t0) / (t1 - t0)) * 100
  return (
    <Card
      className="mt-4"
      title={<>{t('rk.c.eps')} <span className="font-normal text-dim">· {t('rk.c.epsSub')}</span></>}
      aside={<Segmented label={t('rk.c.eps')} value={who} onChange={setWho} options={[{ value: 'tk', label: d.tk }, { value: 'bench', label: bName }]} />}
    >
      {!list.length ? (
        <p className="py-6 text-center text-[13.5px] text-mut">{t('rk.c.epsNone')}</p>
      ) : (
        <ul className="grid gap-3">
          {list.map((e) => (
            <li key={e.start} className="grid grid-cols-[72px_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5 sm:grid-cols-[80px_minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,auto)] lg:grid-cols-[80px_200px_minmax(0,1fr)_240px]">
              <b className="num text-[15px] font-medium text-neg">{p1(e.depth)}</b>
              <span className="text-[12.5px] text-mut">
                {fmtDate(e.start, i18n.language, true)} → {e.end ? fmtDate(e.end, i18n.language, true) : <span className="text-neg">{t('rk.c.notBack')}</span>}
              </span>
              <span className="relative col-span-2 h-2 rounded-full bg-surface-2 sm:col-span-1" aria-hidden>
                <i className={clsx('absolute inset-y-0 rounded-full', e.end ? 'bg-accent/70' : 'bg-neg/70')} style={{ left: `${X(e.start)}%`, width: `${Math.max(0.8, X(e.end ?? d.cover.to) - X(e.start))}%` }} />
              </span>
              <span className="col-span-2 text-[12.5px] text-dim sm:col-span-1 sm:text-right">
                {t('rk.c.bottom', { dur: dur(e.start, e.trough) })}
                {e.end && <> · {t('rk.c.back', { dur: dur(e.start, e.end) })}</>}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 text-[12px] text-dim">{t('rk.c.epsNote', { from: fmtDate(d.cover.from, i18n.language, true) })}</p>
    </Card>
  )
}

/* ── report days ── */
function Earnings({ d }: { d: D.RiskData }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const e = d.earnings
  return (
    <Card className="mt-4" title={<>{t('rk.c.earn')} <span className="font-normal text-dim">· {t('rk.c.earnSub')}</span></>} aside={e && <span className="text-[12.5px] text-mut">{t('rk.c.avg')} <b className="num font-medium text-ink">±{pAbs(e.avg)}</b></span>}>
      {!e ? (
        <p className="py-6 text-center text-[13.5px] text-mut">{t('rk.c.funds', { tk: d.tk })}</p>
      ) : (
        <>
          <div className="grid gap-1.5">
            {e.moves.map((m) => {
              const w = Math.min(100, (Math.abs(m.move) / Math.max(...e.moves.map((x) => Math.abs(x.move)))) * 100)
              return (
                <div key={m.date} className="grid grid-cols-[minmax(0,1fr)_64px] items-center gap-3 rounded-lg px-1 py-1.5 sm:grid-cols-[120px_120px_minmax(0,1fr)_72px]">
                  <span className="text-[13.5px]">
                    {fmtDate(m.date, lang, true)}
                    <span className="ml-2 text-[12px] text-dim sm:hidden">{t(`rk.when.${m.when}`)}</span>
                  </span>
                  <span className="text-[12.5px] text-dim max-sm:hidden">{t(`rk.when.${m.when}`)}</span>
                  <span className="relative h-2 max-sm:col-span-2 max-sm:row-start-2" aria-hidden>
                    <i className="absolute inset-y-0 left-1/2 w-px bg-line-strong" />
                    <i className={clsx('absolute inset-y-0 rounded-full', m.move >= 0 ? 'left-1/2 bg-pos/60' : 'right-1/2 bg-neg/60')} style={{ width: `${w / 2}%` }} />
                  </span>
                  <b className={clsx('num text-right text-[14px] font-medium max-sm:row-start-1 max-sm:col-start-2', m.move >= 0 ? 'text-pos' : 'text-neg')}>{p1(m.move)}</b>
                </div>
              )
            })}
          </div>
          <p className="mt-4 text-[12px] text-dim">{t('rk.c.earnNote')}</p>
        </>
      )}
    </Card>
  )
}

/* ── what options expect ── */
function Options({ d }: { d: D.RiskData }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const next = d.earnings?.next ?? null
  const [exp, setExp] = useState(() => D.pickExp(next))
  const [tkSeen, setTkSeen] = useState(d.tk)
  if (tkSeen !== d.tk) {
    setTkSeen(d.tk)
    setExp(D.pickExp(next))
  }
  const e = EXPIRIES.find((x) => x.date === exp) ?? EXPIRIES[1]
  const st = D.straddle(d.tk, e.dte)
  const cov = next ? D.covers(e.date, next) : null
  const moves = d.earnings?.moves ?? []
  const lim = Math.max(0.02, st?.pct ?? 0, ...moves.map((m) => Math.abs(m.move))) * 1.2
  const X = (v: number) => ((v + lim) / (2 * lim)) * 100
  const link = st
    ? `/calculator#s=${encodeState({ ...blank(), tk: d.tk, legs: [{ id: newId(), side: 1, type: 'C', K: st.K, qty: 1, exp: e.date }, { id: newId(), side: 1, type: 'P', K: st.K, qty: 1, exp: e.date }] })}`
    : null
  return (
    <Card
      className="mt-4"
      title={t('rk.c.opt')}
      aside={
        <Select
          label={t('rk.c.exp')}
          value={exp}
          onChange={setExp}
          options={EXPIRIES.slice(0, 12).map((x) => ({ value: x.date, label: fmtDate(x.date, lang, true), hint: next && D.covers(x.date, next) && !D.covers(EXPIRIES[Math.max(0, EXPIRIES.indexOf(x) - 1)].date, next) ? t('rk.c.inc') : undefined }))}
          menuWidth={220}
        />
      }
    >
      {st && (
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <p className="flex items-center gap-1.5 text-[12px] text-dim">{t('rk.c.em', { d: fmtDate(e.date, lang) })}<InfoTip text={t('rk.c.emTip')} /></p>
            <p className="num mt-1 text-[22px] leading-tight">±${st.prem.toFixed(2)} <span className="text-[15px] text-mut">±{pAbs(st.pct)}</span></p>
            <p className="mt-0.5 text-[12px] text-dim">{t('rk.c.emSub', { k: st.K, c: st.call.mid.toFixed(2), p: st.put.mid.toFixed(2) })}</p>
          </div>
          <div>
            <p className="text-[12px] text-dim">{t('rk.c.next')}</p>
            <p className="mt-1 text-[16px]">{next ? `${fmtDate(next.date, lang, true)} · ${t(`rk.when.${next.when}`)}` : t('rk.c.noNext')}</p>
            {cov != null && <p className={clsx('mt-0.5 text-[12px]', cov ? 'text-pos' : 'text-mut')}>{t(cov ? 'rk.c.covers' : 'rk.c.before')}</p>}
          </div>
          <div>
            <p className="text-[12px] text-dim">{t('rk.c.spot')}</p>
            <p className="num mt-1 text-[16px]">${st.spot.toFixed(2)}</p>
            <p className="num mt-0.5 text-[12px] text-dim">${(st.spot - st.prem).toFixed(2)} … ${(st.spot + st.prem).toFixed(2)}</p>
          </div>
        </div>
      )}

      {st && (
        <div className="mt-6">
          <div className="relative h-14" role="img" aria-label={t('rk.c.scale')}>
            <div className="absolute inset-x-0 top-7 h-px bg-line-strong" />
            <div className="absolute top-3 h-8 rounded-md border border-accent/40 bg-accent/10" style={{ left: `${X(-st.pct)}%`, width: `${X(st.pct) - X(-st.pct)}%` }} />
            <div className="absolute top-2 h-10 w-px bg-ink/40" style={{ left: '50%' }} />
            {moves.map((m) => (
              <i key={m.date} title={`${fmtDate(m.date, lang, true)}: ${p1(m.move)}`} className={clsx('absolute top-[22px] h-3 w-3 -translate-x-1/2 rounded-full border-2 border-surface', m.move >= 0 ? 'bg-pos' : 'bg-neg')} style={{ left: `${X(m.move)}%` }} />
            ))}
          </div>
          <div className="mt-1 flex justify-between text-[11px] text-dim">
            <span className="num">{pct(-lim, 0)}</span>
            <span className="num">0%</span>
            <span className="num">{pct(lim, 0)}</span>
          </div>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-mut">
            <span className="flex items-center gap-1.5"><i className="h-2.5 w-4 rounded-sm border border-accent/40 bg-accent/10" />{t('rk.c.band')}</span>
            {moves.length > 0 && <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-pos" /><i className="-ml-1 h-2.5 w-2.5 rounded-full bg-neg" />{t('rk.c.past')}</span>}
          </div>
          {moves.length > 0 && (
            <p className="mt-3 text-[13px] text-mut">
              {t('rk.c.inside', { n: moves.filter((m) => Math.abs(m.move) <= st.pct).length, of: moves.length })}
            </p>
          )}
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <p className="max-w-[560px] text-[12px] text-dim">{t('rk.c.emNote')}</p>
        {link && (
          <Link to={link} className={btn('secondary', 'sm')}>
            <Calculator size={14} strokeWidth={1.75} /> {t('rk.c.calc')}
          </Link>
        )}
      </div>
    </Card>
  )
}
