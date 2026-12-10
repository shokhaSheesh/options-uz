import { clsx } from 'clsx'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { Check, Loader2, Play } from 'lucide-react'
import { btn } from '../../components/ui'
import { Checkbox, InfoTip, Segmented, Select, Slider, Stepper } from '../../components/controls'
import { AskButton } from '../../components/Assistant'
import { DEFAULT, STRATS, STRAT_IDS, run, type Config, type Report, type StratId } from './mock'
import Results from './Results'
import Optimize from './Optimize'
import Saved, { saveReport } from './Saved'

const TABS = ['test', 'optimize', 'saved'] as const
type Tab = (typeof TABS)[number]
const KEY = 'ouz_bt_cfg'
export const STOCKS = ['SPY', 'QQQ', 'AAPL', 'MSFT', 'NVDA', 'TSLA', 'AMZN', 'META', 'AMD', 'KO']
const MAX_STOCKS = 5

function load(): Config {
  try {
    const c = JSON.parse(localStorage.getItem(KEY) || 'null')
    if (c && c.strat in STRATS) return { ...DEFAULT, ...c }
  } catch {
    /* ignore */
  }
  return DEFAULT
}

/** sensible exits for each kind of strategy when the user switches */
function withStrategy(c: Config, s: StratId): Config {
  const m = STRATS[s]
  const debit = m.kind === 'debit'
  return {
    ...c,
    strat: s,
    delta: s === 'lc' ? 40 : debit ? c.delta : Math.min(c.delta, 30),
    tp: { on: true, v: debit ? 100 : 50 },
    sl: { on: true, v: debit ? 50 : 200 },
    entry: s === 'strad' ? 'earn' : c.entry === 'earn' ? 'weekly' : c.entry,
    tickers: (s === 'csp' || s === 'cc') && c.tickers.every((x) => x === 'SPY' || x === 'QQQ') ? ['KO'] : c.tickers,
  }
}

/** rough trade count for the run panel, without running */
function estimate(c: Config) {
  const n = c.tickers.length || 1
  const life = Math.max(3, Math.round(((c.tp.on ? 0.55 : 1) * c.dte * 5) / 7))
  const raw = c.entry === 'weekly' ? 52 * n : c.entry === 'daily' ? 252 * n : c.entry === 'ivr' ? 30 * n : 4 * n
  const cap = Math.round((252 / life) * c.maxPos)
  return Math.max(1, Math.min(raw, cap)) * c.years
}

