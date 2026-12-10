import { clsx } from 'clsx'
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { AlertTriangle, CalendarClock, ChevronDown, ChevronRight, Plus, Target, TrendingDown, Zap } from 'lucide-react'
import { btn } from '../../components/ui'
import { InfoTip, Segmented } from '../../components/controls'
import { fmtDate } from '../../lib/market'
import { blank, encodeState, newId, type Leg } from '../calculator/model'
import { Card, LegLine, MiniPayoff, signed, tone, usd } from '../demo/bits'
import { attention, journal, strategyOf, summarize, toO, type Flag, type Portfolio as PF, type Summary, type Val } from './core'
import { ADD_KEY, usePortfolio } from './store'
import { AskButton } from '../../components/Assistant'
import { Protect, RiskView } from './RiskViews'

const TABS = ['overview', 'positions', 'risk', 'protect', 'journal'] as const
type Tab = (typeof TABS)[number]
type Store = ReturnType<typeof usePortfolio>

export default function Portfolio() {
  const { t } = useTranslation()
  const st = usePortfolio()
  const s = useMemo(() => summarize(st.pf), [st.pf])
  const [sp, setSp] = useSearchParams()
  const tab: Tab = (TABS as readonly string[]).includes(sp.get('tab') ?? '') ? (sp.get('tab') as Tab) : 'overview'
  const [focus, setFocus] = useState<string | null>(null)
  const go = (x: Tab, pid?: string) => {
    setSp(x === 'overview' ? {} : { tab: x }, { replace: true })
    setFocus(pid ?? null)
    window.scrollTo({ top: 0 })
  }
  const flags = useMemo(() => attention(s), [s])
  const count: Partial<Record<Tab, number>> = { positions: s.open.length }

  return (
    <div className="wrap pb-24 pt-5 sm:pt-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-semibold leading-none sm:text-[30px]">{t('pf.title')}</h1>
          <p className="mt-2 text-[13.5px] text-mut">{t('pf.subtitle')}</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-md border border-line px-2.5 py-1.5 text-[12px] text-dim max-sm:hidden">{t('calc.sample')}</span>
          <AskButton q="pfRisk" />
          <Link to="/calculator" className={btn('primary', 'sm')}><Plus size={14} strokeWidth={2} /> {t('pf.add')}</Link>
        </div>
      </div>

      <Incoming st={st} />

      {/* headline numbers */}
      <dl className="mt-5 grid grid-cols-2 overflow-hidden rounded-xl border border-line bg-surface md:grid-cols-3 lg:grid-cols-[1.4fr_repeat(5,minmax(0,1fr))] [&>div]:border-b [&>div]:border-r [&>div]:border-line">
        <Stat big label={t('pf.k.nlv')} value={usd(s.nlv)} sub={t('pf.k.since', { v: usd(st.pf.start, 0), p: `${s.nlv >= st.pf.start ? '+' : '−'}${Math.abs((s.nlv / st.pf.start - 1) * 100).toFixed(1)}%` })} />
        <Stat label={t('pf.k.today')} value={signed(s.today)} cls={tone(s.today)} />
        <Stat label={t('pf.k.open')} value={signed(s.unrealized)} cls={tone(s.unrealized)} tip={t('pf.k.openTip')} />
        <Stat label={t('pf.k.realized')} value={signed(s.realized)} cls={tone(s.realized)} tip={t('pf.k.realizedTip')} />
        <Stat label={t('pf.k.cash')} value={usd(s.cash)} />
        <Stat wide label={t('pf.k.like')} value={`${s.greeks.spyShares >= 0 ? '' : '−'}${Math.abs(s.greeks.spyShares).toFixed(0)} SPY`} tip={t('pf.k.likeTip')} sub={t(s.greeks.spyShares >= 0 ? 'pf.k.likeUp' : 'pf.k.likeDown')} />
      </dl>

      <nav aria-label={t('pf.title')} className="sticky top-12 z-20 -mx-5 mt-5 border-b border-line bg-bg/92 px-5 backdrop-blur-md md:top-14">
        <div className="flex gap-1 overflow-x-auto">
          {TABS.map((x) => (
            <button key={x} type="button" onClick={() => go(x)} aria-current={tab === x ? 'page' : undefined} className={clsx('relative flex h-11 shrink-0 items-center gap-1.5 px-3 text-[14px] transition-colors', tab === x ? 'text-ink' : 'text-mut hover:text-ink')}>
              {t(`pf.tab.${x}`)}
              {!!count[x] && <span className="num rounded bg-surface-2 px-1.5 text-[11px] text-mut">{count[x]}</span>}
              {tab === x && <i className="absolute inset-x-2 -bottom-px h-0.5 rounded bg-accent" />}
            </button>
          ))}
        </div>
      </nav>

      <div className="mt-5">
        {tab === 'overview' && <Overview s={s} pf={st.pf} flags={flags} go={go} />}
        {tab === 'positions' && <Positions s={s} st={st} focus={focus} go={go} />}
        {tab === 'risk' && <RiskView s={s} go={go} />}
        {tab === 'protect' && <Protect s={s} />}
        {tab === 'journal' && <Journal pf={st.pf} />}
      </div>

      <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <p className="max-w-[760px] text-[12px] leading-relaxed text-dim">{t('pf.footer')}</p>
        <button type="button" onClick={st.reset} className="text-[12.5px] text-dim hover:text-ink">{t('pf.resetSample')}</button>
      </div>
    </div>
  )
}

