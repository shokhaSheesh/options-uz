import { clsx } from 'clsx'
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Check, Search } from 'lucide-react'
import { Segmented } from '../../components/controls'
import { Tag, btn } from '../../components/ui'
import { fmtDate } from '../../lib/market'
import { MiniPayoff } from '../demo/bits'
import type { Account } from '../demo/core'
import { RULES, TODAY, addDays, diffDays, feed, getTrader, ranking, traders, type FeedItem, type Sort, type Trader } from './data'
import { Avatar, Curve, FollowBtn, Spark, legsText, moneyS, pctS, toneOf, useFollow, useWhen } from './parts'

type Tab = 'rank' | 'feed' | 'me'
const TABS: Tab[] = ['rank', 'feed', 'me']

export default function Journal() {
  const { t } = useTranslation()
  const [sp, setSp] = useSearchParams()
  const tab: Tab = sp.get('tab') === 'feed' ? 'feed' : sp.get('tab') === 'me' ? 'me' : 'rank'
  const go = (x: Tab) => setSp(x === 'rank' ? {} : { tab: x }, { replace: true })
  return (
    <div className="wrap pb-24 pt-5 sm:pt-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-semibold leading-none sm:text-[30px]">{t('jr.title')}</h1>
          <p className="mt-2 max-w-[640px] text-[13.5px] text-mut">{t('jr.subtitle')}</p>
        </div>
        <span className="rounded-md border border-line px-2.5 py-1.5 text-[12px] text-dim">{t('bt.sample')}</span>
      </div>

      <nav aria-label={t('jr.title')} className="sticky top-12 z-20 -mx-5 mt-5 border-b border-line bg-bg/92 px-5 backdrop-blur-md md:top-14">
        <div className="flex gap-1">
          {TABS.map((x) => (
            <button key={x} type="button" onClick={() => go(x)} aria-current={tab === x ? 'page' : undefined} className={clsx('relative flex h-11 items-center justify-center px-3 text-[14px] transition-colors max-sm:flex-1', tab === x ? 'text-ink' : 'text-mut hover:text-ink')}>
              {t(`jr.tab.${x}`)}
              {tab === x && <i className="absolute inset-x-2 -bottom-px h-0.5 rounded bg-accent" />}
            </button>
          ))}
        </div>
      </nav>

      <div className="mt-6">{tab === 'rank' ? <Ranking /> : tab === 'feed' ? <Feed onFind={() => go('rank')} /> : <Me />}</div>
    </div>
  )
}

/* ─────────────── ranking ─────────────── */

