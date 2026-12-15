import CalcModes from '../../components/CalcModes'
import { clsx } from 'clsx'
import { useMemo, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Plus, X } from 'lucide-react'
import { btn } from '../../components/ui'
import { InfoTip, Segmented, Select, Stepper } from '../../components/controls'
import DatePicker, { fmtDay } from '../../components/DatePicker'
import { TICKERS, strikeStep } from '../../lib/market'
import { Card, money, pct, tone } from '../backtest/Results'
import { FIRST, PRESETS, TODAY_STR, addDays, expiryOf, newLeg, presetLegs, simulate, tradingDay, type Fills, type HLeg, type HType, type Preset, type Result } from './hist'

const DTES = [7, 14, 21, 30, 45, 60, 90, 120]
const STOCKS = TICKERS.filter((t) => t.tk !== 'SPX').map((t) => t.tk)
const usd2 = (v: number) => `$${Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

function initial(sp: URLSearchParams) {
  const tk = STOCKS.includes(sp.get('tk') ?? '') ? sp.get('tk')! : 'AAPL'
  const p = (PRESETS as readonly string[]).includes(sp.get('preset') ?? '') ? (sp.get('preset') as Preset) : 'bcs'
  const qOpen = sp.get('open')
  const open = tradingDay(tk, qOpen && qOpen >= FIRST && qOpen < TODAY_STR ? qOpen : addDays(TODAY_STR, -75))
  const dte = DTES.includes(+(sp.get('dte') ?? '')) ? +sp.get('dte')! : 30
  const legs = presetLegs(p, tk, open, dte)
  const qClose = sp.get('close')
  const close = qClose && qClose > open && qClose <= TODAY_STR ? qClose : minDate(expiryOf(open, dte), TODAY_STR)
  return { tk, p: p as Preset | null, open, close, legs, dte }
}
const minDate = (a: string, b: string) => (a < b ? a : b)

export default function Historical() {
  const { t, i18n } = useTranslation()
  const [sp] = useSearchParams()
  const init = useMemo(() => initial(sp), []) // eslint-disable-line react-hooks/exhaustive-deps
  const [tk, setTk] = useState(init.tk)
  const [preset, setPreset] = useState<Preset | null>(init.p)
  const [open, setOpen] = useState(init.open)
  const [close, setClose] = useState(init.close)
  const [legs, setLegs] = useState<HLeg[]>(init.legs)
  const [dte, setDte] = useState(init.dte)
  const [fills, setFills] = useState<Fills>('mid')
  const [mult, setMult] = useState(1)
  const lang = i18n.language

  const firstExp = useMemo(() => {
    const e = legs.filter((l) => l.type !== 'S').map((l) => expiryOf(open, l.dte)).sort()
    return e[0] ?? addDays(open, 30)
  }, [legs, open])

  // keep the closing date sensible when the opening date or the trade changes
  const reset = (nt: string, no: string, np: Preset | null, nl?: HLeg[], nd = dte) => {
    const o = tradingDay(nt, no)
    const l = nl ?? (np ? presetLegs(np, nt, o, nd) : legs)
    setTk(nt)
    setOpen(o)
    setPreset(np)
    setLegs(l)
    const e = l.filter((x) => x.type !== 'S').map((x) => expiryOf(o, x.dte)).sort()[0] ?? addDays(o, 30)
    setClose(minDate(e, TODAY_STR))
  }

  const R = useMemo(() => (legs.length ? simulate(tk, legs, open, close, fills, mult) : null), [tk, legs, open, close, fills, mult])
  const upd = (id: string, p: Partial<HLeg>) => {
    setPreset(null)
    setLegs((ls) => ls.map((l) => (l.id === id ? { ...l, ...p } : l)))
  }
  const quick: { k: string; d: string }[] = [
    { k: 'exp', d: minDate(firstExp, TODAY_STR) },
    { k: 'w1', d: minDate(addDays(open, 7), TODAY_STR) },
    { k: 'w2', d: minDate(addDays(open, 14), TODAY_STR) },
    { k: 'today', d: TODAY_STR },
  ]

  return (
    <div className="wrap pb-24 pt-5">
      <CalcModes className="mb-5" />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-semibold leading-none sm:text-[30px]">{t('hc.title')}</h1>
          <p className="mt-2 max-w-[620px] text-[13.5px] text-mut">{t('hc.subtitle')}</p>
        </div>
        <span className="rounded-md border border-line px-2.5 py-1.5 text-[12px] text-dim">{t('bt.sample')}</span>
      </div>

      {/* when */}
      <section className="mt-6 grid grid-cols-2 gap-4 rounded-xl border border-line bg-surface p-4 sm:p-5 lg:grid-cols-[1fr_1fr_1.4fr_auto]">
        <Field label={t('hc.stock')}>
          <Select label={t('hc.stock')} value={tk} onChange={(v) => reset(v, open, preset)} options={STOCKS.map((x) => ({ value: x, label: x }))} className="w-full" buttonClass="h-10 rounded-lg border-line-strong px-3 text-[14px]" />
        </Field>
        <Field label={t('hc.opened')}>
          <DatePicker label={t('hc.opened')} value={open} min={FIRST} max={addDays(TODAY_STR, -3)} onChange={(d) => reset(tk, d, preset)} />
        </Field>
        <Field label={t('hc.closed')} className="col-span-2 lg:col-span-1">
          <DatePicker label={t('hc.closed')} value={close} min={addDays(open, 1)} max={TODAY_STR} onChange={setClose} />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {quick.map((q) => (
              <button key={q.k} type="button" onClick={() => setClose(q.d)} className={clsx('rounded-full border px-2.5 py-1 text-[12px] transition-colors', close === q.d ? 'border-accent text-ink' : 'border-line text-mut hover:border-line-strong hover:text-ink')}>
                {t(`hc.q.${q.k}`)}
              </button>
            ))}
          </div>
        </Field>
        <Field label={t('hc.prices')} tip={t('hc.pricesTip')} className="col-span-2 lg:col-span-1">
          <Segmented label={t('hc.prices')} value={fills} onChange={setFills} options={[{ value: 'mid', label: t('hc.mid') }, { value: 'fill', label: t('hc.fill') }]} />
        </Field>
      </section>

      {/* what */}
      <section className="mt-4 rounded-xl border border-line bg-surface p-4 sm:p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[15px] font-medium">{t('hc.trade')}</h2>
          {R && <span className="text-[12.5px] text-dim">{t('hc.spotThen', { tk, v: usd2(R.S0), d: fmtDay(R.open, lang) })}</span>}
        </div>
        <div className="-mx-4 mt-3 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:-mx-5 sm:px-5">
          {PRESETS.map((p) => (
            <button key={p} type="button" onClick={() => reset(tk, open, p)} aria-pressed={preset === p} className={clsx('shrink-0 whitespace-nowrap rounded-lg border px-3 py-1.5 text-[13px] transition-colors', preset === p ? 'border-accent bg-accent/[0.06] text-ink' : 'border-line text-mut hover:border-line-strong hover:text-ink')}>
              {t(`hc.p.${p}`)}
            </button>
          ))}
        </div>

        <div className="mt-4 grid gap-2">
          {legs.map((l) => (
            <LegRow key={l.id} l={l} open={open} lang={lang} spot={R?.S0 ?? 100} onChange={(p) => upd(l.id, p)} onRemove={() => (setPreset(null), setLegs((ls) => ls.filter((x) => x.id !== l.id)))} />
          ))}
          {!legs.length && <p className="rounded-lg border border-dashed border-line-strong px-4 py-6 text-center text-[14px] text-mut">{t('hc.noLegs')}</p>}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {(['C', 'P', 'S'] as HType[]).map((ty) => (
            <button key={ty} type="button" onClick={() => (setPreset(null), setLegs((ls) => [...ls, newLeg(tk, open, ty, 1, dte)]))} className={btn('secondary', 'sm')}>
              <Plus size={13} strokeWidth={2} /> {t(`hc.add.${ty}`)}
            </button>
          ))}
          <span className="ml-auto flex items-center gap-2 text-[13px] text-mut">
            {t('hc.mult')}
            <Stepper label={t('hc.mult')} value={mult} min={1} max={50} onChange={setMult} />
          </span>
        </div>
        {preset && (
          <div className="mt-3 flex items-center gap-2 text-[13px] text-mut">
            {t('hc.dte')}
            <Select label={t('hc.dte')} value={dte} onChange={(v) => (setDte(v), reset(tk, open, preset, undefined, v))} options={DTES.map((d) => ({ value: d, label: t('bt.b.days', { n: d }) }))} />
          </div>
        )}
      </section>

      {R && <Results R={R} tk={tk} />}
    </div>
  )
}

function Field({ label, tip, className, children }: { label: string; tip?: string; className?: string; children: ReactNode }) {
  return (
    <div className={clsx('min-w-0', className)}>
      <p className="mb-2 flex items-center gap-1.5 text-[12.5px] text-mut">{label}{tip && <InfoTip text={tip} />}</p>
      {children}
    </div>
  )
}

function LegRow({ l, open, lang, spot, onChange, onRemove }: { l: HLeg; open: string; lang: string; spot: number; onChange: (p: Partial<HLeg>) => void; onRemove: () => void }) {
  const { t } = useTranslation()
  const stock = l.type === 'S'
  const step = strikeStep(spot)
  const fld = 'grid gap-1 text-[12px] text-dim sm:flex sm:items-center sm:gap-1.5 sm:text-[12.5px]'
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-2.5 rounded-lg border border-line px-3 py-2.5 sm:flex sm:flex-wrap sm:items-center sm:gap-y-2">
      <div className="col-span-2 flex items-center gap-3 sm:contents">
        <Segmented label={t('hc.side')} value={String(l.side) as '1' | '-1'} onChange={(v) => onChange({ side: +v as 1 | -1 })} options={[{ value: '1', label: t('hc.buy') }, { value: '-1', label: t('hc.sell') }]} />
        <span className={clsx('text-[13.5px] font-medium sm:w-14', l.type === 'C' ? 'text-pos' : l.type === 'P' ? 'text-neg' : 'text-ink')}>{t(`hc.type.${l.type}`)}</span>
        <button type="button" onClick={onRemove} aria-label={t('hc.remove')} title={t('hc.remove')} className="-mr-1 ml-auto grid h-8 w-8 place-items-center rounded-md text-dim hover:text-neg sm:order-last sm:mr-0">
          <X size={15} strokeWidth={1.75} />
        </button>
      </div>
      {!stock && (
        <>
          <span className={fld}>
            {t('hc.strike')}
            <Stepper label={t('hc.strike')} value={l.K} step={step} min={step} onChange={(v) => onChange({ K: +v.toFixed(2) })} format={(v) => `$${v % 1 ? v.toFixed(1) : v}`} className="max-sm:h-10" />
          </span>
          <span className={clsx(fld, 'max-sm:order-1 max-sm:col-span-2')}>
            {t('hc.expires')}
            <Select label={t('hc.expires')} value={l.dte} onChange={(v) => onChange({ dte: v })} options={DTES.map((d) => ({ value: d, label: fmtDay(expiryOf(open, d), lang) }))} buttonClass="max-sm:h-10" />
          </span>
        </>
      )}
      <span className={fld}>
        {stock ? t('hc.shares') : t('hc.qty')}
        <Stepper label={t('hc.qty')} value={l.qty} step={stock ? 100 : 1} min={stock ? 100 : 1} max={stock ? 1000 : 50} onChange={(v) => onChange({ qty: v })} className="max-sm:h-10" />
      </span>
    </div>
  )
}

/* ── chart: the trade vs the same money in shares, with a hover readout ── */
function Chart({ R }: { R: Result }) {
  const { t, i18n } = useTranslation()
  const W = 760
  const H = 260
  const box = useRef<SVGSVGElement>(null)
  const [hi, setHi] = useState<number | null>(null)
  const n = R.dates.length
  const vals = [...R.pl, ...R.stock, 0]
  const lo = Math.min(...vals)
  const top = Math.max(...vals)
  const pad = (top - lo) * 0.1 || 1
  const y0 = lo - pad
  const y1 = top + pad
  const sx = (i: number) => (n > 1 ? (i / (n - 1)) * W : W / 2)
  const sy = (v: number) => 8 + ((H - 16) * (y1 - v)) / (y1 - y0)
  const path = (xs: number[]) => xs.map((v, i) => `${i ? 'L' : 'M'}${sx(i).toFixed(1)} ${sy(v).toFixed(1)}`).join('')
  const move = (e: PointerEvent) => {
    const r = box.current!.getBoundingClientRect()
    setHi(Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left) / r.width) * (n - 1)))))
  }
  const k = hi ?? n - 1
  const lang = i18n.language
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-baseline gap-x-5 gap-y-1 text-[12.5px]">
        <span className="num text-dim max-sm:w-full">{fmtDay(R.dates[k], lang)} · ${R.close[k].toFixed(2)}</span>
        <span className="flex items-center gap-2"><i className="h-0.5 w-4 rounded bg-accent" />{t('hc.lineTrade')} <b className={clsx('num font-medium', tone(R.pl[k]))}>{money(R.pl[k])}</b></span>
        <span className="flex items-center gap-2"><i className="h-0 w-4 border-t-[1.5px] border-dashed border-mut" />{t('hc.lineStock')} <b className={clsx('num font-medium', tone(R.stock[k]))}>{money(R.stock[k])}</b></span>
      </div>
      <svg ref={box} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" onPointerMove={move} onPointerLeave={() => setHi(null)} className="block h-[220px] w-full touch-pan-y sm:h-[260px]" role="img" aria-label={t('hc.chart')}>
        <line x1="0" x2={W} y1={sy(0)} y2={sy(0)} stroke="var(--line-strong)" vectorEffect="non-scaling-stroke" />
        <path d={path(R.stock)} fill="none" stroke="var(--mut)" strokeOpacity=".75" strokeWidth="1.25" strokeDasharray="4 3" vectorEffect="non-scaling-stroke" />
        <path d={path(R.pl)} fill="none" stroke="var(--accent)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        {hi != null && <line x1={sx(hi)} x2={sx(hi)} y1="0" y2={H} stroke="var(--ink)" strokeOpacity=".3" vectorEffect="non-scaling-stroke" />}
      </svg>
      <div className="mt-1.5 flex justify-between text-[11px] text-dim">
        <span>{fmtDay(R.dates[0], lang)}</span>
        <span>{fmtDay(R.dates[n - 1], lang)}</span>
      </div>
    </div>
  )
}

function Tile({ label, value, cls, sub, tip }: { label: string; value: string; cls?: string; sub?: ReactNode; tip?: string }) {
  return (
    <div className="bg-surface px-4 py-3">
      <dt className="flex items-center gap-1.5 text-[12px] text-dim">{label}{tip && <InfoTip text={tip} />}</dt>
      <dd className={clsx('num mt-1 text-[18px]', cls)}>{value}</dd>
      {sub && <dd className="mt-0.5 text-[11.5px] leading-snug text-dim">{sub}</dd>}
    </div>
  )
}

function Results({ R, tk }: { R: Result; tk: string }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const [rows, setRows] = useState(12)
  const credit = R.cost < 0
  const verdict =
    t(credit ? 'hc.v.credit' : 'hc.v.debit', { d: fmtDay(R.open, lang), v: usd2(Math.abs(R.cost)), c: fmtDay(R.closeD, lang), r: money(R.fin), p: pct(R.ret) }) +
    ' ' +
    t('hc.v.stock', { v: usd2(R.cap), tk, r: money(R.stockFin), p: pct(R.stockRet) })
  const cheap = R.legs.some((x) => x.l.type !== 'S' && x.entry < 0.15) && Math.abs(R.ret) > 5
  const days = [...R.dates.map((d, i) => ({ d, i }))].reverse()
  return (
    <div className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-4">
      <p className="max-w-[780px] text-[16px] leading-relaxed">{verdict}</p>
      {cheap && <p className="rounded-lg border border-accent/30 bg-accent/8 px-3.5 py-2.5 text-[13.5px]">{t('hc.cheap')}</p>}

      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line lg:grid-cols-4">
        <Tile label={credit ? t('hc.s.got') : t('hc.s.paid')} value={usd2(Math.abs(R.cost))} sub={t('hc.s.on', { d: fmtDay(R.open, lang), v: R.S0.toFixed(2) })} />
        <Tile label={t('hc.s.result')} value={money(R.fin)} cls={tone(R.fin)} sub={t('hc.s.on', { d: fmtDay(R.closeD, lang), v: R.SN.toFixed(2) })} />
        <Tile label={t('hc.s.ret')} tip={t(`hc.cap.${R.capKind}`, { v: usd2(R.cap) })} value={pct(R.ret)} cls={tone(R.ret)} sub={t(`hc.capShort.${R.capKind}`, { v: usd2(R.cap) })} />
        <Tile label={t('hc.s.stock')} value={money(R.stockFin)} cls={tone(R.stockFin)} sub={t('hc.s.stockSub', { p: pct(R.stockRet) })} />
        <Tile label={t('hc.s.diff')} value={money(R.fin - R.stockFin)} cls={tone(R.fin - R.stockFin)} />
        <Tile label={t('hc.s.best')} value={money(R.best)} cls={tone(R.best)} sub={fmtDay(R.bestD, lang)} />
        <Tile label={t('hc.s.dd')} tip={t('hc.s.ddTip')} value={money(R.dd)} cls={R.dd < 0 ? 'text-neg' : ''} />
        <Tile label={t('hc.s.days')} value={t('bt.b.days', { n: R.days })} sub={t('hc.s.tdays', { n: R.dates.length })} />
      </dl>

      <Card title={t('hc.chart')}>
        <Chart R={R} />
      </Card>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
        <Card title={t('hc.legs')}>
          <ul className="grid gap-3">
            {R.legs.map((x) => (
              <li key={x.l.id} className="flex items-start justify-between gap-3 border-b border-line pb-3 text-[13.5px] last:border-b-0 last:pb-0">
                <div className="min-w-0">
                  <p>
                    {x.l.side > 0 ? t('hc.buy') : t('hc.sell')} {x.l.qty} {x.l.type === 'S' ? t('hc.sharesOf', { tk }) : <><span className="num">{x.l.K}</span> {t(`hc.type.${x.l.type}`).toLowerCase()}</>}
                  </p>
                  <p className="num mt-0.5 text-[12px] text-dim">
                    {x.entry.toFixed(2)} → {x.exit.toFixed(2)}
                    {x.exp && ` · ${x.expired ? t('hc.expired') : t('hc.expiresOn', { d: fmtDay(x.exp, lang) })}`}
                  </p>
                </div>
                <span className={clsx('num shrink-0', tone(x.pnl))}>{money(x.pnl)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-[12px] leading-relaxed text-dim">{t('hc.legsNote')}</p>
        </Card>
        <Card title={t('hc.daily')}>
          <table className="w-full text-[13px]">
            <thead>
              <tr className="border-b border-line text-left text-[12px] text-dim">
                <th className="py-2 pr-2 font-normal">{t('hc.col.date')}</th>
                <th className="py-2 pr-2 text-right font-normal">{tk}</th>
                <th className="py-2 pr-2 text-right font-normal">{t('hc.col.trade')}</th>
                <th className="py-2 text-right font-normal max-sm:hidden">{t('hc.col.stock')}</th>
              </tr>
            </thead>
            <tbody>
              {days.slice(0, rows).map(({ d, i }) => (
                <tr key={d} className="border-b border-line last:border-b-0">
                  <td className="py-1.5 pr-2 text-mut">{fmtDay(d, lang)}</td>
                  <td className="num py-1.5 pr-2 text-right text-mut">{R.close[i].toFixed(2)}</td>
                  <td className={clsx('num py-1.5 pr-2 text-right', tone(R.pl[i]))}>{money(R.pl[i])}</td>
                  <td className={clsx('num py-1.5 text-right max-sm:hidden', tone(R.stock[i]))}>{money(R.stock[i])}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows < days.length && (
            <button type="button" onClick={() => setRows((r) => r + 30)} className={btn('secondary', 'sm', 'mt-3')}>
              {t('bt.r.more', { n: days.length - rows })}
            </button>
          )}
        </Card>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-[640px] text-[12.5px] leading-relaxed text-dim">{t('hc.note')}</p>
        <Link to="/calculator" className={btn('secondary', 'sm')}>{t('hc.toCalc')}</Link>
      </div>
    </div>
  )
}