function Stat({ label, value, sub, cls, tip, big, wide }: { label: string; value: string; sub?: string; cls?: string; tip?: string; big?: boolean; wide?: boolean }) {
  return (
    <div className={clsx('-mb-px -mr-px px-4 py-3.5', big && 'col-span-2 md:col-span-1', wide && 'max-md:col-span-2')}>
      <dt className="flex items-center gap-1.5 text-[12px] text-dim">{label}{tip && <InfoTip text={tip} align="left" />}</dt>
      <dd className={clsx('num mt-1 leading-tight', big ? 'text-[24px]' : 'text-[16.5px]', cls)}>{value}</dd>
      {sub && <dd className="mt-0.5 text-[11.5px] text-dim">{sub}</dd>}
    </div>
  )
}

/* a trade sent from the calculator waits here for one confirmation */
function Incoming({ st }: { st: Store }) {
  const { t } = useTranslation()
  const [x, setX] = useState<{ tk: string; legs: PF['positions'][number]['legs'] } | null>(null)
  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem(ADD_KEY) || 'null')
      if (v?.tk && v.legs?.length) setX(v)
    } catch {
      /* ignore */
    }
  }, [])
  if (!x) return null
  const done = () => (localStorage.removeItem(ADD_KEY), setX(null))
  return (
    <Card className="fade-in mt-5 border-accent/50 bg-accent-soft/50 p-4 sm:p-5">
      <p className="text-[15px] font-medium">{t('pf.incoming', { tk: x.tk, name: t(`demo.names.${strategyOf({ id: '', tk: x.tk, opened: '', legs: x.legs, comm: 0, note: '', source: 'calculator' })}`) })}</p>
      <div className="mt-2 grid gap-1 text-[13.5px]">{x.legs.map((l, i) => <LegLine key={i} l={toO(l)} px={l.type === 'S' ? `$${l.price.toFixed(2)}` : `$${l.price.toFixed(2)}`} />)}</div>
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={() => (st.add(x.tk, x.legs), done())} className={btn('primary', 'md')}>{t('pf.incomingYes')}</button>
        <button type="button" onClick={done} className={btn('secondary', 'md')}>{t('pf.incomingNo')}</button>
      </div>
    </Card>
  )
}

