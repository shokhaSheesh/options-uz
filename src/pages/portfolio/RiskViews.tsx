import { clsx } from 'clsx'
import { useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronDown, ShieldCheck } from 'lucide-react'
import { InfoTip, Segmented, Slider } from '../../components/controls'
import { fmtDate } from '../../lib/market'
import { Card, signed, tone, usd } from '../demo/bits'
import { MOVES, PRESETS, hedge, hedgeCurve, level, risk, stress, stressCurve, type Hedge, type Scenario, type Summary } from './core'

type Go = (x: 'positions', pid?: string) => void
const LEVEL_CLS = { low: 'text-pos', medium: 'text-accent-text', high: 'text-neg', veryHigh: 'text-neg' }

/* ── risk ── */
export function RiskView({ s, go }: { s: Summary; go: Go }) {
  const { t } = useTranslation()
  const rk = useMemo(() => risk(s), [s])
  const lv = level(rk.score)
  const up1 = useMemo(() => stress(s, { mkt: 0.01 }).pnl, [s])
  const dn1 = useMemo(() => stress(s, { mkt: -0.01 }).pnl, [s])
  const top = rk.items[0]
  if (!s.vals.length) return <p className="rounded-xl border border-dashed border-line-strong px-5 py-12 text-center text-[14.5px] text-mut">{t('pf.p.empty')}</p>
  return (
    <div className="grid gap-5">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[360px_minmax(0,1fr)]">
        <Card className="p-5">
          <p className="flex items-center gap-1.5 text-[13px] text-mut">{t('pf.r.score')}<InfoTip text={t('pf.r.scoreTip')} align="left" /></p>
          <div className="mt-2 flex items-baseline gap-3">
            <span className="num text-[44px] leading-none">{rk.score}</span>
            <span className="text-[13px] text-dim">/ 100</span>
            <span className={clsx('text-[16px] font-medium', LEVEL_CLS[lv])}>{t(`pf.r.level.${lv}`)}</span>
          </div>
          <div className="relative mt-4 h-2 rounded-full bg-[linear-gradient(90deg,var(--pos),var(--accent)_50%,var(--neg))] opacity-80">
            <i className="absolute -top-1 h-4 w-1 -translate-x-1/2 rounded bg-ink" style={{ left: `${rk.score}%` }} />
          </div>
          {top && top.score != null && top.score > 0 && <p className="mt-4 text-[14px] leading-snug">{t('pf.r.biggest', { what: t(`pf.r.f.${top.id}.name`) })}</p>}
        </Card>
        <Card className="min-w-0">
          <h3 className="flex items-center gap-1.5 border-b border-line px-4 py-3.5 text-[15px] font-medium sm:px-5">{t('pf.r.reacts')}<InfoTip text={t('pf.r.reactsTip')} align="left" /></h3>
          <dl className="grid grid-cols-2 md:grid-cols-4 [&>div]:border-line max-md:[&>div:nth-child(2n)]:border-l max-md:[&>div:nth-child(n+3)]:border-t md:[&>div:nth-child(n+2)]:border-l">
            <Reaction label={t('pf.r.up1')} v={up1} />
            <Reaction label={t('pf.r.dn1')} v={dn1} />
            <Reaction label={t('pf.r.day')} v={s.greeks.theta} />
            <Reaction label={t('pf.r.iv1')} v={s.greeks.vega} />
          </dl>
          <p className="border-t border-line px-4 py-3 text-[13px] text-mut sm:px-5">
            {t(s.greeks.spyShares >= 0 ? 'pf.r.likeUp' : 'pf.r.likeDown', { n: Math.abs(s.greeks.spyShares).toFixed(0), v: usd(Math.abs(s.greeks.bwd), 0) })}
          </p>
        </Card>
      </div>

      <Card>
        <h3 className="border-b border-line px-4 py-3.5 text-[15px] font-medium sm:px-5">{t('pf.r.factors')}</h3>
        <ul>{rk.items.map((it) => <Factor key={it.id} it={it} s={s} go={go} />)}</ul>
      </Card>

      <Stress s={s} />
    </div>
  )
}
function Reaction({ label, v }: { label: string; v: number }) {
  return (
    <div className="px-4 py-3.5 sm:px-5">
      <dt className="text-[12px] leading-snug text-dim">{label}</dt>
      <dd className={clsx('num mt-1 text-[17px]', tone(v))}>{signed(v, 0)}</dd>
    </div>
  )
}
function Factor({ it, s, go }: { it: ReturnType<typeof risk>['items'][number]; s: Summary; go: Go }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const sc = it.score ?? 0
  const lv = level(sc)
  const p: Record<string, string | number> = { ...it.p }
  if (typeof p.v === 'number') p.v = usd(Math.abs(p.v), 0)
  if (typeof p.s === 'string') p.s = t(`pf.sector.${p.s}`)
  const reason = it.id === 'theta' ? t(`pf.r.f.theta.${it.p.sign}`, p) : t(`pf.r.f.${it.id}.why`, p)
  return (
    <li className="border-b border-line last:border-b-0">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="grid w-full grid-cols-[minmax(0,1fr)_auto_16px] items-center gap-x-4 px-4 py-3 text-left hover:bg-surface-2/50 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,2fr)_auto_16px] sm:px-5">
        <span className="text-[14px]">{t(`pf.r.f.${it.id}.name`)}</span>
        <span className="col-span-3 row-start-2 mt-0.5 text-[12.5px] leading-snug text-mut sm:col-span-1 sm:row-start-auto sm:mt-0">{reason}</span>
        <span className="flex items-center gap-2">
          <span className="hidden h-1.5 w-20 overflow-hidden rounded-full bg-surface-2 sm:block"><i className={clsx('block h-full rounded-full', sc < 25 ? 'bg-pos' : sc < 50 ? 'bg-accent' : 'bg-neg')} style={{ width: `${Math.max(3, sc)}%` }} /></span>
          <span className={clsx('num w-8 text-right text-[13px]', LEVEL_CLS[lv])}>{sc}</span>
        </span>
        <ChevronDown size={15} className={clsx('text-dim transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="fade-in grid gap-3 bg-surface-2/40 px-4 py-3.5 text-[13px] sm:px-5">
          {it.impact != null && <p>{t('pf.r.impact')} <span className={clsx('num', tone(it.impact))}>{signed(it.impact, 0)}</span></p>}
          <div>
            <p className="text-dim">{t('pf.r.fix')}</p>
            <ul className="mt-1 grid gap-1">
              {(t(`pf.r.f.${it.id}.fix`, { returnObjects: true }) as string[]).map((f, i) => <li key={i} className="flex gap-2"><span className="text-accent-text">→</span>{f}</li>)}
            </ul>
          </div>
          {it.ids.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {it.ids.map((id) => {
                const v = s.vals.find((x) => x.p.id === id)
                return v ? <button key={id} type="button" onClick={() => go('positions', id)} className="h-7 rounded-md border border-line-strong bg-surface px-2.5 text-[12px] hover:border-mut">{v.tk} · {t(`demo.names.${v.strategy}`)}</button> : null
              })}
            </div>
          )}
        </div>
      )}
    </li>
  )
}