function Ranking() {
  const { t } = useTranslation()
  const [sort, setSort] = useState<Sort>('ret')
  const [q, setQ] = useState('')
  const fol = useFollow()
  const { rows, newcomers } = useMemo(() => ranking(sort, q), [sort, q])
  const top = rows.slice(0, 3)
  const rest = rows.slice(3)
  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="flex items-center gap-2">
          <span className="text-[12.5px] text-mut">{t('jr.sortBy')}</span>
          <Segmented label={t('jr.sortBy')} value={sort} onChange={setSort} options={(['ret', 'steady', 'trades'] as Sort[]).map((s) => ({ value: s, label: t(`jr.sort.${s}`), title: t(`jr.sortTip.${s}`) }))} />
        </div>
        <label className="flex h-9 min-w-0 items-center gap-2 rounded-lg border border-line bg-bg px-3 focus-within:border-mut max-sm:basis-full sm:w-[260px]">
          <Search size={14} strokeWidth={1.75} className="flex-none text-dim" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('jr.searchPh')} aria-label={t('jr.searchPh')} className="min-w-0 flex-1 bg-transparent text-[13.5px] outline-none placeholder:text-dim" />
        </label>
        <span className="text-[13px] text-mut sm:ml-auto">{t('jr.inRank', { n: rows.length })}</span>
      </div>
      <p className="-mt-2 text-[12.5px] text-dim">{t(`jr.sortTip.${sort}`)}</p>

      {rows.length === 0 && newcomers.length === 0 && <p className="rounded-xl border border-dashed border-line-strong px-5 py-10 text-center text-[14px] text-mut">{t('jr.noneFound', { q })}</p>}

      {top.length > 0 && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-3">
          {top.map((x, i) => (
            <TraderCard key={x.handle} x={x} place={i + 1} on={fol.has(x.handle)} onFollow={() => fol.toggle(x.handle)} />
          ))}
        </div>
      )}

      {rest.length > 0 && (
        <div className="overflow-hidden rounded-xl border border-line bg-surface">
          <div className="grid grid-cols-[28px_minmax(0,1fr)_auto] items-center gap-3 border-b border-line px-4 py-2.5 text-[12px] text-dim md:grid-cols-[28px_minmax(0,1.6fr)_110px_110px_110px_90px_96px]">
            <span>#</span>
            <span>{t('jr.col.trader')}</span>
            <span className="text-right md:text-left">{t('jr.col.ret')}</span>
            <span className="max-md:hidden">{t('jr.col.curve')}</span>
            <span className="text-right max-md:hidden">{t('jr.col.dd')}</span>
            <span className="text-right max-md:hidden">{t('jr.col.trades')}</span>
            <span className="max-md:hidden" />
          </div>
          {rest.map((x, i) => (
            <Link key={x.handle} to={`/journal/${x.handle}`} className="grid grid-cols-[28px_minmax(0,1fr)_auto] items-center gap-3 border-b border-line px-4 py-3 transition-colors last:border-0 hover:bg-surface-2/60 md:grid-cols-[28px_minmax(0,1.6fr)_110px_110px_110px_90px_96px]">
              <span className="num text-[13px] text-dim">{i + 4}</span>
              <span className="flex min-w-0 items-center gap-3">
                <Avatar name={x.name} hue={x.hue} size={34} />
                <span className="min-w-0">
                  <span className="block truncate text-[14px] font-medium">{x.name}</span>
                  <span className="block truncate text-[12px] text-dim">@{x.handle}<span className="max-md:hidden"> · {t('jr.followersN', { n: x.followers })}</span></span>
                </span>
              </span>
              <span className="text-right md:text-left">
                <span className={clsx('num block text-[14.5px] font-medium', toneOf(x.ret))}>{pctS(x.ret)}</span>
                <span className="num block text-[11.5px] text-dim md:hidden">{t('jr.col.ddS')} −{(x.dd * 100).toFixed(1)}%</span>
              </span>
              <Spark pts={x.curve} className="max-md:hidden" />
              <span className={clsx('num text-right text-[13.5px] max-md:hidden', x.dd > 0.001 && 'text-neg')}>{x.dd > 0.001 ? `−${(x.dd * 100).toFixed(1)}%` : '0%'}</span>
              <span className="text-right max-md:hidden">
                <span className="num block text-[13.5px]">{x.closed.length}</span>
                <span className="block text-[11.5px] text-dim">{t('jr.daysN', { n: x.days })}</span>
              </span>
              <span className="text-right max-md:hidden">
                <FollowBtn on={fol.has(x.handle)} onClick={() => fol.toggle(x.handle)} />
              </span>
            </Link>
          ))}
        </div>
      )}

      {newcomers.length > 0 && (
        <section>
          <h2 className="text-[16px] font-medium">{t('jr.new.title')}</h2>
          <p className="mt-1 text-[13px] text-mut">{t('jr.new.lead')}</p>
          <div className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-3">
            {newcomers.map((x) => (
              <TraderCard key={x.handle} x={x} on={fol.has(x.handle)} onFollow={() => fol.toggle(x.handle)} progress />
            ))}
          </div>
        </section>
      )}

      <p className="text-[12.5px] leading-relaxed text-dim">{t('jr.rules', { d: RULES.minDays, n: RULES.minClosed })}</p>
    </div>
  )
}