/* ── overview ── */
const FLAG_ICON = { expiring: CalendarClock, assign: AlertTriangle, loss: TrendingDown, earnings: Zap, profit: Target }
function Overview({ s, pf, flags, go }: { s: Summary; pf: PF; flags: Flag[]; go: (x: Tab, pid?: string) => void }) {
  const { t, i18n } = useTranslation()
  const [by, setBy] = useState<'ticker' | 'strategy' | 'sector'>('ticker')
  const [range, setRange] = useState<'1m' | '3m' | 'all'>('3m')
  const groups = by === 'ticker' ? s.byTicker : by === 'strategy' ? s.byStrategy : s.bySector
  const tot = groups.reduce((a, g) => a + g.v, 0) || 1
  const snaps = pf.snapshots.slice(range === '1m' ? -31 : range === '3m' ? -92 : 0)
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
      <Card className="min-w-0 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-[15px] font-medium">{t('pf.o.curve')}</h3>
          <Segmented label={t('pf.o.curve')} value={range} onChange={setRange} options={[{ value: '1m', label: t('pf.o.r1m') }, { value: '3m', label: t('pf.o.r3m') }, { value: 'all', label: t('pf.o.rAll') }]} />
        </div>
        <EquityChart pts={snaps} start={pf.start} lang={i18n.language} />
      </Card>

      <Card className="min-w-0">
        <h3 className="flex items-center justify-between gap-3 border-b border-line px-4 py-3.5 text-[15px] font-medium sm:px-5">
          {t('pf.o.attention')}
          <span className="num rounded bg-surface-2 px-1.5 text-[12px] text-mut">{flags.length}</span>
        </h3>
        {flags.length ? (
          <ul>
            {flags.slice(0, 7).map((f, i) => {
              const Icon = FLAG_ICON[f.k]
              const p = { ...f.p, ...(f.k === 'earnings' ? { d: fmtDate(String(f.p.d), i18n.language) } : {}) }
              return (
                <li key={i}>
                  <button type="button" onClick={() => go('positions', f.id)} className="flex w-full items-start gap-3 border-b border-line px-4 py-3 text-left last:border-b-0 hover:bg-surface-2/60 sm:px-5">
                    <Icon size={16} strokeWidth={1.75} className={clsx('mt-0.5 shrink-0', f.k === 'profit' ? 'text-pos' : f.k === 'loss' || f.k === 'assign' ? 'text-neg' : 'text-accent-text')} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13.5px]"><span className="font-semibold">{f.tk}</span> · {t(`demo.names.${f.strategy}`)}</span>
                      <span className="block text-[12.5px] leading-snug text-mut">{t(`pf.flag.${f.k}`, p)}</span>
                    </span>
                    <ChevronRight size={15} className="mt-1 shrink-0 text-dim" />
                  </button>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="px-5 py-8 text-center text-[13.5px] text-dim">{t('pf.o.allGood')}</p>
        )}
      </Card>

      <Card className="min-w-0 p-4 sm:p-5 lg:col-span-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="flex items-center gap-1.5 text-[15px] font-medium">{t('pf.o.where')}<InfoTip text={t('pf.o.whereTip')} align="left" /></h3>
          <Segmented label={t('pf.o.where')} value={by} onChange={setBy} options={[{ value: 'ticker', label: t('pf.o.byTicker') }, { value: 'strategy', label: t('pf.o.byStrategy') }, { value: 'sector', label: t('pf.o.bySector') }]} />
        </div>
        <ul className="mt-4 grid gap-2.5 md:grid-cols-2 md:gap-x-8">
          {groups.map((g) => (
            <li key={g.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3">
              <span className="truncate text-[13.5px]">{by === 'ticker' ? g.key : by === 'strategy' ? t(`demo.names.${g.key}`) : t(`pf.sector.${g.key}`)}</span>
              <span className="num text-[12.5px] text-mut">{usd(g.v, 0)} · {Math.round((g.v / tot) * 100)}%</span>
              <span className="col-span-2 mt-1 h-1.5 overflow-hidden rounded-full bg-surface-2">
                <i className="block h-full rounded-full bg-accent" style={{ width: `${(g.v / tot) * 100}%` }} />
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  )
}

function EquityChart({ pts, start, lang }: { pts: { d: string; v: number }[]; start: number; lang: string }) {
  const [hi, setHi] = useState<number | null>(null)
  const W = 720
  const H = 220
  if (pts.length < 2) return null
  const vs = pts.map((p) => p.v)
  const top = Math.max(...vs, start)
  const bot = Math.min(...vs, start)
  const pad = (top - bot) * 0.08 || 1
  const sx = (i: number) => (W * i) / (pts.length - 1)
  const sy = (v: number) => 8 + ((H - 16) * (top + pad - v)) / (top - bot + 2 * pad)
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${sx(i).toFixed(1)} ${sy(p.v).toFixed(1)}`).join('')
  const up = vs[vs.length - 1] >= vs[0]
  const h = hi != null ? pts[hi] : pts[pts.length - 1]
  const chg = h.v - pts[0].v
  return (
    <div>
      <div className="mt-3 flex items-baseline gap-3">
        <span className="num text-[20px]">{usd(h.v)}</span>
        <span className={clsx('num text-[13px]', tone(chg))}>{signed(chg)}</span>
        <span className="text-[12px] text-dim">{fmtDate(h.d, lang, true)}</span>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className="mt-2 block h-[200px] w-full touch-none sm:h-[220px]"
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          setHi(Math.max(0, Math.min(pts.length - 1, Math.round(((e.clientX - r.left) / r.width) * (pts.length - 1)))))
        }}
        onPointerLeave={() => setHi(null)}
        role="img"
        aria-label={usd(h.v)}
      >
        <line x1="0" x2={W} y1={sy(start)} y2={sy(start)} stroke="var(--line-strong)" strokeDasharray="3 4" vectorEffect="non-scaling-stroke" />
        <path d={`${d}L${W} ${H}L0 ${H}Z`} fill={up ? 'var(--pos)' : 'var(--neg)'} fillOpacity=".07" />
        <path d={d} fill="none" stroke={up ? 'var(--pos)' : 'var(--neg)'} strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        {hi != null && <line x1={sx(hi)} x2={sx(hi)} y1="0" y2={H} stroke="var(--mut)" strokeOpacity=".5" vectorEffect="non-scaling-stroke" />}
      </svg>
    </div>
  )
}

/* ── positions ── */
function toCalc(v: Val) {
  const legs: Leg[] = v.p.legs.map((l) => ({ id: newId(), side: l.side, type: l.type, K: l.K, qty: l.qty, exp: l.exp, manual: true, prem: l.price }))
  return `/calculator#s=${encodeState({ ...blank(), tk: v.tk, legs })}`
}
function Positions({ s, st, focus, go }: { s: Summary; st: Store; focus: string | null; go: (x: Tab) => void }) {
  const { t } = useTranslation()
  if (!s.vals.length)
    return (
      <div className="rounded-xl border border-dashed border-line-strong px-5 py-12 text-center">
        <p className="mx-auto max-w-[420px] text-[14.5px] text-mut">{t('pf.p.empty')}</p>
        <Link to="/calculator" className={btn('primary', 'md', 'mt-4')}>{t('pf.add')}</Link>
      </div>
    )
  return (
    <div className="grid gap-3">
      <div className="hidden grid-cols-[minmax(0,2.2fr)_minmax(0,0.8fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.1fr)_minmax(0,1fr)_20px] gap-x-4 px-5 text-[11.5px] text-dim md:grid">
        <span>{t('pf.p.col.pos')}</span>
        <span>{t('pf.p.col.left')}</span>
        <span className="text-right">{t('pf.p.col.cost')}</span>
        <span className="text-right">{t('pf.p.col.now')}</span>
        <span className="text-right">{t('pf.p.col.result')}</span>
        <span className="text-right">{t('pf.p.col.risk')}</span>
        <span />
      </div>
      {s.vals.map((v) => <Row key={v.p.id} v={v} st={st} open0={focus === v.p.id} />)}
      {s.closed.length > 0 && (
        <button type="button" onClick={() => go('journal')} className="mt-2 text-left text-[13px] text-accent-text hover:underline">{t('pf.p.closedLink', { n: s.closed.length })}</button>
      )}
    </div>
  )
}

function Row({ v, st, open0 }: { v: Val; st: Store; open0: boolean }) {
  const { t, i18n } = useTranslation()
  const [open, setOpen] = useState(open0)
  const [closing, setClosing] = useState(false)
  const proceeds = v.mv - v.p.legs.reduce((a, l) => a + (l.type === 'S' ? 0 : l.qty * 0.65), 0)
  const final = v.pnl - v.p.legs.reduce((a, l) => a + (l.type === 'S' ? 0 : l.qty * 0.65), 0)
  return (
    <Card className={clsx(open0 && 'border-accent/60')}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="grid w-full grid-cols-[minmax(0,1fr)_auto_20px] items-center gap-x-3 px-4 py-3.5 text-left md:grid-cols-[minmax(0,2.2fr)_minmax(0,0.8fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.1fr)_minmax(0,1fr)_20px] md:gap-x-4 md:px-5">
        <span className="min-w-0">
          <span className="flex items-baseline gap-2"><span className="font-semibold">{v.tk}</span><span className="truncate text-[14px]">{t(`demo.names.${v.strategy}`)}</span></span>
          <span className="block text-[12px] text-dim md:hidden">{v.dte != null ? t('pf.p.daysLeft', { n: v.dte }) : t('pf.p.noExp')}</span>
        </span>
        <span className={clsx('hidden text-[13px] md:block', v.dte != null && v.dte <= 7 ? 'text-accent-text' : 'text-mut')}>{v.dte != null ? t('pf.p.daysLeft', { n: v.dte }) : '—'}</span>
        <span className="num hidden text-right text-[13px] text-mut md:block">{v.cost >= 0 ? usd(v.cost, 0) : `${usd(-v.cost, 0)} ${t('pf.p.cr')}`}</span>
        <span className="num hidden text-right text-[13px] md:block">{signed(v.mv, 0)}</span>
        <span className="text-right">
          <span className={clsx('num block text-[15px]', tone(v.pnl))}>{signed(v.pnl, 0)}</span>
          {v.pnlPct != null && <span className={clsx('num block text-[11.5px]', tone(v.pnl))}>{`${v.pnl >= 0 ? '+' : '−'}${Math.abs(v.pnlPct * 100).toFixed(0)}%`}</span>}
        </span>
        <span className="num hidden text-right text-[13px] text-neg md:block">{isFinite(v.maxLoss) ? usd(v.maxLoss, 0) : '∞'}</span>
        <ChevronDown size={16} className={clsx('text-dim transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="border-t border-line">
          <div className="grid gap-4 px-4 py-4 sm:px-5 md:grid-cols-2">
            <div>
              <div className="grid gap-1.5 text-[13.5px]">
                {v.p.legs.map((l, i) => <LegLine key={i} l={toO(l)} px={<>{l.price.toFixed(2)} → {v.marks[i].mark.toFixed(2)}</>} />)}
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-[12.5px]">
                <div><dt className="text-dim">{t('pf.p.openedOn')}</dt><dd>{fmtDate(v.p.opened, i18n.language, true)}</dd></div>
                <div><dt className="text-dim">{t('pf.p.price', { tk: v.tk })}</dt><dd className="num">${v.S.toFixed(2)}</dd></div>
                <div><dt className="text-dim">{t('demo.maxLoss')}</dt><dd className="num text-neg">{isFinite(v.maxLoss) ? usd(v.maxLoss, 0) : '∞'}</dd></div>
                <div><dt className="text-dim">{t('demo.maxProfit')}</dt><dd className="num text-pos">{isFinite(v.maxProfit) ? usd(v.maxProfit, 0) : t('calc.stats.unlimited')}</dd></div>
                <div><dt className="flex items-center gap-1 text-dim">{t('pf.p.theta')}<InfoTip text={t('pf.p.thetaTip')} align="left" /></dt><dd className={clsx('num', tone(v.greeks.theta))}>{signed(v.greeks.theta)}</dd></div>
                <div><dt className="text-dim">{t('pf.p.todayCh')}</dt><dd className={clsx('num', tone(v.today))}>{signed(v.today)}</dd></div>
              </dl>
              {v.p.note && <p className="mt-3 border-l-2 border-line-strong pl-3 text-[13px] italic text-mut">{v.p.note}</p>}
            </div>
            <div className="rounded-lg border border-line p-2">
              <MiniPayoff legs={v.p.legs.map(toO)} cost={v.cost + v.p.comm} spot={v.S} />
              <p className="px-1 pt-1 text-[11.5px] text-dim">{t('demo.pos.chart')}</p>
            </div>
          </div>
          <div className="border-t border-line px-4 py-3.5 sm:px-5">
            {!closing ? (
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => setClosing(true)} className={btn('primary', 'md')}>{t('pf.p.close')}</button>
                <Link to={toCalc(v)} className={btn('secondary', 'md')}>{t('demo.pos.calc')}</Link>
                {v.p.source !== 'sample' && <button type="button" onClick={() => st.remove(v.p.id)} className={btn('ghost', 'md')}>{t('pf.p.remove')}</button>}
              </div>
            ) : (
              <div className="fade-in grid gap-3 rounded-lg border border-accent/50 bg-accent-soft/50 p-3.5">
                <p className="text-[14px] leading-snug">
                  {proceeds >= 0 ? t('demo.pos.getBack', { v: usd(proceeds) }) : t('demo.pos.payToClose', { v: usd(-proceeds) })}{' '}
                  <span className={tone(final)}>{t('demo.pos.result', { v: signed(final) })}</span>
                </p>
                <p className="text-[12px] text-dim">{t('pf.p.closeNote')}</p>
                <div className="flex gap-2">
                  <button type="button" onClick={() => st.close(v.p.id)} className={btn('primary', 'md', 'flex-1')}>{t('pf.p.closeYes')}</button>
                  <button type="button" onClick={() => setClosing(false)} className={btn('secondary', 'md')}>{t('demo.cancel')}</button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </Card>
  )
}

/* ── journal ── */
function Journal({ pf }: { pf: PF }) {
  const { t, i18n } = useTranslation()
  const j = useMemo(() => journal(pf), [pf])
  if (!j.n) return <p className="rounded-xl border border-dashed border-line-strong px-5 py-12 text-center text-[14.5px] text-mut">{t('pf.j.empty')}</p>
  const mx = Math.max(1, ...j.monthly.map(([, v]) => Math.abs(v)))
  return (
    <div className="grid gap-5">
      <dl className="grid grid-cols-2 overflow-hidden rounded-xl border border-line bg-surface md:grid-cols-3 lg:grid-cols-6 [&>div]:border-b [&>div]:border-r [&>div]:border-line">
        <Stat label={t('pf.j.net')} value={signed(j.net, 0)} cls={tone(j.net)} />
        <Stat label={t('demo.res.trades')} value={String(j.n)} />
        <Stat label={t('demo.res.winRate')} value={j.winRate != null ? `${Math.round(j.winRate * 100)}%` : '—'} />
        <Stat label={t('demo.res.avgWin')} value={j.avgWin != null ? signed(j.avgWin, 0) : '—'} cls="text-pos" />
        <Stat label={t('demo.res.avgLoss')} value={j.avgLoss != null ? signed(j.avgLoss, 0) : '—'} cls="text-neg" />
        <Stat label={t('pf.j.hold')} value={j.avgHold != null ? t('pf.j.days', { n: Math.round(j.avgHold) }) : '—'} />
      </dl>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-2">
        <Card className="p-4 sm:p-5">
          <h3 className="text-[15px] font-medium">{t('pf.j.monthly')}</h3>
          <ul className="mt-4 grid gap-2">
            {j.monthly.map(([m, v]) => (
              <li key={m} className="grid grid-cols-[64px_minmax(0,1fr)_76px] items-center gap-3 text-[12.5px]">
                <span className="text-mut">{fmtDate(m + '-01', i18n.language).split(' ').slice(1).join(' ') || m}</span>
                <span className="relative h-4">
                  <i className="absolute left-1/2 top-0 h-full w-px bg-line-strong" />
                  <i className={clsx('absolute top-0.5 h-3 rounded-sm', v >= 0 ? 'left-1/2 bg-pos/70' : 'right-1/2 bg-neg/70')} style={{ width: `${(Math.abs(v) / mx) * 50}%` }} />
                </span>
                <span className={clsx('num text-right', tone(v))}>{signed(v, 0)}</span>
              </li>
            ))}
          </ul>
        </Card>
        <Card className="min-w-0">
          <h3 className="border-b border-line px-4 py-3.5 text-[15px] font-medium sm:px-5">{t('pf.j.byStrategy')}</h3>
          <table className="w-full text-[13px]">
            <thead>
              <tr className="text-left text-[11.5px] text-dim">
                <th className="px-4 py-2 font-normal sm:px-5">{t('pf.j.strategy')}</th>
                <th className="py-2 text-right font-normal">{t('pf.j.tradesWins')}</th>
                <th className="px-4 py-2 text-right font-normal sm:px-5">{t('pf.j.result')}</th>
              </tr>
            </thead>
            <tbody>
              {j.byStrategy.map((x) => (
                <tr key={x.strategy} className="border-t border-line">
                  <td className="px-4 py-2.5 sm:px-5">{t(`demo.names.${x.strategy}`)}</td>
                  <td className="num py-2.5 text-right text-mut">{x.wins}/{x.n}</td>
                  <td className={clsx('num px-4 py-2.5 text-right sm:px-5', tone(x.pnl))}>{signed(x.pnl, 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>
      <Card>
        <h3 className="border-b border-line px-4 py-3.5 text-[15px] font-medium sm:px-5">{t('pf.j.trades')}</h3>
        <ul>
          {j.done.map((x) => (
            <li key={x.p.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 border-b border-line px-4 py-3 last:border-b-0 sm:px-5">
              <span className="min-w-0">
                <span className="block truncate text-[14px]"><span className="font-semibold">{x.p.tk}</span> {t(`demo.names.${x.strategy}`)}</span>
                <span className="block text-[12px] text-dim">{fmtDate(x.p.opened, i18n.language)} → {fmtDate(x.p.closed!, i18n.language)} · {t('pf.j.days', { n: x.hold })}</span>
                {x.p.note && <span className="mt-1 block text-[12.5px] italic text-mut">“{x.p.note}”</span>}
              </span>
              <span className={clsx('num text-[15px]', tone(x.pnl))}>{signed(x.pnl, 0)}</span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  )
}