export default function Backtest() {
  const { t } = useTranslation()
  const [sp, setSp] = useSearchParams()
  const tab: Tab = (TABS as readonly string[]).includes(sp.get('tab') ?? '') ? (sp.get('tab') as Tab) : 'test'
  const go = (x: Tab) => setSp(x === 'test' ? {} : { tab: x }, { replace: true })

  const [cfg, setCfg] = useState<Config>(load)
  const [report, setReport] = useState<Report | null>(null)
  const [stage, setStage] = useState(-1) // -1 idle, 0..2 running
  const [dirty, setDirty] = useState(false)
  const [savedTick, setSavedTick] = useState(0)
  const resRef = useRef<HTMLDivElement>(null)
  const timers = useRef<number[]>([])

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(cfg))
    } catch {
      /* ignore */
    }
  }, [cfg])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  const set = (p: Partial<Config>) => {
    setCfg((c) => ({ ...c, ...p }))
    setDirty(true)
  }

  const start = (c: Config = cfg) => {
    timers.current.forEach(clearTimeout)
    if (c !== cfg) setCfg(c)
    setStage(0)
    go('test')
    const R = run(c)
    timers.current = [
      window.setTimeout(() => setStage(1), 650),
      window.setTimeout(() => setStage(2), 1400),
      window.setTimeout(() => {
        setStage(-1)
        setReport(R)
        setDirty(false)
        requestAnimationFrame(() => resRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
      }, 2000),
    ]
  }
  const running = stage >= 0

  return (
    <div className="wrap pb-28 pt-5 sm:pt-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-semibold leading-none sm:text-[30px]">{t('bt.title')}</h1>
          <p className="mt-2 max-w-[620px] text-[13.5px] text-mut">{t('bt.subtitle')}</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-md border border-line px-2.5 py-1.5 text-[12px] text-dim max-sm:hidden">{t('bt.sample')}</span>
          <AskButton q={report ? 'btExplain' : 'btStart'} />
        </div>
      </div>

      <nav aria-label={t('bt.title')} className="sticky top-12 z-20 -mx-5 mt-5 border-b border-line bg-bg/92 px-5 backdrop-blur-md md:top-14">
        <div className="flex gap-1 overflow-x-auto">
          {TABS.map((x) => (
            <button key={x} type="button" onClick={() => go(x)} aria-current={tab === x ? 'page' : undefined} className={clsx('relative flex h-11 items-center justify-center px-3 text-[14px] transition-colors max-sm:flex-1 sm:shrink-0', tab === x ? 'text-ink' : 'text-mut hover:text-ink')}>
              <span className="sm:hidden">{t(`bt.tabS.${x}`)}</span>
              <span className="max-sm:hidden">{t(`bt.tab.${x}`)}</span>
              {tab === x && <i className="absolute inset-x-2 -bottom-px h-0.5 rounded bg-accent" />}
            </button>
          ))}
        </div>
      </nav>

      <div className="mt-6">
        {tab === 'test' && (
          <>
            <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-12 lg:gap-8">
              <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:col-span-7">
                <Builder c={cfg} set={set} setCfg={(c) => (setCfg(c), setDirty(true))} />
              </div>
              <div className="lg:col-span-5">
                <div className="lg:sticky lg:top-32">
                  <RunPanel c={cfg} stage={stage} onRun={() => start()} stale={dirty && !!report} />
                </div>
              </div>
            </div>
            {/* phone: run bar above the tab bar */}
            <div className="fixed inset-x-0 bottom-[calc(58px+env(safe-area-inset-bottom))] z-30 border-t border-line bg-bg/95 px-4 py-2.5 backdrop-blur-md lg:hidden">
              <button type="button" disabled={running || !cfg.tickers.length} onClick={() => start()} className={btn('primary', 'lg', 'w-full')}>
                {running ? <Loader2 size={16} className="animate-spin" /> : <Play size={15} strokeWidth={2} />}
                {running ? t(`bt.run.stage.${stage}`) : t('bt.run.go')}
              </button>
            </div>
            <div ref={resRef} className="scroll-mt-32">
              {report && !running && (
                <Results
                  R={report}
                  stale={dirty}
                  onSave={() => {
                    saveReport(report)
                    setSavedTick((x) => x + 1)
                  }}
                  savedTick={savedTick}
                />
              )}
            </div>
          </>
        )}
        {tab === 'optimize' && <Optimize c={cfg} onUse={(c) => start(c)} />}
        {tab === 'saved' && <Saved onOpen={(c) => start(c)} />}
      </div>
    </div>
  )
}

/* ── setup ── */
function Section({ n, title, tip, children }: { n: number; title: string; tip?: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-line bg-surface p-4 sm:p-5">
      <h2 className="flex items-center gap-2.5 text-[15px] font-medium">
        <span className="num grid h-6 w-6 place-items-center rounded-full border border-line-strong text-[12px] text-mut">{n}</span>
        {title}
        {tip && <InfoTip text={tip} />}
      </h2>
      <div className="mt-4">{children}</div>
    </section>
  )
}

function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[13px] text-mut">{label}</span>
        {hint && <span className="text-[12px] text-dim">{hint}</span>}
      </div>
      <div className="mt-2">{children}</div>
    </div>
  )
}

function Row({ on, setOn, label, children }: { on: boolean; setOn?: (v: boolean) => void; label: string; children?: ReactNode }) {
  return (
    <div className="border-t border-line py-3 first:border-t-0 first:pt-0 last:pb-0">
      <label className="flex cursor-pointer items-center gap-3 text-[14px]">
        {setOn && <Checkbox checked={on} onChange={setOn} label={label} />}
        <span className={clsx(!on && 'text-mut')}>{label}</span>
      </label>
      {on && children && <div className={clsx('mt-3', setOn && 'pl-7')}>{children}</div>}
    </div>
  )
}