function TraderCard({ x, place, on, onFollow, progress }: { x: Trader; place?: number; on: boolean; onFollow: () => void; progress?: boolean }) {
  const { t } = useTranslation()
  return (
    <Link to={`/journal/${x.handle}`} className={clsx('flex flex-col rounded-xl border bg-surface p-4 transition-colors hover:border-line-strong', place === 1 ? 'border-accent/60' : 'border-line')}>
      <div className="flex items-start gap-3">
        <Avatar name={x.name} hue={x.hue} size={44} />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 truncate text-[15px] font-medium">
            {x.name}
            {place && <span className={clsx('num rounded px-1.5 text-[11px] leading-[18px]', place === 1 ? 'bg-accent text-accent-ink' : 'bg-surface-2 text-mut')}>#{place}</span>}
          </p>
          <p className="truncate text-[12px] text-dim">@{x.handle} · {t('jr.followersN', { n: x.followers })}</p>
        </div>
        <FollowBtn on={on} onClick={onFollow} />
      </div>
      <p className="mt-3 line-clamp-2 text-[13px] leading-snug text-mut">{t(`jr.style.${x.style}`)}</p>
      <div className="mt-3 flex items-end justify-between gap-3">
        <div>
          <p className="text-[11.5px] text-dim">{t('jr.col.ret')}</p>
          <p className={clsx('num text-[22px] leading-tight', toneOf(x.ret))}>{pctS(x.ret)}</p>
        </div>
        <Spark pts={x.curve} w={120} h={36} />
      </div>
      {progress ? (
        <div className="mt-3 grid gap-2 border-t border-line pt-3">
          <Bar label={t('jr.new.trades')} v={x.closed.length} of={RULES.minClosed} />
          <Bar label={t('jr.new.days')} v={x.days} of={RULES.minDays} />
        </div>
      ) : (
        <div className="mt-3 flex justify-between gap-2 border-t border-line pt-3 text-[12px] text-dim">
          <span>{t('jr.col.dd')} <b className={clsx('num font-normal', x.dd > 0.001 ? 'text-neg' : 'text-ink')}>{x.dd > 0.001 ? `−${(x.dd * 100).toFixed(1)}%` : '0%'}</b></span>
          <span>{t('jr.col.trades')} <b className="num font-normal text-ink">{x.closed.length}</b></span>
          <span>{t('jr.p.win')} <b className="num font-normal text-ink">{x.winRate == null ? '—' : `${Math.round(x.winRate * 100)}%`}</b></span>
        </div>
      )}
    </Link>
  )
}

function Bar({ label, v, of }: { label: string; v: number; of: number }) {
  const p = Math.min(1, v / of)
  return (
    <div className="grid grid-cols-[90px_1fr_auto] items-center gap-2 text-[12px]">
      <span className="text-dim">{label}</span>
      <span className="h-1.5 overflow-hidden rounded-full bg-line">
        <i className={clsx('block h-full rounded-full', p >= 1 ? 'bg-pos' : 'bg-accent')} style={{ width: `${p * 100}%` }} />
      </span>
      <span className="num text-mut">{Math.min(v, of)}/{of}</span>
    </div>
  )
}

/* ─────────────── following ─────────────── */

function Feed({ onFind }: { onFind: () => void }) {
  const { t } = useTranslation()
  const fol = useFollow()
  const items = useMemo(() => feed(fol.list), [fol.list])
  const who = fol.list.map(getTrader).filter((x): x is Trader => !!x)
  const suggest = traders()
    .filter((x) => x.rank != null && !fol.has(x.handle))
    .sort((a, b) => a.rank! - b.rank!)
    .slice(0, 3)
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
      <div className="grid gap-3">
        {who.length > 0 && (
          <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
            {who.map((x) => (
              <Link key={x.handle} to={`/journal/${x.handle}`} className="flex flex-none items-center gap-2 rounded-full border border-line py-1 pl-1 pr-3 text-[13px] hover:border-line-strong">
                <Avatar name={x.name} hue={x.hue} size={24} />
                {x.name}
                {x.rank && <span className="num text-[11.5px] text-dim">#{x.rank}</span>}
              </Link>
            ))}
          </div>
        )}
        {who.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line-strong px-5 py-10 text-center">
            <p className="text-[15px]">{t('jr.feed.none')}</p>
            <p className="mt-1.5 text-[13.5px] text-mut">{t('jr.feed.noneLead')}</p>
            <button type="button" onClick={onFind} className={btn('primary', 'sm', 'mt-4')}>{t('jr.feed.find')}</button>
          </div>
        ) : items.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line-strong px-5 py-10 text-center text-[14px] text-mut">{t('jr.feed.quiet')}</p>
        ) : (
          items.map((it) => <FeedCard key={it.id} it={it} />)
        )}
      </div>

      {suggest.length > 0 && (
        <aside className="rounded-xl border border-line bg-surface p-4">
          <h2 className="text-[14px] font-medium">{t('jr.feed.suggest')}</h2>
          <ul className="mt-3 grid gap-3">
            {suggest.map((x) => (
              <li key={x.handle} className="flex items-center gap-3">
                <Link to={`/journal/${x.handle}`} className="flex min-w-0 flex-1 items-center gap-3">
                  <Avatar name={x.name} hue={x.hue} size={34} />
                  <span className="min-w-0">
                    <span className="block truncate text-[13.5px] font-medium">{x.name}</span>
                    <span className={clsx('num block text-[12px]', toneOf(x.ret))}>{pctS(x.ret)} <span className="text-dim">· #{x.rank}</span></span>
                  </span>
                </Link>
                <FollowBtn on={false} onClick={() => fol.toggle(x.handle)} />
              </li>
            ))}
          </ul>
        </aside>
      )}
    </div>
  )
}

