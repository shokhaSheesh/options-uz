import { clsx } from 'clsx'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, Check, CircleCheck, Clock, X } from 'lucide-react'
import { btn } from '../../components/ui'
import { InfoTip } from '../../components/controls'
import { START_OPTIONS, equity, groupCost, groupValue, nyParts, totalReserve, type Account } from './core'
import { useDemo } from './live'
import { signed, tone, usd } from './bits'
import Trade from './Trade'
import { AskButton } from '../../components/Assistant'
import { Orders, Positions, Results, Settings } from './Book'
import PortfolioTab from '../portfolio/Analysis'

const TABS = ['trade', 'positions', 'portfolio', 'orders', 'results', 'settings'] as const
type Tab = (typeof TABS)[number]

export default function Demo() {
  const d = useDemo()
  return d.acct ? <Workspace d={d} /> : <Setup onCreate={d.create} />
}

function Setup({ onCreate }: { onCreate: (v: number) => void }) {
  const { t } = useTranslation()
  const [bal, setBal] = useState(10000)
  return (
    <div className="wrap pb-20 pt-8 sm:pt-12">
      <div className="grid gap-10 lg:grid-cols-12 lg:gap-8">
        <div className="lg:col-span-7">
          <p className="text-[13px] text-dim">{t('nav.items.demo.t')}</p>
          <h1 className="display mt-3 text-[34px] leading-[1.06] sm:text-[48px]">{t('demo.setup.title')}</h1>
          <p className="mt-4 max-w-[560px] text-[16px] leading-relaxed text-mut">{t('demo.setup.lead')}</p>
          <div className="mt-8">
            <p className="text-[13.5px] font-medium">{t('demo.setup.pick')}</p>
            <div role="radiogroup" aria-label={t('demo.setup.pick')} className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
              {START_OPTIONS.map((v) => (
                <button key={v} type="button" role="radio" aria-checked={bal === v} onClick={() => setBal(v)} className={clsx('num h-12 rounded-lg border text-[16px] transition-colors', bal === v ? 'border-accent bg-accent-soft' : 'border-line bg-surface hover:border-line-strong')}>
                  {usd(v, 0)}
                </button>
              ))}
            </div>
            <p className="mt-3 text-[13px] text-dim">{t('demo.setup.tip')}</p>
            <button type="button" onClick={() => onCreate(bal)} className={btn('primary', 'lg', 'mt-6 w-full sm:w-auto')}>
              {t('demo.setup.go', { v: usd(bal, 0) })} <ArrowRight size={16} strokeWidth={2} />
            </button>
          </div>
        </div>
        <aside className="lg:col-span-5">
          <div className="rounded-xl border border-line bg-surface p-5">
            <h2 className="text-[15.5px] font-medium">{t('demo.rules.title')}</h2>
            <ul className="mt-3 grid gap-3.5">
              {(t('demo.rules.items', { returnObjects: true }) as { t: string; d: string }[]).map((r, i) => (
                <li key={i} className="flex gap-3">
                  <Check size={16} strokeWidth={2.25} className="mt-0.5 shrink-0 text-accent-text" />
                  <span>
                    <span className="block text-[14px] font-medium">{r.t}</span>
                    <span className="block text-[13px] leading-relaxed text-mut">{r.d}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  )
}

function Workspace({ d }: { d: ReturnType<typeof useDemo> }) {
  const { t } = useTranslation()
  const a = d.acct as Account
  const [sp, setSp] = useSearchParams()
  const tab: Tab = (TABS as readonly string[]).includes(sp.get('tab') ?? '') ? (sp.get('tab') as Tab) : 'trade'
  const go = (x: Tab) => (setSp(x === 'trade' ? {} : { tab: x }, { replace: true }), window.scrollTo({ top: 0 }))

  const eq = equity(a, d.ctx)
  const held = totalReserve(a, d.ctx.spotOf)
  const prev = a.equity.filter((e) => e.d < nyParts().date).pop()
  const day = eq - (prev ? prev.v : a.start)
  let openPl = 0
  for (const g of a.groups) openPl += (groupValue(g, d.ctx) ?? groupCost(g)) - groupCost(g) - g.comm
  const tot = eq - a.start
  const waiting = a.orders.filter((o) => o.status === 'open').length
  const p = nyParts(new Date(d.now))
  const count: Partial<Record<Tab, number>> = { positions: a.groups.length, orders: waiting }

  return (
    <div className="wrap pb-24 pt-5 sm:pt-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-semibold leading-none sm:text-[30px]">{t('demo.title')}</h1>
          <p className="mt-2 text-[13.5px] text-mut">{t('demo.subtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[12px]">
          <span className="flex items-center gap-1.5 rounded-md border border-line px-2.5 py-1.5 text-mut">
            <i className={clsx('h-1.5 w-1.5 rounded-full', d.open ? 'bg-pos' : 'bg-dim')} />
            {d.open ? t('demo.mOpen') : t('demo.mClosed')} · NY {String(p.h).padStart(2, '0')}:{String(p.m).padStart(2, '0')}
            <InfoTip text={d.open ? t('demo.mOpenTip') : t('demo.mClosedTip')} align="right" />
          </span>
          <span className="rounded-md border border-line px-2.5 py-1.5 text-dim">{t('calc.sample')}</span>
          <AskButton q={a.groups.length ? 'demoHold' : 'demoStart'} />
        </div>
      </div>

      {/* account */}
      <dl className="mt-5 grid grid-cols-2 overflow-hidden rounded-xl border border-line bg-surface md:grid-cols-3 lg:grid-cols-[1.4fr_repeat(5,minmax(0,1fr))] [&>div]:border-line [&>div]:border-b [&>div]:border-r">
        <Stat big label={t('demo.acct.value')} value={usd(eq)} sub={t('demo.acct.started', { v: usd(a.start, 0) })} />
        <Stat label={t('demo.acct.total')} value={signed(tot)} cls={tone(tot)} sub={`${tot >= 0 ? '+' : '−'}${Math.abs((tot / a.start) * 100).toFixed(2)}%`} />
        <Stat label={t('demo.acct.today')} value={signed(day)} cls={tone(day)} />
        <Stat label={t('demo.acct.open')} value={signed(openPl)} cls={tone(openPl)} tip={t('demo.acct.openTip')} />
        <Stat label={t('demo.acct.cash')} value={usd(a.cash)} />
        <Stat wide label={t('demo.acct.bp')} value={usd(a.cash - held)} tip={t('demo.acct.bpTip', { v: usd(held) })} cls={a.cash - held < 0 ? 'text-neg' : ''} />
      </dl>

      {/* tabs */}
      <nav aria-label={t('demo.title')} className="sticky top-12 z-20 -mx-5 mt-5 border-b border-line bg-bg/92 px-5 backdrop-blur-md md:top-14">
        <div className="flex gap-1 overflow-x-auto">
          {TABS.map((x) => (
            <button key={x} type="button" onClick={() => go(x)} aria-current={tab === x ? 'page' : undefined} className={clsx('relative flex h-11 shrink-0 items-center gap-1.5 px-3 text-[14px] transition-colors', tab === x ? 'text-ink' : 'text-mut hover:text-ink')}>
              {t(`demo.tab.${x}`)}
              {!!count[x] && <span className="num rounded bg-surface-2 px-1.5 text-[11px] text-mut">{count[x]}</span>}
              {tab === x && <i className="absolute inset-x-2 -bottom-px h-0.5 rounded bg-accent" />}
            </button>
          ))}
        </div>
      </nav>

      <div className="mt-5">
        {tab === 'trade' && <Trade d={d} first={!a.history.length && !a.groups.length} />}
        {tab === 'positions' && <Positions d={d} toTrade={() => go('trade')} />}
        {tab === 'portfolio' && <PortfolioTab a={a} ctx={d.ctx} toPositions={() => go('positions')} toTrade={() => go('trade')} />}
        {tab === 'orders' && <Orders d={d} />}
        {tab === 'results' && <Results d={d} />}
        {tab === 'settings' && <Settings d={d} />}
      </div>

      <p className="mt-10 max-w-[760px] text-[12px] leading-relaxed text-dim">{t('demo.footer')}</p>

      {/* toast */}
      {d.ev && (
        <div role="status" className="fade-in fixed inset-x-4 bottom-[calc(72px+env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-[420px] items-start gap-3 rounded-xl border border-line-strong bg-surface px-4 py-3 shadow-xl md:bottom-6 md:left-auto md:right-6 md:mx-0">
          {d.ev.k === 'queued' ? <Clock size={18} className="mt-0.5 text-accent-text" /> : d.ev.k === 'cancelled' ? <X size={18} className="mt-0.5 text-dim" /> : <CircleCheck size={18} className="mt-0.5 text-pos" />}
          <span className="min-w-0 flex-1 text-[13.5px]">
            <span className="block font-medium">{t(`demo.ev.${d.ev.k}`)}</span>
            <span className="block text-mut">
              {d.ev.tk} · {t(`demo.names.${d.ev.label}`)}
              {d.ev.v != null && d.ev.k === 'closed' && <> · <span className={tone(d.ev.v)}>{signed(d.ev.v)}</span></>}
              {d.ev.v != null && d.ev.k !== 'closed' && <> · ${Math.abs(d.ev.v).toFixed(2)}</>}
            </span>
          </span>
          {(d.ev.k === 'filled' || d.ev.k === 'limitFilled') && tab !== 'positions' && (
            <button type="button" onClick={() => go('positions')} className="shrink-0 text-[13px] text-accent-text hover:underline">{t('demo.ev.see')}</button>
          )}
        </div>
      )}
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
