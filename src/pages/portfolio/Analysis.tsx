/**
 * Portfolio analysis for the paper account (client meeting 10 Dec: demo and portfolio are one).
 * Built from the demo account itself and priced with its own live quotes, so the numbers match
 * the Positions tab exactly.
 */
import { clsx } from 'clsx'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { AlertTriangle, CalendarClock, ChevronRight, Target, TrendingDown, Zap } from 'lucide-react'
import { InfoTip, Segmented } from '../../components/controls'
import { fmtDate } from '../../lib/market'
import { Card, signed, tone, usd } from '../demo/bits'
import type { Account, Ctx } from '../demo/core'
import { attention, summarize, type Flag, type Mkt, type PLeg, type Portfolio, type Summary } from './core'
import { Protect, RiskView } from './RiskViews'

const VIEWS = ['overview', 'risk', 'protect'] as const
type View = (typeof VIEWS)[number]
const FLAG_ICON = { expiring: CalendarClock, assign: AlertTriangle, loss: TrendingDown, earnings: Zap, profit: Target }

/** The demo account as a portfolio: open groups become positions; cash and results are taken as they are. */
export function fromDemo(a: Account, ctx: Ctx): { pf: Portfolio; mkt: Mkt } {
  const realized = a.history.reduce((s, h) => s + (h.kind !== 'open' && h.pnl != null ? h.pnl : 0), 0)
  const pf: Portfolio = {
    v: 1,
    name: 'demo',
    start: a.start,
    cash: a.cash,
    realized,
    snapshots: a.equity,
    positions: a.groups.map((g) => ({
      id: g.id,
      tk: g.tk,
      opened: g.opened.slice(0, 10),
      comm: g.comm,
      note: g.note,
      source: 'manual' as const,
      legs: g.legs.map((l): PLeg => ({ type: l.type, side: l.qty < 0 ? -1 : 1, qty: Math.abs(l.qty), K: l.K, exp: l.exp, price: l.avg })),
    })),
  }
  const mkt: Mkt = {
    spot: ctx.spotOf,
    mid: (tk, l) => ctx.quotes(tk, { type: l.type, K: l.K, exp: l.exp, qty: l.side * l.qty })?.mid ?? null,
  }
  return { pf, mkt }
}

export default function PortfolioTab({ a, ctx, toPositions, toTrade }: { a: Account; ctx: Ctx; toPositions: () => void; toTrade: () => void }) {
  const { t } = useTranslation()
  const [sp, setSp] = useSearchParams()
  const view: View = (VIEWS as readonly string[]).includes(sp.get('view') ?? '') ? (sp.get('view') as View) : 'overview'
  const setView = (v: View) => setSp(v === 'overview' ? { tab: 'portfolio' } : { tab: 'portfolio', view: v }, { replace: true })
  const s = useMemo(() => {
    const { pf, mkt } = fromDemo(a, ctx)
    return summarize(pf, mkt)
  }, [a, ctx])
  const flags = useMemo(() => attention(s), [s])

  if (!s.open.length)
    return (
      <Card className="px-5 py-12 text-center">
        <p className="text-[15px] font-medium">{t('pf.d.emptyT')}</p>
        <p className="mx-auto mt-1.5 max-w-[420px] text-[13.5px] text-mut">{t('pf.d.emptyP')}</p>
        <button type="button" onClick={toTrade} className="mt-4 text-[13.5px] text-accent-text hover:underline">{t('pf.d.emptyCta')}</button>
      </Card>
    )

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      {/* what the whole account behaves like */}
      <dl className="grid grid-cols-2 overflow-hidden rounded-xl border border-line bg-surface md:grid-cols-4 [&>div]:border-b [&>div]:border-r [&>div]:border-line">
        <Stat label={t('pf.k.like')} value={`${s.greeks.spyShares >= 0 ? '' : '−'}${Math.abs(s.greeks.spyShares).toFixed(0)} SPY`} tip={t('pf.k.likeTip')} sub={t(s.greeks.spyShares >= 0 ? 'pf.k.likeUp' : 'pf.k.likeDown')} />
        <Stat label={t('pf.d.theta')} value={signed(s.greeks.theta)} cls={tone(s.greeks.theta)} tip={t('pf.d.thetaTip')} />
        <Stat label={t('pf.d.vega')} value={signed(s.greeks.vega)} tip={t('pf.d.vegaTip')} />
        <Stat label={t('pf.d.atRisk')} value={usd(s.vals.reduce((x, v) => x + v.atRisk, 0), 0)} tip={t('pf.d.atRiskTip')} />
      </dl>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented label={t('demo.tab.portfolio')} value={view} onChange={setView} options={VIEWS.map((v) => ({ value: v, label: t(`pf.tab.${v}`) }))} />
        <p className="text-[12.5px] text-dim">{t('pf.d.note')}</p>
      </div>

      {view === 'overview' && <Overview s={s} flags={flags} toPositions={toPositions} />}
      {view === 'risk' && <RiskView s={s} go={toPositions} />}
      {view === 'protect' && <Protect s={s} />}
    </div>
  )
}

function Overview({ s, flags, toPositions }: { s: Summary; flags: Flag[]; toPositions: () => void }) {
  const { t, i18n } = useTranslation()
  const [by, setBy] = useState<'ticker' | 'strategy' | 'sector'>('ticker')
  const groups = by === 'ticker' ? s.byTicker : by === 'strategy' ? s.byStrategy : s.bySector
  const tot = groups.reduce((a, g) => a + g.v, 0) || 1
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
      <Card className="min-w-0 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="flex items-center gap-1.5 text-[15px] font-medium">{t('pf.o.where')}<InfoTip text={t('pf.o.whereTip')} align="left" /></h3>
          <Segmented label={t('pf.o.where')} value={by} onChange={setBy} options={[{ value: 'ticker', label: t('pf.o.byTicker') }, { value: 'strategy', label: t('pf.o.byStrategy') }, { value: 'sector', label: t('pf.o.bySector') }]} />
        </div>
        <ul className="mt-4 grid gap-2.5">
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
                  <button type="button" onClick={toPositions} className="flex w-full items-start gap-3 border-b border-line px-4 py-3 text-left last:border-b-0 hover:bg-surface-2/60 sm:px-5">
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
    </div>
  )
}

function Stat({ label, value, sub, cls, tip }: { label: string; value: string; sub?: string; cls?: string; tip?: string }) {
  return (
    <div className="-mb-px -mr-px px-4 py-3.5">
      <dt className="flex items-center gap-1.5 text-[12px] text-dim">{label}{tip && <InfoTip text={tip} align="left" />}</dt>
      <dd className={clsx('num mt-1 text-[16.5px] leading-tight', cls)}>{value}</dd>
      {sub && <dd className="mt-0.5 text-[11.5px] text-dim">{sub}</dd>}
    </div>
  )
}