function Builder({ c, set, setCfg }: { c: Config; set: (p: Partial<Config>) => void; setCfg: (c: Config) => void }) {
  const { t } = useTranslation()
  const m = STRATS[c.strat]
  const debit = m.kind === 'debit'
  const days = [7, 14, 21, 30, 45, 60, 90]
  const weekdays = [1, 2, 3, 4, 5]
  return (
    <>
      <Section n={1} title={t('bt.b.strategy')}>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {STRAT_IDS.map((s) => {
            const on = c.strat === s
            return (
              <button
                key={s}
                type="button"
                onClick={() => setCfg(withStrategy(c, s))}
                aria-pressed={on}
                className={clsx('rounded-lg border px-3.5 py-3 text-left transition-colors', on ? 'border-accent bg-accent/[0.06]' : 'border-line hover:border-line-strong')}
              >
                <span className="flex items-center justify-between gap-2 text-[14px] font-medium">
                  {t(`bt.s.${s}.n`)}
                  <span className="text-[11.5px] font-normal text-dim">{t(`bt.view.${STRATS[s].view}`)}</span>
                </span>
                <span className="mt-0.5 block text-[12.5px] leading-snug text-mut">{t(`bt.s.${s}.d`)}</span>
              </button>
            )
          })}
        </div>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <Field label={t('bt.b.dte')}>
            <Select label={t('bt.b.dte')} value={c.dte} onChange={(v) => set({ dte: v })} options={days.map((d) => ({ value: d, label: t('bt.b.days', { n: d }) }))} className="w-full" />
          </Field>
          {m.width && (
            <Field label={t('bt.b.width')} hint={t('bt.b.widthHint')}>
              <Select label={t('bt.b.width')} value={c.width} onChange={(v) => set({ width: v })} options={[1, 2, 5, 10, 20].map((w) => ({ value: w, label: `$${w}` }))} className="w-full" />
            </Field>
          )}
          {m.delta && (
            <div className="sm:col-span-2">
              <Field label={debit ? t('bt.b.deltaBuy') : t('bt.b.deltaSell')} hint={<span className="num text-ink">{c.delta}Δ</span>}>
                <Slider label={t('bt.b.deltaSell')} value={c.delta} min={5} max={debit ? 70 : 45} onChange={(v) => set({ delta: v })} />
                <p className="mt-2 text-[12.5px] text-dim">{debit ? t('bt.b.deltaBuyHint', { p: c.delta }) : t('bt.b.deltaSellHint', { p: 100 - c.delta })}</p>
              </Field>
            </div>
          )}
        </div>
      </Section>

      <Section n={2} title={t('bt.b.stocks')} tip={t('bt.b.stocksTip', { n: MAX_STOCKS })}>
        <div className="flex flex-wrap gap-1.5">
          {STOCKS.map((tk) => {
            const on = c.tickers.includes(tk)
            const full = !on && c.tickers.length >= MAX_STOCKS
            return (
              <button
                key={tk}
                type="button"
                disabled={full}
                aria-pressed={on}
                onClick={() => set({ tickers: on ? c.tickers.filter((x) => x !== tk) : [...c.tickers, tk] })}
                className={clsx('flex h-9 items-center gap-1.5 rounded-lg border px-3 text-[13.5px] transition-colors disabled:opacity-40', on ? 'border-accent bg-accent/[0.06] text-ink' : 'border-line text-mut hover:border-line-strong hover:text-ink')}
              >
                {on && <Check size={13} strokeWidth={2.25} className="text-accent-text" />}
                {tk}
              </button>
            )
          })}
        </div>
        {!c.tickers.length && <p className="mt-2 text-[13px] text-neg">{t('bt.b.pickOne')}</p>}
      </Section>

      <Section n={3} title={t('bt.b.period')}>
        <Segmented label={t('bt.b.period')} value={String(c.years) as '1' | '3' | '5'} onChange={(v) => set({ years: +v as 1 | 3 | 5 })} options={(['1', '3', '5'] as const).map((y) => ({ value: y, label: t('bt.b.years', { n: +y }) }))} />
      </Section>

      <Section n={4} title={t('bt.b.entry')}>
        <div className="grid gap-2">
          {(['weekly', 'daily', 'ivr', 'earn'] as const).map((e) => {
            const on = c.entry === e
            return (
              <div key={e} className={clsx('rounded-lg border transition-colors', on ? 'border-accent bg-accent/[0.04]' : 'border-line')}>
                <button type="button" onClick={() => set({ entry: e })} aria-pressed={on} className="flex w-full items-start gap-3 px-3.5 py-3 text-left">
                  <span className={clsx('mt-[3px] grid h-4 w-4 flex-none place-items-center rounded-full border', on ? 'border-accent' : 'border-line-strong')}>{on && <i className="h-2 w-2 rounded-full bg-accent" />}</span>
                  <span>
                    <span className="block text-[14px]">{t(`bt.entry.${e}.t`)}</span>
                    <span className="mt-0.5 block text-[12.5px] leading-snug text-mut">{t(`bt.entry.${e}.d`)}</span>
                  </span>
                </button>
                {on && e === 'weekly' && (
                  <div className="px-3.5 pb-3 pl-10">
                    <Segmented label={t('bt.entry.weekly.t')} value={String(c.weekday)} onChange={(v) => set({ weekday: +v })} options={weekdays.map((w) => ({ value: String(w), label: t(`bt.wd.${w}`) }))} />
                  </div>
                )}
                {on && e === 'ivr' && (
                  <div className="px-3.5 pb-3 pl-10">
                    <div className="flex items-center justify-between text-[12.5px] text-dim"><span>{t('bt.entry.ivrMin')}</span><span className="num text-ink">{c.ivr}</span></div>
                    <div className="mt-2"><Slider label={t('bt.entry.ivrMin')} value={c.ivr} min={10} max={80} onChange={(v) => set({ ivr: v })} /></div>
                  </div>
                )}
                {on && e === 'earn' && (
                  <div className="flex items-center gap-3 px-3.5 pb-3 pl-10 text-[13px] text-mut">
                    <Stepper label={t('bt.entry.earnDays')} value={c.earnDays} min={1} max={20} onChange={(v) => set({ earnDays: v })} />
                    {t('bt.entry.earnDays')}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </Section>

      <Section n={5} title={t('bt.b.exit')} tip={t('bt.b.exitTip')}>
        <Row on={c.tp.on} setOn={(on) => set({ tp: { ...c.tp, on } })} label={t('bt.exit.tp', { v: c.tp.v })}>
          <Slider label={t('bt.exit.tpL')} value={c.tp.v} min={10} max={debit ? 300 : 100} onChange={(v) => set({ tp: { on: true, v } })} />
          <p className="mt-2 text-[12.5px] text-dim">{debit ? t('bt.exit.tpDebit') : t('bt.exit.tpCredit')}</p>
        </Row>
        <Row on={c.sl.on} setOn={(on) => set({ sl: { ...c.sl, on } })} label={t('bt.exit.sl', { v: c.sl.v })}>
          <Slider label={t('bt.exit.slL')} value={c.sl.v} min={debit ? 20 : 50} max={debit ? 100 : 400} onChange={(v) => set({ sl: { on: true, v } })} />
          <p className="mt-2 text-[12.5px] text-dim">{debit ? t('bt.exit.slDebit') : t('bt.exit.slCredit')}</p>
        </Row>
        <Row on label={t('bt.exit.dte')}>
          <div className="flex items-center gap-3 text-[13px] text-mut">
            <Stepper label={t('bt.exit.dte')} value={c.exitDte} min={0} max={21} onChange={(v) => set({ exitDte: v })} />
            {c.exitDte === 0 ? t('bt.exit.hold') : t('bt.exit.dteN', { n: c.exitDte })}
          </div>
        </Row>
        <Row on={c.exitEarn} setOn={(v) => set({ exitEarn: v })} label={t('bt.exit.earn')} />
      </Section>

      <Section n={6} title={t('bt.b.money')}>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label={t('bt.m.capital')}>
            <Select label={t('bt.m.capital')} value={c.capital} onChange={(v) => set({ capital: v })} options={[2000, 5000, 10000, 25000, 50000, 100000].map((v) => ({ value: v, label: `$${v.toLocaleString('en-US')}` }))} className="w-full" />
          </Field>
          <Field label={t('bt.m.contracts')}>
            <Stepper label={t('bt.m.contracts')} value={c.contracts} min={1} max={20} onChange={(v) => set({ contracts: v })} />
          </Field>
          <Field label={t('bt.m.maxPos')} hint={<InfoTip text={t('bt.m.maxPosTip')} align="right" />}>
            <Stepper label={t('bt.m.maxPos')} value={c.maxPos} min={1} max={20} onChange={(v) => set({ maxPos: v })} />
          </Field>
          <Field label={t('bt.m.fills')} hint={<InfoTip text={t('bt.m.fillsTip')} align="right" />}>
            <Segmented label={t('bt.m.fills')} value={c.fills} onChange={(v) => set({ fills: v })} options={(['mid', 'real', 'safe'] as const).map((f) => ({ value: f, label: t(`bt.m.fill.${f}`) }))} />
          </Field>
        </div>
      </Section>
    </>
  )
}

/* ── run panel: the whole test in one sentence ── */
export function summary(c: Config, t: TFunction) {
  const m = STRATS[c.strat]
  const entry = c.entry === 'weekly' ? t('bt.sum.weekly', { d: t(`bt.wdLong.${c.weekday}`) }) : c.entry === 'daily' ? t('bt.sum.daily') : c.entry === 'ivr' ? t('bt.sum.ivr', { v: c.ivr }) : t('bt.sum.earn', { n: c.earnDays })
  const what = t('bt.sum.open', { s: t(`bt.s.${c.strat}.n`).toLowerCase(), tk: c.tickers.join(', ') || '—', d: c.dte })
  const strike = m.delta ? (m.width ? t('bt.sum.strikeW', { v: c.delta, w: c.width }) : t('bt.sum.strike', { v: c.delta })) : ''
  const exits = [c.tp.on && t('bt.sum.tp', { v: c.tp.v }), c.sl.on && t('bt.sum.sl', { v: c.sl.v }), c.exitDte > 0 && t('bt.sum.dte', { n: c.exitDte }), c.exitEarn && t('bt.sum.earnX')].filter(Boolean) as string[]
  const close = exits.length ? t('bt.sum.close', { list: exits.join(t('bt.sum.or')) }) : t('bt.sum.hold')
  const first = `${entry} ${what}${strike}`
  return `${first}${first.endsWith('.') ? '' : '.'} ${close}. ${t('bt.sum.size', { n: c.contracts, y: t(`bt.sum.yrs.${c.years}`) })}`
}

function RunPanel({ c, stage, onRun, stale }: { c: Config; stage: number; onRun: () => void; stale: boolean }) {
  const { t } = useTranslation()
  const est = useMemo(() => estimate(c), [c])
  const running = stage >= 0
  return (
    <section className="rounded-xl border border-line bg-surface p-5">
      <h2 className="text-[13px] text-dim">{t('bt.run.title')}</h2>
      <p className="mt-2 text-[15px] leading-relaxed">{summary(c, t)}</p>
      <dl className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line text-[13px]">
        <div className="bg-surface px-3 py-2.5">
          <dt className="text-dim">{t('bt.run.trades')}</dt>
          <dd className="num mt-0.5 text-[16px]">≈ {est}</dd>
        </div>
        <div className="bg-surface px-3 py-2.5">
          <dt className="text-dim">{t('bt.run.capital')}</dt>
          <dd className="num mt-0.5 text-[16px]">${c.capital.toLocaleString('en-US')}</dd>
        </div>
      </dl>
      {stale && <p className="mt-3 text-[12.5px] text-accent-text">{t('bt.run.stale')}</p>}
      <button type="button" onClick={onRun} disabled={running || !c.tickers.length} className={btn('primary', 'lg', 'mt-4 w-full max-lg:hidden')}>
        {running ? <Loader2 size={16} className="animate-spin" /> : <Play size={15} strokeWidth={2} />}
        {running ? t('bt.run.running') : t('bt.run.go')}
      </button>
      {running && (
        <ol className="mt-4 grid gap-2">
          {[0, 1, 2].map((i) => (
            <li key={i} className={clsx('flex items-center gap-2 text-[13px]', i <= stage ? 'text-ink' : 'text-dim')}>
              {i < stage ? <Check size={14} strokeWidth={2} className="text-pos" /> : i === stage ? <Loader2 size={14} className="animate-spin text-accent-text" /> : <i className="mx-[3px] h-2 w-2 rounded-full border border-line-strong" />}
              {t(`bt.run.stage.${i}`)}
            </li>
          ))}
        </ol>
      )}
      <p className="mt-4 text-[12px] leading-relaxed text-dim">{t('bt.run.note')}</p>
    </section>
  )
}