function FeedCard({ it }: { it: FeedItem }) {
  const { t } = useTranslation()
  const when = useWhen()
  const { trader: x, trade: tr, kind } = it
  return (
    <article className="rounded-xl border border-line bg-surface">
      <div className="flex items-center gap-3 px-4 pt-3.5">
        <Link to={`/journal/${x.handle}`} className="flex min-w-0 flex-1 items-center gap-2.5">
          <Avatar name={x.name} hue={x.hue} size={32} />
          <span className="min-w-0">
            <span className="block truncate text-[13.5px] font-medium">{x.name}</span>
            <span className="num block text-[11.5px] text-dim">{when(it.d, it.t)}</span>
          </span>
        </Link>
        <span className={clsx('flex-none rounded-full px-2.5 py-1 text-[11.5px]', kind === 'open' ? 'bg-accent/10 text-accent-text' : 'bg-surface-2 text-mut')}>{t(`jr.kind.${kind}`)}</span>
      </div>
      <div className="px-4 pb-3.5 pt-3">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-[15px]">
            <span className="font-medium">{tr.tk}</span> <span className="text-mut">{t(`demo.names.${tr.label}`)}</span>
          </p>
          {kind !== 'open' && tr.pnl != null && <p className={clsx('num flex-none text-[15px] font-medium', toneOf(tr.pnl))}>{moneyS(tr.pnl)}</p>}
        </div>
        <p className="num mt-1 text-[12px] text-dim">{legsText(tr)}</p>
        {kind === 'open' && (
          <div className="mt-2 rounded-lg border border-line px-1 py-1.5">
            <MiniPayoff legs={tr.legs} cost={tr.cost} spot={tr.spot} />
          </div>
        )}
        {kind === 'open' && <p className="mt-2 text-[12.5px] text-mut">{tr.cost >= 0 ? t('jr.paid', { v: Math.abs(tr.cost).toLocaleString('en-US') }) : t('jr.got', { v: Math.abs(tr.cost).toLocaleString('en-US') })}</p>}
        {kind !== 'open' && <p className="mt-1 text-[12px] text-dim">{t('jr.heldN', { n: Math.max(1, diffDays(tr.opened, tr.closed!)) })}</p>}
        {tr.note && <p className="mt-2 border-l-2 border-line-strong pl-3 text-[13px] italic text-mut">{t(`jr.note.${tr.note}`)}</p>}
      </div>
    </article>
  )
}

/* ─────────────── my journal ─────────────── */

type Me = { handle: string; name: string; bio: string; pub: boolean }
const ME_KEY = 'ouz_jr_me'

function loadAccount(): Account | null {
  try {
    const a = JSON.parse(localStorage.getItem('ouz_demo_v1') ?? 'null')
    return a && a.v === 1 ? (a as Account) : null
  } catch {
    return null
  }
}

