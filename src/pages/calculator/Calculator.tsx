import { clsx } from 'clsx'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Bookmark, Link2, Lock, Minus, Plus, Sparkles, Trash2, Undo2 } from 'lucide-react'
import { btn, Tag } from '../../components/ui'
import { InfoTip, Segmented, Slider } from '../../components/controls'
import { EXPIRIES, POPULAR, TODAY, fmtDate, getTicker } from '../../lib/market'
import { useAssistant } from '../../lib/ai/context'
import { usePlan } from '../../lib/plan'
import { DEMO_TICKET } from '../demo/live'
import { analyze, detect, dirOf, money, prem, profitZone, px, units, type Analysis, type Ctx } from './model'
import { useCalc, type Calc } from './useCalc'
import { AddLegMenu, StrategyGrid, StrategyMenu, TickerSearch, ViewGlyph } from './Pickers'
import PayoffChart from './PayoffChart'
import CalcModes from '../../components/CalcModes'
import LegsPanel from './LegsPanel'
import { Heatmap, Reactions, Summary } from './Insights'

/* ── small pieces ── */
function ToolBtn({ icon, label, onClick, disabled, hideLabel }: { icon: ReactNode; label: string; onClick: () => void; disabled?: boolean; hideLabel?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      className="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-[13px] text-mut transition-colors hover:bg-surface-2 hover:text-ink disabled:pointer-events-none disabled:opacity-40"
    >
      {icon}
      <span className={hideLabel ? 'sr-only' : 'max-lg:sr-only'}>{label}</span>
    </button>
  )
}

function Toast({ msg }: { msg: string | null }) {
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
      {msg && <div className="rounded-lg bg-ink px-4 py-2.5 text-[13.5px] text-bg shadow-lg">{msg}</div>}
    </div>
  )
}

function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={clsx('rounded-xl border border-line bg-surface', className)}>{children}</section>
}

function SliderField({ label, hint, value, display, min, max, onChange, onStart, center }: { label: string; hint?: string; value: number; display: string; min: number; max: number; onChange: (v: number) => void; onStart: () => void; center?: number }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-[12.5px] text-mut">
        {label}
        <b className="num truncate font-normal text-ink">{display}</b>
      </div>
      <div className="mt-1.5">
        <Slider label={label} value={value} min={min} max={max} onChange={onChange} onStart={onStart} center={center} />
      </div>
      {hint && <p className="mt-1 text-[11.5px] text-dim">{hint}</p>}
    </div>
  )
}

/* ── where am I: 1 stock · 2 strategy · 3 result ── */
function Steps({ cur, onBack }: { cur: number; onBack?: () => void }) {
  const { t } = useTranslation()
  const names = t('calc.steps', { returnObjects: true }) as string[]
  return (
    <ol className="flex items-center gap-2 text-[12.5px]">
      {names.map((n, i) => {
        const done = i + 1 < cur
        const on = i + 1 === cur
        const inner = (
          <>
            <span className={clsx('num grid h-5 w-5 place-items-center rounded-full text-[11px]', on ? 'bg-accent text-accent-ink' : done ? 'bg-ink/10 text-ink' : 'border border-line-strong text-dim')}>{i + 1}</span>
            <span className={on ? 'text-ink' : done ? 'text-mut' : 'text-dim'}>{n}</span>
          </>
        )
        return (
          <li key={n} className="flex items-center gap-2">
            {i > 0 && <span className="h-px w-5 bg-line-strong sm:w-8" />}
            {done && onBack ? (
              <button type="button" onClick={onBack} className="flex items-center gap-2 hover:[&>span:last-child]:text-ink">{inner}</button>
            ) : (
              <span className="flex items-center gap-2">{inner}</span>
            )}
          </li>
        )
      })}
    </ol>
  )
}