/* ── stress test ── */
function Stress({ s }: { s: Summary }) {
  const { t } = useTranslation()
  const [preset, setPreset] = useState<string>('c20')
  const [sc, setSc] = useState<Scenario>(PRESETS.find((p) => p.id === 'c20')!.sc)
  const res = useMemo(() => stress(s, sc), [s, sc])
  const curve = useMemo(() => stressCurve(s, { mkt: 0, ivPts: sc.ivPts, days: sc.days }), [s, sc.ivPts, sc.days])
  const set = (p: Partial<Scenario>) => (setPreset(''), setSc((x) => ({ ...x, ...p })))
  return (
    <Card className="min-w-0">
      <div className="border-b border-line px-4 py-3.5 sm:px-5">
        <h3 className="text-[15px] font-medium">{t('pf.s.title')}</h3>
        <p className="mt-0.5 text-[13px] text-mut">{t('pf.s.lead')}</p>
      </div>
      <div className="-mx-0 flex gap-1.5 overflow-x-auto px-4 py-3 sm:px-5">
        {PRESETS.map((p) => (
          <button key={p.id} type="button" onClick={() => (setPreset(p.id), setSc(p.sc))} className={clsx('h-8 shrink-0 whitespace-nowrap rounded-md border px-3 text-[12.5px] transition-colors', preset === p.id ? 'border-accent bg-accent-soft text-ink' : 'border-line text-mut hover:border-line-strong hover:text-ink')}>
            {t(`pf.s.p.${p.id}`)}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 px-4 pb-4 sm:px-5 lg:grid-cols-[300px_minmax(0,1fr)]">
        <div className="grid content-start gap-4">
          <Knob label={t('pf.s.mkt')} value={`${sc.mkt > 0 ? '+' : ''}${Math.round(sc.mkt * 100)}%`}>
            <Slider label={t('pf.s.mkt')} min={-40} max={30} center={0} value={sc.mkt * 100} onChange={(v) => set({ mkt: Math.round(v) / 100 })} />
          </Knob>
          <Knob label={t('pf.s.iv')} value={`${(sc.ivPts ?? 0) > 0 ? '+' : ''}${Math.round(sc.ivPts ?? 0)}`}>
            <Slider label={t('pf.s.iv')} min={-20} max={30} center={0} value={sc.ivPts ?? 0} onChange={(v) => set({ ivPts: Math.round(v) })} />
          </Knob>
          <Knob label={t('pf.s.days')} value={t('pf.j.days', { n: sc.days ?? 0 })}>
            <Slider label={t('pf.s.days')} min={0} max={60} value={sc.days ?? 0} onChange={(v) => set({ days: Math.round(v) })} />
          </Knob>
          <div className="rounded-lg border border-line bg-surface-2/40 p-3.5">
            <p className="text-[12.5px] text-mut">{t('pf.s.result')}</p>
            <p className={clsx('num mt-1 text-[24px] leading-none', tone(res.pnl))}>{signed(res.pnl, 0)}</p>
            <p className="mt-1.5 text-[12.5px] text-mut">{t('pf.s.newValue', { v: usd(res.equity, 0), p: `${res.pct >= 0 ? '+' : '−'}${Math.abs(res.pct * 100).toFixed(1)}%` })}</p>
          </div>
        </div>
        <div className="min-w-0">
          <MoveChart series={[{ pts: curve, cls: 'var(--accent)' }]} mark={sc.mkt} />
          <h4 className="mt-4 text-[13px] text-dim">{t('pf.s.most')}</h4>
          <ul className="mt-1.5 grid gap-1">
            {res.rows.slice(0, 5).map((r) => (
              <li key={r.id} className="flex items-baseline justify-between gap-3 text-[13px]">
                <span className="truncate"><span className="font-medium">{r.tk}</span> {t(`demo.names.${r.strategy}`)} <span className="num text-dim">({r.move >= 0 ? '+' : ''}{(r.move * 100).toFixed(0)}%)</span></span>
                <span className={clsx('num', tone(r.pnl))}>{signed(r.pnl, 0)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[11.5px] text-dim">{t('pf.s.note')}</p>
        </div>
      </div>
    </Card>
  )
}
function Knob({ label, value, children }: { label: string; value: string; children: ReactNode }) {
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between text-[13px]"><span className="text-mut">{label}</span><span className="num">{value}</span></div>
      {children}
    </div>
  )
}

/** P&L against a market move, −30% … +20% */
function MoveChart({ series, mark }: { series: { pts: { m: number; pnl: number }[]; cls: string; dash?: boolean }[]; mark?: number }) {
  const W = 640
  const H = 210
  const all = series.flatMap((x) => x.pts.map((p) => p.pnl))
  const hi = Math.max(1, ...all) * 1.1
  const lo = Math.min(-1, ...all) * 1.1
  const m0 = MOVES[0]
  const m1 = MOVES[MOVES.length - 1]
  const sx = (m: number) => 44 + ((W - 54) * (m - m0)) / (m1 - m0)
  const sy = (v: number) => 10 + ((H - 34) * (hi - v)) / (hi - lo)
  const short = (v: number) => (Math.abs(v) >= 1000 ? `${(v / 1000).toFixed(Math.abs(v) >= 10000 ? 0 : 1)}k` : v.toFixed(0))
  const ticks = [hi * 0.8, 0, lo * 0.8]
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-hidden>
      {ticks.map((v) => (
        <g key={v}>
          <line x1="44" x2={W - 10} y1={sy(v)} y2={sy(v)} stroke={v === 0 ? 'var(--line-strong)' : 'var(--line)'} />
          <text x="38" y={sy(v) + 3.5} textAnchor="end" fontSize="10.5" fontFamily="var(--font-mono)" fill="var(--dim)">{v > 0 ? '+' : ''}{short(v)}</text>
        </g>
      ))}
      {MOVES.filter((_, i) => i % 2 === 0).map((m) => (
        <text key={m} x={sx(m)} y={H - 8} textAnchor="middle" fontSize="10.5" fontFamily="var(--font-mono)" fill="var(--dim)">{m > 0 ? '+' : ''}{Math.round(m * 100)}%</text>
      ))}
      {mark != null && mark >= m0 && mark <= m1 && <line x1={sx(mark)} x2={sx(mark)} y1="8" y2={H - 24} stroke="var(--mut)" strokeDasharray="2 3" />}
      {series.map((x, i) => (
        <path key={i} d={x.pts.map((p, j) => `${j ? 'L' : 'M'}${sx(p.m).toFixed(1)} ${sy(p.pnl).toFixed(1)}`).join('')} fill="none" stroke={x.cls} strokeWidth="2.25" strokeDasharray={x.dash ? '5 4' : undefined} strokeLinejoin="round" />
      ))}
    </svg>
  )
}

/* ── protect: index hedge finder ── */
export function Protect({ s }: { s: Summary }) {
  const { t, i18n } = useTranslation()
  const [drop, setDrop] = useState('0.2')
  const [cover, setCover] = useState('0.5')
  const [days, setDays] = useState('30')
  const h = useMemo(() => hedge(s, +drop, +cover, +days), [s, drop, cover, days])
  const [pick, setPick] = useState<Hedge['kind'] | null>(null)
  const cur = h.list.find((x) => x.kind === pick) ?? h.list[0]
  const before = useMemo(() => stressCurve(s, { mkt: 0, ivPts: 10, days: +days }), [s, days])
  const after = useMemo(() => (cur ? before.map((p, i) => ({ m: p.m, pnl: p.pnl + hedgeCurve(cur, h.S, +days)[i].pnl })) : null), [before, cur, h.S, days])
  if (!s.vals.length) return <p className="rounded-xl border border-dashed border-line-strong px-5 py-12 text-center text-[14.5px] text-mut">{t('pf.p.empty')}</p>
  return (
    <div className="grid gap-5">
      <Card className="p-4 sm:p-5">
        <h3 className="text-[15px] font-medium">{t('pf.h.title')}</h3>
        <p className="mt-0.5 max-w-[680px] text-[13px] text-mut">{t('pf.h.lead')}</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <Field label={t('pf.h.drop')}><Segmented label={t('pf.h.drop')} value={drop} onChange={setDrop} options={['0.1', '0.15', '0.2', '0.3'].map((v) => ({ value: v, label: `−${Math.round(+v * 100)}%` }))} /></Field>
          <Field label={t('pf.h.cover')}><Segmented label={t('pf.h.cover')} value={cover} onChange={setCover} options={['0.25', '0.5', '0.75', '1'].map((v) => ({ value: v, label: `${Math.round(+v * 100)}%` }))} /></Field>
          <Field label={t('pf.h.for')}><Segmented label={t('pf.h.for')} value={days} onChange={setDays} options={[{ value: '14', label: t('pf.h.w2') }, { value: '30', label: t('pf.h.m1') }, { value: '60', label: t('pf.h.m2') }]} /></Field>
        </div>
        <p className="mt-4 rounded-lg bg-surface-2/60 px-3.5 py-3 text-[14px] leading-snug">
          {h.base < 0 ? t('pf.h.summary', { d: Math.round(+drop * 100), n: days, loss: usd(-h.base, 0), c: Math.round(+cover * 100), need: usd(h.need, 0) }) : t('pf.h.noNeed', { d: Math.round(+drop * 100) })}
        </p>
      </Card>

      {h.base < 0 && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="grid content-start gap-2.5">
            {h.list.map((x) => {
              const on = cur === x
              return (
                <button key={x.kind} type="button" onClick={() => setPick(x.kind)} aria-pressed={on} className={clsx('rounded-xl border p-4 text-left transition-colors', on ? 'border-accent bg-accent-soft/50' : 'border-line bg-surface hover:border-line-strong')}>
                  <span className="flex items-start justify-between gap-3">
                    <span>
                      <span className="block text-[15px] font-medium">{t(`pf.h.kind.${x.kind}`)}</span>
                      <span className="block text-[12.5px] text-mut">{t(`pf.h.kindSub.${x.kind}`)}</span>
                    </span>
                    {x.meets && <span className="flex shrink-0 items-center gap-1 text-[12px] text-pos"><ShieldCheck size={14} />{t('pf.h.meets')}</span>}
                  </span>
                  <span className="mt-2.5 grid gap-0.5 text-[13px]">
                    {x.legs.map((l, i) => (
                      <span key={i}>
                        <span className={l.side > 0 ? 'text-pos' : 'text-neg'}>{l.side > 0 ? t('calc.buy') : t('calc.sell')}</span> <span className="num">{x.n}</span> SPY {l.type === 'C' ? 'call' : 'put'} <span className="num">{l.K}</span> <span className="text-dim">· {fmtDate(x.exp, i18n.language)}</span>
                      </span>
                    ))}
                  </span>
                  <span className="mt-3 grid grid-cols-3 gap-2 text-[12px]">
                    <span><span className="block text-dim">{t('pf.h.cost')}</span><span className="num text-[14px]">{x.cost >= 0 ? usd(x.cost, 0) : `${usd(-x.cost, 0)} ${t('pf.p.cr')}`}</span></span>
                    <span><span className="block text-dim">{t('pf.h.prot')}</span><span className="num text-[14px] text-pos">{usd(x.protection, 0)}</span></span>
                    <span><span className="block text-dim">{t('pf.h.left')}</span><span className={clsx('num text-[14px]', tone(x.remaining))}>{signed(x.remaining, 0)}</span></span>
                  </span>
                  {x.kind === 'collar' && <span className="mt-2 block text-[12px] text-accent-text">{t('pf.h.collarNote', { k: x.legs[1].K })}</span>}
                </button>
              )
            })}
          </div>
          {cur && after && (
            <Card className="min-w-0 p-4 sm:p-5">
              <h4 className="text-[14.5px] font-medium">{t('pf.h.chart')}</h4>
              <p className="mt-0.5 text-[12.5px] text-mut">{t('pf.h.chartLead', { n: days })}</p>
              <div className="mt-3"><MoveChart series={[{ pts: before, cls: 'var(--mut)', dash: true }, { pts: after, cls: 'var(--accent)' }]} mark={-+drop} /></div>
              <div className="mt-2 flex flex-wrap gap-4 text-[12px] text-mut">
                <span className="flex items-center gap-1.5"><i className="h-0 w-4 border-t-2 border-dashed border-mut" />{t('pf.h.without')}</span>
                <span className="flex items-center gap-1.5"><i className="h-0.5 w-4 bg-accent" />{t('pf.h.with')}</span>
              </div>
              <p className="mt-3 text-[11.5px] text-dim">{t('pf.h.note')}</p>
            </Card>
          )}
        </div>
      )}
    </div>
  )
}
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <span className="text-[12.5px] text-mut">{label}</span>
      <div className="overflow-x-auto">{children}</div>
    </div>
  )
}