function Me() {
  const { t, i18n } = useTranslation()
  const when = useWhen()
  const acct = useMemo(loadAccount, [])
  const [me, setMe] = useState<Me>(() => {
    try {
      return { handle: '', name: '', bio: '', pub: false, ...JSON.parse(localStorage.getItem(ME_KEY) ?? '{}') }
    } catch {
      return { handle: '', name: '', bio: '', pub: false }
    }
  })
  useEffect(() => localStorage.setItem(ME_KEY, JSON.stringify(me)), [me])

  const h = me.handle.trim().toLowerCase()
  const taken = !!getTrader(h)
  const bad = h.length > 0 && (!/^[a-z0-9._]{3,20}$/.test(h) || taken)
  const okHandle = h.length > 0 && !bad

  const closes = (acct?.history ?? []).filter((x) => (x.kind === 'close' || x.kind === 'expire') && !x.partial && x.pnl != null)
  const created = acct ? acct.created.slice(0, 10) : TODAY
  const days = acct ? Math.max(0, diffDays(created, TODAY)) : 0
  const pnl = closes.reduce((a, x) => a + (x.pnl ?? 0), 0)
  const wins = closes.filter((x) => (x.pnl ?? 0) > 0).length
  const steps = [
    { done: !!acct, label: t('jr.me.s1'), to: '/demo' },
    { done: okHandle && me.pub, label: t('jr.me.s2'), act: () => document.getElementById('jr-profile')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) },
    { done: closes.length >= RULES.minClosed, label: t('jr.me.s3', { v: Math.min(closes.length, RULES.minClosed), n: RULES.minClosed }), to: '/demo?tab=trade' },
    { done: days >= RULES.minDays, label: t('jr.me.s4', { v: Math.min(days, RULES.minDays), n: RULES.minDays }) },
  ]
  const ready = steps.every((s) => s.done)
  const eta = acct ? addDays(created, RULES.minDays) : null
  const curve = (acct?.equity ?? []).map((e) => ({ d: e.d, v: e.v }))

  const field = 'h-10 w-full rounded-lg border border-line-strong bg-bg px-3 text-[14px] outline-none transition-colors focus:border-mut'
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
      <div className="grid gap-5">
        <section className="rounded-xl border border-line bg-surface p-4 sm:p-5">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-[16px] font-medium">{ready ? t('jr.me.inRank') : t('jr.me.stepsTitle')}</h2>
            <span className="num text-[12.5px] text-dim">{steps.filter((s) => s.done).length}/4</span>
          </div>
          <ol className="mt-4 grid gap-3">
            {steps.map((s, i) => (
              <li key={i} className="flex items-center gap-3">
                <span className={clsx('grid h-6 w-6 flex-none place-items-center rounded-full border text-[12px]', s.done ? 'border-pos bg-pos text-white' : 'border-line-strong text-dim')}>{s.done ? <Check size={13} strokeWidth={2.5} /> : i + 1}</span>
                <span className={clsx('flex-1 text-[14px]', s.done ? 'text-mut' : 'text-ink')}>{s.label}</span>
                {!s.done && s.to && (
                  <Link to={s.to} className={btn('secondary', 'sm')}>
                    {t('jr.me.go')}
                  </Link>
                )}
                {!s.done && 'act' in s && s.act && (
                  <button type="button" onClick={s.act} className={btn('secondary', 'sm')}>
                    {t('jr.me.setUp')}
                  </button>
                )}
              </li>
            ))}
          </ol>
          {!ready && acct && eta && eta > TODAY && <p className="mt-4 text-[12.5px] text-dim">{t('jr.me.eta', { d: fmtDate(eta, i18n.language) })}</p>}
        </section>

        {acct ? (
          <>
            <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-4">
              <Tile label={t('jr.p.ret')} value={pctS((acct.equity.at(-1)?.v ?? acct.start) / acct.start - 1)} tone={(acct.equity.at(-1)?.v ?? acct.start) - acct.start} />
              <Tile label={t('jr.me.result')} value={moneyS(pnl)} tone={pnl} />
              <Tile label={t('jr.col.trades')} value={String(closes.length)} />
              <Tile label={t('jr.p.win')} value={closes.length ? `${Math.round((wins / closes.length) * 100)}%` : '—'} />
            </dl>
            <section className="rounded-xl border border-line bg-surface p-4 sm:p-5">
              <h2 className="mb-3 text-[15px] font-medium">{t('jr.p.curve')}</h2>
              <Curve pts={curve} start={acct.start} />
            </section>
            <section className="rounded-xl border border-line bg-surface">
              <h2 className="border-b border-line px-4 py-3 text-[15px] font-medium sm:px-5">{t('jr.me.recent')}</h2>
              {closes.length === 0 ? (
                <p className="px-5 py-8 text-center text-[13.5px] text-mut">{t('jr.me.noTrades')}</p>
              ) : (
                <ul>
                  {closes.slice(-8).reverse().map((x) => (
                    <li key={x.id} className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-0 sm:px-5">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px]"><span className="font-medium">{x.tk}</span> <span className="text-mut">{t(`demo.names.${x.label}`, { defaultValue: x.label })}</span></p>
                        <p className="num text-[12px] text-dim">{when(x.t.slice(0, 10))}</p>
                      </div>
                      <span className={clsx('num text-[14px] font-medium', toneOf(x.pnl ?? 0))}>{moneyS(x.pnl ?? 0)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        ) : (
          <section className="rounded-xl border border-dashed border-line-strong px-5 py-10 text-center">
            <p className="display text-[22px] leading-tight">{t('jr.me.emptyTitle')}</p>
            <p className="mx-auto mt-2 max-w-[460px] text-[14px] text-mut">{t('jr.me.emptyLead')}</p>
            <Link to="/demo" className={btn('primary', 'md', 'mt-5')}>{t('jr.me.openDemo')}</Link>
          </section>
        )}
      </div>

      <section id="jr-profile" className="scroll-mt-32 rounded-xl border border-line bg-surface p-4 sm:p-5">
        <h2 className="text-[15px] font-medium">{t('jr.me.profile')}</h2>
        <p className="mt-1 text-[12.5px] text-dim">{t('jr.me.profileLead')}</p>
        <div className="mt-4 grid gap-3.5">
          <label className="grid gap-1.5">
            <span className="text-[12.5px] text-mut">{t('jr.me.handle')}</span>
            <span className={clsx('flex items-center rounded-lg border bg-bg pl-3', bad ? 'border-neg' : 'border-line-strong focus-within:border-mut')}>
              <span className="text-[14px] text-dim">@</span>
              <input value={me.handle} onChange={(e) => setMe({ ...me, handle: e.target.value.toLowerCase().replace(/\s/g, '') })} maxLength={20} placeholder="your.name" className="h-10 min-w-0 flex-1 bg-transparent px-1 text-[14px] outline-none placeholder:text-dim" />
            </span>
            <span className={clsx('text-[12px]', bad ? 'text-neg' : 'text-dim')}>{taken ? t('jr.me.taken') : bad ? t('jr.me.handleRule') : t('jr.me.handleHint')}</span>
          </label>
          <label className="grid gap-1.5">
            <span className="text-[12.5px] text-mut">{t('jr.me.name')}</span>
            <input value={me.name} onChange={(e) => setMe({ ...me, name: e.target.value })} maxLength={40} className={field} />
          </label>
          <label className="grid gap-1.5">
            <span className="flex justify-between text-[12.5px] text-mut">{t('jr.me.bio')}<span className="num text-dim">{me.bio.length}/140</span></span>
            <textarea value={me.bio} onChange={(e) => setMe({ ...me, bio: e.target.value })} maxLength={140} rows={3} placeholder={t('jr.me.bioPh')} className="w-full resize-none rounded-lg border border-line-strong bg-bg px-3 py-2 text-[14px] leading-snug outline-none focus:border-mut placeholder:text-dim" />
          </label>
          <button type="button" role="switch" aria-checked={me.pub} onClick={() => setMe({ ...me, pub: !me.pub })} className="flex items-start gap-3 rounded-lg border border-line p-3 text-left hover:border-line-strong">
            <span className={clsx('mt-0.5 flex h-5 w-9 flex-none items-center rounded-full p-0.5 transition-colors', me.pub ? 'bg-accent' : 'bg-line-strong')}>
              <i className={clsx('h-4 w-4 rounded-full bg-white shadow transition-transform', me.pub && 'translate-x-4')} />
            </span>
            <span>
              <span className="block text-[14px]">{t('jr.me.public')}</span>
              <span className="block text-[12px] text-dim">{t('jr.me.publicLead')}</span>
            </span>
          </button>
        </div>
        {okHandle && (
          <div className="mt-5 border-t border-line pt-4">
            <p className="text-[12px] text-dim">{t('jr.me.preview')}</p>
            <div className="mt-2.5 flex items-center gap-3">
              <Avatar name={me.name || h} hue={34} size={40} />
              <div className="min-w-0">
                <p className="truncate text-[14.5px] font-medium">{me.name || h}</p>
                <p className="truncate text-[12px] text-dim">@{h} · {me.pub ? t('jr.me.isPublic') : t('jr.me.isPrivate')}</p>
              </div>
              <Tag className="ml-auto">{t('jr.paper')}</Tag>
            </div>
            {me.bio && <p className="mt-2.5 text-[13px] text-mut">{me.bio}</p>}
          </div>
        )}
      </section>
    </div>
  )
}

function Tile({ label, value, tone }: { label: string; value: string; tone?: number }) {
  return (
    <div className="bg-surface px-4 py-3">
      <dt className="text-[12px] text-dim">{label}</dt>
      <dd className={clsx('num mt-1 text-[18px]', tone != null && toneOf(tone))}>{value}</dd>
    </div>
  )
}