/* ── empty: choose ticker ── */
function ChooseTicker({ calc }: { calc: Calc }) {
  const { t } = useTranslation()
  return (
    <div className="grid min-h-[56vh] content-start gap-8 py-10 sm:py-16 lg:grid-cols-12 lg:gap-8">
      <div className="text-[13px] text-dim lg:col-span-3 lg:pt-3">{t('calc.title')}</div>
      <div className="max-w-[680px] lg:col-span-9">
        <Steps cur={1} />
        <h1 className="display mt-8 text-[36px] leading-[1.08] sm:text-[48px]">{t('calc.empty.title')}</h1>
        <p className="mt-3 text-[16px] text-mut">{t('calc.empty.lead')}</p>
        <div className="mt-8">
          <TickerSearch big autoFocus onPick={calc.setTicker} />
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-[13px] text-dim">{t('calc.empty.popular')}</span>
          {POPULAR.map((tk) => {
            const x = getTicker(tk)!
            return (
              <button key={tk} onClick={() => calc.setTicker(tk)} className="inline-flex h-8 items-center gap-2 rounded-md border border-line px-3 text-[13px] transition-colors hover:border-line-strong hover:bg-surface">
                <span className="font-medium">{tk}</span>
                <span className="text-dim max-sm:hidden">{x.short ?? x.name}</span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

/* ── page ── */
export default function Calculator() {
  const { t, i18n } = useTranslation()
  const calc = useCalc()
  const ai = useAssistant()
  const { st, ctx, E } = calc
  const [toast, setToast] = useState<string | null>(null)
  const tm = useRef<number>(0)
  const say = (m: string) => {
    setToast(m)
    clearTimeout(tm.current)
    tm.current = window.setTimeout(() => setToast(null), 2200)
  }
  useEffect(() => () => clearTimeout(tm.current), [])

  const A: Analysis | null = useMemo(() => (ctx && ctx.st.legs.some((l) => !l.off) ? analyze(ctx) : null), [ctx])

  const tools = (
    <div className="flex items-center gap-0.5">
      <ToolBtn icon={<Undo2 size={15} strokeWidth={1.75} />} hideLabel label={t('calc.tools.undo')} onClick={calc.undo} disabled={!calc.canUndo} />
      <ToolBtn icon={<Trash2 size={15} strokeWidth={1.75} />} hideLabel label={t('calc.tools.reset')} onClick={calc.reset} disabled={!st.tk} />
      <ToolBtn
        icon={<Link2 size={15} strokeWidth={1.75} />}
        hideLabel label={t('calc.tools.copy')}
        disabled={!st.legs.length}
        onClick={() => {
          navigator.clipboard?.writeText(calc.shareUrl()).catch(() => {})
          say(t('calc.tools.copied'))
        }}
      />
      <ToolBtn
        icon={<Bookmark size={15} strokeWidth={1.75} />}
        hideLabel label={t('calc.tools.save')}
        disabled={!st.legs.length}
        onClick={() => {
          try {
            const all = JSON.parse(localStorage.getItem('ouz_saved') || '[]')
            all.unshift({ at: Date.now(), st })
            localStorage.setItem('ouz_saved', JSON.stringify(all.slice(0, 30)))
          } catch {
            /* ignore */
          }
          say(t('calc.tools.saved'))
        }}
      />
      <ToolBtn icon={<Sparkles size={15} strokeWidth={1.75} />} label={t('calc.tools.ai')} disabled={!st.legs.length} onClick={() => ai.ask('calcReview')} />
      {st.legs.length > 0 && (
        <Link
          to="/demo"
          onClick={() => {
            const legs = st.legs.filter((l) => !l.off).map((l) => ({ type: l.type, K: l.K, exp: l.exp, qty: l.side * l.qty }))
            try {
              localStorage.setItem(DEMO_TICKET, JSON.stringify({ tk: st.tk, legs }))
            } catch {
              /* ignore */
            }
          }}
          className={btn('secondary', 'sm', 'ml-2 max-sm:hidden')}
        >
          {t('calc.tools.portfolio')}
        </Link>
      )}
    </div>
  )

  return (
    <div className="wrap pb-20 pt-5">
      <CalcModes className="mb-4" />
      {/* top bar */}
      {ctx && (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-line pb-4 lg:flex-nowrap">
          <h1 className="sr-only">{t('calc.title')}</h1>
          <div className="order-last w-full sm:order-none sm:w-[260px]">
            <TickerSearch onPick={calc.setTicker} />
          </div>
          <div className="min-w-0 flex-1 sm:flex-none">
            <div className="flex items-baseline gap-2.5">
              <span className="text-[17px] font-semibold leading-none">{ctx.t.tk}</span>
              <span className="truncate text-[13px] text-dim">{ctx.t.name}</span>
            </div>
            <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="num text-[15px]">{ctx.t.S.toFixed(2)}</span>
              <span className={clsx('num text-[12.5px]', ctx.t.chg >= 0 ? 'text-pos' : 'text-neg')}>
                {ctx.t.chg >= 0 ? '+' : ''}
                {ctx.t.chg.toFixed(2)}%
              </span>
              <span className="num flex items-center gap-1.5 text-[12.5px] text-dim">IV {ctx.t.iv.toFixed(0)}%<InfoTip text={t('calc.ivTip')} /></span>
              <span className="flex items-center gap-1.5 text-[12px] text-dim">
                <i className="h-1.5 w-1.5 rounded-full bg-accent" />
                {t('calc.delayed')} · {t('calc.sample')}
              </span>
            </div>
          </div>
          <div className="sm:ml-auto">{tools}</div>
        </div>
      )}

      {!ctx && <ChooseTicker calc={calc} />}

      {ctx && !A && (
        <div className="py-8 sm:py-10">
          <Steps cur={2} onBack={calc.reset} />
          <div className="mt-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="display text-[30px] leading-tight sm:text-[38px]">{t('calc.view.title', { tk: ctx.t.tk })}</h2>
              <p className="mt-2 max-w-[560px] text-[15px] text-mut">{t('calc.view.lead')}</p>
            </div>
            <div className="flex items-center gap-2 text-[13px] text-dim">
              {t('calc.view.scratch')}
              <AddLegMenu onAdd={calc.addLeg} />
            </div>
          </div>
          <div className="mt-8">
            <StrategyGrid t={ctx.t} active={st.active} onPick={calc.preset} />
          </div>
          {st.legs.length > 0 && (
            <Card className="mt-6">
              <LegsPanel c={ctx} calc={calc} />
            </Card>
          )}
        </div>
      )}

      {ctx && A && <Workspace c={ctx} A={A} E={E} calc={calc} lang={i18n.language} />}

      <Toast msg={toast} />
    </div>
  )
}

/* Greeks are a Pro feature (client, 10 Dec): free users see what they are, blurred, with the way to open them */
function GreeksCard({ c }: { c: Ctx }) {
  const { t } = useTranslation()
  const { pro, setPro } = usePlan()
  return (
    <Card className="relative overflow-hidden">
      <div className="flex items-center gap-2 border-b border-line px-4 py-3.5 sm:px-5">
        <h2 className="text-[15px] font-medium">{t('calc.greeks.title')}</h2>
        <InfoTip text={t('calc.greeks.tip')} align="right" />
        {pro ? (
          <button type="button" onClick={() => setPro(false)} className="ml-auto text-[11.5px] text-dim hover:text-ink">{t('calc.lock.asFree')}</button>
        ) : (
          <span className="ml-auto"><Tag pro>Pro</Tag></span>
        )}
      </div>
      {pro ? (
        <Reactions c={c} />
      ) : (
        <div className="relative">
          <div aria-hidden className="pointer-events-none select-none blur-[5px]">
            <Reactions c={c} />
          </div>
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-surface/70 px-5 text-center">
            <Lock size={18} strokeWidth={1.75} className="text-dim" />
            <p className="text-[14px] font-medium">{t('calc.lock.title')}</p>
            <p className="max-w-[300px] text-[12.5px] leading-snug text-mut">{t('calc.lock.lead')}</p>
            <div className="mt-1 flex flex-wrap justify-center gap-2">
              <Link to="/pricing" className={btn('primary', 'sm')}>{t('calc.lock.cta')}</Link>
              <button type="button" onClick={() => setPro(true)} className={btn('ghost', 'sm')}>{t('calc.lock.asPro')}</button>
            </div>
          </div>
        </div>
      )}
    </Card>
  )
}

/* ── the full workspace ── */
function Stat({ label, tip, value, cls, sub, align }: { label: string; tip: string; value: string; cls?: string; sub?: string; align?: 'left' | 'center' | 'right' }) {
  return (
    <div className="min-w-0 px-4 py-3 sm:px-5">
      <dt className="flex items-center gap-1.5 text-[12px] text-dim">
        {label}
        <InfoTip text={tip} align={align} />
      </dt>
      <dd className={clsx('num mt-1 whitespace-nowrap text-[17px] leading-snug', cls)}>{value}</dd>
      {sub && <dd className="mt-0.5 text-[11.5px] text-dim">{sub}</dd>}
    </div>
  )
}

function Workspace({ c, A, E, calc, lang }: { c: Ctx; A: Analysis; E: number; calc: Calc; lang: string }) {
  const { t } = useTranslation()
  const { st } = c
  const S = c.t.S
  const tk = c.t.tk
  const det = detect(st.legs)
  const name = 'name' in det ? det.name : t(`calc.names.${det.key}`, { n: det.n })
  const view = dirOf(st.active)

  const autoHalf = useMemo(() => {
    const ks = st.legs.filter((l) => l.type !== 'S' && !l.off).map((l) => Math.abs(l.K / S - 1))
    const fromK = ks.length ? Math.max(...ks) * 1.5 + 0.03 : 0
    return Math.min(0.6, Math.max(0.06, fromK, ((A.em * 2.2) / S) || 0))
  }, [st.legs, S, A.em])
  const half = st.range != null ? st.range / 100 : autoHalf
  const pct = Math.round(half * 100)
  const zoom = (f: number) => calc.setRange(Math.min(60, Math.max(3, Math.round(pct * f))))

  const minExp = st.legs.filter((l) => l.type !== 'S').reduce((a, l) => (!a || l.exp < a ? l.exp : a), '')
  const expDate = fmtDate(minExp || EXPIRIES[0].date, lang)
  const rr = isFinite(A.mx) && isFinite(A.mn) && A.mn < 0 ? A.mx / -A.mn : null
  const z = profitZone(c, A)
  const verdict = t(`calc.verdict.${z.k}`, { tk, a: z.a != null ? px(z.a) : '', b: z.b != null ? px(z.b) : '', d: fmtDate(minExp || EXPIRIES[0].date, lang, true) })

  // price basis comparison
  const opt = st.legs.filter((l) => !l.off && l.type !== 'S')
  const anyManual = opt.some((l) => l.manual)
  const netAt = (basis: 'mid' | 'fill') => {
    const cc = { ...c, st: { ...st, px: basis } }
    return st.legs.reduce((a, l) => (l.off ? a : a - l.side * units(l, st.mult) * prem(cc, l)), 0)
  }
  const nat = netAt('fill')
  const mid = netAt('mid')
  const alt = st.px === 'fill' ? mid : nat
  const gap = Math.abs(nat - mid)
  const wide = gap >= Math.max(25, Math.abs(mid) * 0.25)

  const dateLabel = st.el === 0 ? t('calc.whatif.dateToday') : st.el >= E ? t('calc.whatif.dateExp') : t('calc.whatif.dateIn', { d: fmtDate(new Date(TODAY.getTime() + st.el * 86400000).toISOString().slice(0, 10), lang), n: st.el })
  const zbtn = 'grid h-7 w-7 place-items-center text-mut transition-colors hover:bg-surface-2 hover:text-ink disabled:opacity-30'

  return (
    <>
      <div className="mt-5 grid items-start gap-5 lg:grid-cols-12">
        {/* left: result + chart, then plain words */}
        <div className="grid min-w-0 content-start gap-5 max-lg:contents lg:col-span-8">
        <Card className="min-w-0 max-lg:order-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-3 px-4 pt-4 sm:px-5">
            <h2 className="text-[16px] font-medium">{name}</h2>
            {view && (
              <span className="inline-flex items-center gap-1.5 text-[12.5px] text-dim">
                <ViewGlyph d={view} className="h-3 w-6" />
                {t(`calc.dirs.${view}`)}
              </span>
            )}
            <div className="w-full sm:ml-auto sm:w-auto">
              <StrategyMenu t={c.t} active={st.active} onPick={calc.preset} />
            </div>
          </div>

          {/* expiries */}
          {minExp && (
            <div className="mt-3 flex items-center gap-3 px-4 sm:px-5">
              <span className="shrink-0 text-[12px] text-dim max-sm:hidden">{t('calc.expiry')}</span>
              <div className="flex min-w-0 gap-1 overflow-x-auto pb-1" role="radiogroup" aria-label={t('calc.expiry')}>
                {EXPIRIES.filter((e) => e.dte > 0).map((e) => {
                  const on = e.date === minExp
                  return (
                    <button
                      key={e.date}
                      role="radio"
                      aria-checked={on}
                      onClick={() => calc.setExpiry(e.date)}
                      className={clsx(
                        'flex shrink-0 flex-col items-start rounded-md border px-2.5 py-1.5 text-left transition-colors',
                        on ? 'border-accent bg-accent-soft' : 'border-transparent hover:bg-surface-2',
                      )}
                    >
                      <span className={clsx('num text-[12.5px]', on || e.monthly ? 'text-ink' : 'text-mut')}>{fmtDate(e.date, lang)}</span>
                      <span className="num text-[11px] text-dim">
                        {e.dte}
                        {t('calc.dte') === 'd' ? 'd' : ' ' + t('calc.dte')}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* the answer first */}
          <div className="mt-3 border-t border-line px-4 pb-1 pt-4 sm:px-5">
            <p className={clsx('flex items-start gap-2 text-[17px] leading-snug sm:text-[19px]', z.k === 'none' && 'text-neg')}>
              <span>{verdict}</span>
              <InfoTip text={t('calc.verdict.tip')} className="mt-1.5" />
            </p>
          </div>
          <dl className="grid grid-cols-2 border-b border-line md:grid-cols-4 [&>div:nth-child(n+2)]:md:border-l [&>div]:border-line max-md:[&>div:nth-child(2n)]:border-l max-md:[&>div:nth-child(n+3)]:border-t">
            <Stat label={A.net >= 0 ? t('calc.stats.receive') : t('calc.stats.pay')} tip={t('calc.stats.payTip')} value={money(Math.abs(A.net))} cls={A.net >= 0 ? 'text-pos' : ''} align="left" />
            <Stat label={t('calc.stats.maxProfit')} tip={t('calc.stats.profitTip')} value={isFinite(A.mx) ? money(A.mx) : t('calc.stats.unlimited')} cls="text-pos" sub={rr != null ? t('calc.stats.ratio', { v: rr.toFixed(2) }) : undefined} />
            <Stat label={t('calc.stats.maxLoss')} tip={t('calc.stats.lossTip')} value={isFinite(A.mn) ? money(-A.mn) : t('calc.stats.unlimited')} cls="text-neg" align="left" />
            <Stat label={t('calc.stats.pop')} tip={t('calc.stats.popTip')} value={`${(A.pop * 100).toFixed(0)}%`} align="right" />
          </dl>

          {/* chart */}
          <div className="px-2 pt-3 sm:px-3">
            <PayoffChart c={c} A={A} half={half} onDragStart={calc.mark} onDrag={(id, K) => calc.updateLeg(id, { K }, true)} />
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-4 text-[12px] text-mut sm:px-5">
            <span className="flex items-center gap-1.5"><i className="h-0.5 w-4 bg-accent" />{t('calc.chart.atExpiry')} · <span className="num">{expDate}</span></span>
            <span className="flex items-center gap-1.5"><i className="h-0 w-4 border-t-[1.5px] border-dashed border-mut" />{st.el ? t('calc.chart.after', { n: st.el }) : t('calc.chart.today')}</span>
            <span className="flex items-center gap-1.5"><i className="h-2.5 w-4 bg-ink/10" />{t('calc.chart.sigma')} <span className="num">±{px(A.em)}</span><InfoTip text={t('calc.chart.sigmaTip')} /></span>
            <span className="flex items-center gap-2 md:ml-auto">
              <span className="text-dim">{t('calc.chart.zoom')}</span>
              <span className="inline-flex overflow-hidden rounded-md border border-line">
                <button type="button" className={zbtn} aria-label={t('calc.chart.zoomOut')} title={t('calc.chart.zoomOut')} onClick={() => (calc.mark(), zoom(1.35))} disabled={pct >= 60}>
                  <Minus size={13} strokeWidth={2} />
                </button>
                <button type="button" className={clsx(zbtn, 'border-l border-line')} aria-label={t('calc.chart.zoomIn')} title={t('calc.chart.zoomIn')} onClick={() => (calc.mark(), zoom(1 / 1.35))} disabled={pct <= 3}>
                  <Plus size={13} strokeWidth={2} />
                </button>
              </span>
              {st.range != null && (
                <button type="button" onClick={() => (calc.mark(), calc.setRange(null))} className="text-[12px] text-accent-text hover:underline">
                  {t('calc.chart.auto')}
                </button>
              )}
            </span>
          </div>
          <p className="mt-2 px-4 text-[12px] text-dim max-md:hidden sm:px-5">{t('calc.chart.hint')}</p>

          {/* what if */}
          <div className="mt-4 border-t border-line px-4 py-4 sm:px-5">
            <h3 className="text-[13.5px] font-medium">{t('calc.whatif.title')}</h3>
            <div className="mt-3 grid gap-6 sm:grid-cols-2">
              <SliderField label={t('calc.whatif.date')} hint={t('calc.whatif.dateHint')} value={st.el} min={0} max={E} display={dateLabel} onStart={calc.mark} onChange={calc.setEl} />
              <SliderField center={0} label={t('calc.whatif.iv')} hint={t('calc.whatif.ivHint')} value={st.ivs} min={-20} max={20} display={st.ivs === 0 ? t('calc.whatif.ivNone') : t('calc.whatif.ivPts', { v: `${st.ivs > 0 ? '+' : ''}${st.ivs}` })} onStart={calc.mark} onChange={calc.setIvs} />
            </div>
          </div>
        </Card>
        <div className="grid items-start gap-5 max-lg:order-3 md:grid-cols-2">
            <Card className="p-4 sm:p-5">
              <h2 className="mb-3 text-[15px] font-medium">{t('calc.summary.title')}</h2>
              <Summary c={c} A={A} />
            </Card>

            <GreeksCard c={c} />
        </div>
        </div>

        {/* right: the trade */}
        <div className="grid min-w-0 content-start gap-5 max-lg:order-2 lg:col-span-4">
          <Card>
            <div className="flex items-baseline justify-between border-b border-line px-4 py-3.5 sm:px-5">
              <h2 className="text-[15px] font-medium">{t('calc.legs.title')}</h2>
              <span className="num text-[12.5px] text-dim">
                {A.net >= 0 ? t('calc.stats.receive') : t('calc.stats.pay')} <span className="text-ink">{money(Math.abs(A.net))}</span>
              </span>
            </div>
            <LegsPanel c={c} calc={calc} />
            {opt.length > 0 && (
              <div className="px-4 py-3.5 sm:px-5">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[12.5px] text-mut">{t('calc.basis.label')}</span>
                  <Segmented
                    label={t('calc.basis.label')}
                    value={st.px}
                    onChange={calc.setPx}
                    options={[
                      { value: 'mid', label: t('calc.basis.mid') },
                      { value: 'fill', label: t('calc.basis.fill') },
                    ]}
                  />
                </div>
                <p className="mt-2 text-[12px] leading-snug text-dim">{st.px === 'mid' ? t('calc.basis.midT') : t('calc.basis.fillT')}</p>
                {!anyManual && (
                  <p className="num mt-1.5 text-[12px] text-dim">
                    {st.px === 'fill' ? t('calc.basis.altMid') : t('calc.basis.altFill')}: {alt >= 0 ? t('calc.basis.receive') : t('calc.basis.pay')} <span className="text-mut">{money(Math.abs(alt))}</span>
                  </p>
                )}
                {wide && !anyManual && <p className="mt-2 text-[12px] text-neg">{t('calc.basis.wide', { v: money(gap) })}</p>}
              </div>
            )}
          </Card>

        </div>
      </div>

      {/* bottom: full-width table */}
      <Card className="mt-5 min-w-0 p-4 sm:p-5">
        <h2 className="text-[15px] font-medium">{t('calc.heat.title')}</h2>
        <p className="mt-1 text-[13px] text-mut">{t('calc.heat.lead', { tk })}</p>
        <div className="mt-4">
          <Heatmap c={c} A={A} half={half} />
        </div>
      </Card>
      <p className="mt-6 max-w-[860px] text-[12px] leading-relaxed text-dim">{t('calc.note')}</p>
    </>
  )
}
