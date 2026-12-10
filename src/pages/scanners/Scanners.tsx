import { clsx } from 'clsx'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowDown, ArrowUp, Calculator, Check, ChevronDown, Search, SlidersHorizontal, Star } from 'lucide-react'
import { InfoTip, Segmented, Select, Sheet, usePhone } from '../../components/controls'
import { Tag, btn } from '../../components/ui'
import { TICKERS, fmtDate } from '../../lib/market'
import type { OptType } from '../../lib/engine'
import { blank, encodeState, newId } from '../calculator/model'
import { MF_DEFAULT, SC_DEFAULT, SOURCES, compact, findMoney, isUnusual, n0, scan, type Contract, type ExpBand, type MfFilter, type MfRow, type ScFilter, type SortKey, type Source } from './data'

type Tab = 'active' | 'money'
const TABS: Tab[] = ['active', 'money']

function useStored<T>(key: string, init: T) {
  const [v, setV] = useState<T>(() => {
    try {
      const s = localStorage.getItem(key)
      return s ? { ...init, ...JSON.parse(s) } : init
    } catch {
      return init
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(v))
    } catch {
      /* private mode */
    }
  }, [key, v])
  return [v, setV] as const
}

/** watchlist shared with the Earnings Scanner */
function useWatch() {
  const [list, setList] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('ouz_er_watch') || '[]')
    } catch {
      return []
    }
  })
  const toggle = (tk: string) =>
    setList((cur) => {
      const n = cur.includes(tk) ? cur.filter((x) => x !== tk) : [...cur, tk]
      localStorage.setItem('ouz_er_watch', JSON.stringify(n))
      return n
    })
  return { list, toggle }
}

/** one long call/put in the calculator, through its share link */
export const calcLink = (tk: string, type: OptType, K: number, exp: string) =>
  `/calculator#s=${encodeState({ ...blank(), tk, legs: [{ id: newId(), side: 1, type, K, qty: 1, exp }] })}`

const kStr = (K: number) => (Number.isInteger(K) ? String(K) : K.toFixed(1))

export default function Scanners() {
  const { t } = useTranslation()
  const [sp, setSp] = useSearchParams()
  const tab: Tab = sp.get('tab') === 'money' ? 'money' : 'active'
  const go = (x: Tab) => setSp(x === 'active' ? {} : { tab: x }, { replace: true })

  return (
    <div className="wrap pb-24 pt-5 sm:pt-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-[26px] font-semibold leading-none sm:text-[30px]">{t('sc.title')}</h1>
            <Tag pro>Pro</Tag>
          </div>
          <p className="mt-2 max-w-[640px] text-[13.5px] text-mut">{t('sc.subtitle')}</p>
        </div>
        <span className="rounded-md border border-line px-2.5 py-1.5 text-[12px] text-dim">{t('bt.sample')}</span>
      </div>

      <nav aria-label={t('sc.title')} className="sticky top-12 z-20 -mx-5 mt-5 border-b border-line bg-bg/92 px-5 backdrop-blur-md md:top-14">
        <div className="flex gap-1">
          {TABS.map((x) => (
            <button key={x} type="button" onClick={() => go(x)} aria-current={tab === x ? 'page' : undefined} className={clsx('relative flex h-11 items-center justify-center px-3 text-[14px] transition-colors max-sm:flex-1', tab === x ? 'text-ink' : 'text-mut hover:text-ink')}>
              <span className="sm:hidden">{t(`sc.tabS.${x}`)}</span>
              <span className="max-sm:hidden">{t(`sc.tab.${x}`)}</span>
              {tab === x && <i className="absolute inset-x-2 -bottom-px h-0.5 rounded bg-accent" />}
            </button>
          ))}
        </div>
      </nav>

      <div className="mt-6">{tab === 'active' ? <Active /> : <Money />}</div>

      <p className="mt-8 text-[12px] leading-relaxed text-dim">{t('sc.asOf')} · {t('sc.notAdvice')}</p>
    </div>
  )
}

/* ─────────────── busiest contracts ─────────────── */

type Quick = 'top' | 'unusual' | 'week' | 'long' | 'calls' | 'puts'
const QUICK: Quick[] = ['top', 'unusual', 'week', 'long', 'calls', 'puts']
const VOLS = [0, 500, 1000, 5000, 10000]
const PREMS = [0, 100_000, 500_000, 1_000_000, 5_000_000]
const EXPS: ExpBand[] = ['any', 'w1', 'm1', 'm3', 'long']
const PAGE = 25

function Active() {
  const { t } = useTranslation()
  const phone = usePhone()
  const [f, setF] = useStored<ScFilter>('ouz_sc_f', SC_DEFAULT)
  const [sort, setSort] = useState<SortKey>('prem')
  const [dir, setDir] = useState<'asc' | 'desc'>('desc')
  const [shown, setShown] = useState(PAGE)
  const [sheet, setSheet] = useState(false)
  const rows = useMemo(() => scan(f, sort, dir), [f, sort, dir])
  useEffect(() => setShown(PAGE), [f, sort, dir])

  const upd = (p: Partial<ScFilter>) => setF((x) => ({ ...x, ...p }))
  const isOn = (q: Quick) =>
    q === 'top' ? sort === 'prem' && dir === 'desc' && !f.unusual && f.exp === 'any' && f.type === 'all' : q === 'unusual' ? f.unusual : q === 'week' ? f.exp === 'w1' : q === 'long' ? f.exp === 'long' : q === 'calls' ? f.type === 'C' : f.type === 'P'
  const quick = (q: Quick) => {
    const on = isOn(q)
    if (q === 'top') (upd({ unusual: false, exp: 'any', type: 'all' }), setSort('prem'), setDir('desc'))
    if (q === 'unusual') upd({ unusual: !on })
    if (q === 'week' || q === 'long') upd({ exp: on ? 'any' : q === 'week' ? 'w1' : 'long' })
    if (q === 'calls' || q === 'puts') upd({ type: on ? 'all' : q === 'calls' ? 'C' : 'P' })
  }
  const sortBy = (k: SortKey) => {
    if (sort === k) setDir((d) => (d === 'desc' ? 'asc' : 'desc'))
    else (setSort(k), setDir(k === 'tk' || k === 'dte' ? 'asc' : 'desc'))
  }
  const changed = (Object.keys(SC_DEFAULT) as (keyof ScFilter)[]).filter((k) => f[k] !== SC_DEFAULT[k]).length

  const totals = useMemo(() => {
    const money = rows.reduce((a, c) => a + c.prem, 0)
    const calls = rows.filter((c) => c.type === 'C').reduce((a, c) => a + c.prem, 0)
    return { money, callShare: money ? calls / money : 0, fresh: rows.filter(isUnusual).length }
  }, [rows])

  const filters = <Filters f={f} upd={upd} />

  return (
    <div className="grid gap-4">
      <div className="-mx-5 flex gap-1.5 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
        {QUICK.map((q) => (
          <button key={q} type="button" onClick={() => quick(q)} aria-pressed={isOn(q)} className={clsx('shrink-0 whitespace-nowrap rounded-full border px-3 py-1.5 text-[13px] transition-colors', isOn(q) ? 'border-accent bg-accent/[0.08] text-ink' : 'border-line text-mut hover:border-line-strong hover:text-ink')}>
            {t(`sc.quick.${q}`)}
          </button>
        ))}
      </div>

      {phone ? (
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setSheet(true)} className={btn('secondary', 'sm', 'flex-1')}>
            <SlidersHorizontal size={14} strokeWidth={1.75} />
            {t('sc.f.open')}
            {changed > 0 && <span className="num ml-1 rounded-full bg-accent px-1.5 text-[11px] leading-[18px] text-accent-ink">{changed}</span>}
          </button>
          <Select label={t('sc.sortBy')} value={sort} onChange={(v) => (setSort(v), setDir(v === 'tk' || v === 'dte' ? 'asc' : 'desc'))} options={(['prem', 'vol', 'ratio', 'oi', 'dte', 'iv'] as SortKey[]).map((k) => ({ value: k, label: `${t('sc.sortBy')}: ${t(`sc.col.${k}`)}` }))} className="flex-1" buttonClass="h-9 rounded-lg" />
          <Sheet open={sheet} onClose={() => setSheet(false)} title={t('sc.f.title')}>
            <div className="px-4 pb-3">{filters}</div>
            <div className="sticky bottom-0 flex gap-2 border-t border-line bg-surface px-4 pt-3">
              <button type="button" onClick={() => setF(SC_DEFAULT)} className={btn('ghost', 'md')}>{t('sc.f.reset')}</button>
              <button type="button" onClick={() => setSheet(false)} className={btn('primary', 'md', 'flex-1')}>{t('sc.f.show', { n: rows.length })}</button>
            </div>
          </Sheet>
        </div>
      ) : (
        <section className="rounded-xl border border-line bg-surface p-4 sm:p-5">
          {filters}
          {changed > 0 && (
            <button type="button" onClick={() => setF(SC_DEFAULT)} className="mt-3 text-[12.5px] text-mut underline-offset-4 hover:text-ink hover:underline">
              {t('sc.f.reset')}
            </button>
          )}
        </section>
      )}

      <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-line bg-line">
        <Stat label={t('sc.sum.money')} value={compact(totals.money)} />
        <Stat label={t('sc.sum.split')} value={rows.length ? `${Math.round(totals.callShare * 100)} / ${100 - Math.round(totals.callShare * 100)}` : '—'} />
        <Stat label={t('sc.sum.fresh')} value={String(totals.fresh)} tip={t('sc.tip.ratio')} />
      </dl>

      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[13px] text-mut">{t('sc.count', { n: rows.length })}</p>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line-strong px-5 py-10 text-center">
          <p className="text-[15px]">{t('sc.none')}</p>
          <p className="mt-1.5 text-[13.5px] text-mut">{t('sc.noneHint')}</p>
          <button type="button" onClick={() => setF(SC_DEFAULT)} className={btn('secondary', 'sm', 'mt-4')}>{t('sc.f.reset')}</button>
        </div>
      ) : phone ? (
        <ul className="grid gap-2">
          {rows.slice(0, shown).map((c) => <ContractCard key={c.id} c={c} />)}
        </ul>
      ) : (
        <ContractTable rows={rows.slice(0, shown)} sort={sort} dir={dir} onSort={sortBy} />
      )}

      {shown < rows.length && (
        <button type="button" onClick={() => setShown((n) => n + PAGE)} className={btn('secondary', 'md', 'justify-self-center')}>
          {t('sc.more')} <span className="num text-dim">{shown} / {rows.length}</span>
        </button>
      )}
    </div>
  )
}

function Filters({ f, upd }: { f: ScFilter; upd: (p: Partial<ScFilter>) => void }) {
  const { t } = useTranslation()
  const money = (v: number) => (v ? compact(v) : t('sc.f.any'))
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_auto_1fr_1fr_1fr]">
      <Field label={t('sc.f.stock')}>
        <Select label={t('sc.f.stock')} value={f.tk} onChange={(v) => upd({ tk: v })} options={[{ value: '', label: t('sc.f.all') }, ...TICKERS.map((x) => ({ value: x.tk, label: `${x.tk} · ${x.short ?? x.name}` }))]} className="w-full" buttonClass="h-10 rounded-lg px-3 text-[14px]" />
      </Field>
      <Field label={t('sc.f.type')}>
        <Segmented label={t('sc.f.type')} value={f.type} onChange={(v) => upd({ type: v })} options={[{ value: 'all', label: t('sc.f.tAll') }, { value: 'C', label: t('sc.f.calls') }, { value: 'P', label: t('sc.f.puts') }]} />
      </Field>
      <Field label={t('sc.f.exp')}>
        <Select label={t('sc.f.exp')} value={f.exp} onChange={(v) => upd({ exp: v })} options={EXPS.map((e) => ({ value: e, label: t(`sc.f.e.${e}`) }))} className="w-full" buttonClass="h-10 rounded-lg px-3 text-[14px]" />
      </Field>
      <Field label={t('sc.f.minVol')} tip={t('sc.tip.vol')}>
        <Select label={t('sc.f.minVol')} value={f.minVol} onChange={(v) => upd({ minVol: v })} options={VOLS.map((v) => ({ value: v, label: v ? n0(v) : t('sc.f.any') }))} className="w-full" buttonClass="h-10 rounded-lg px-3 text-[14px]" />
      </Field>
      <Field label={t('sc.f.minPrem')} tip={t('sc.tip.prem')}>
        <Select label={t('sc.f.minPrem')} value={f.minPrem} onChange={(v) => upd({ minPrem: v })} options={PREMS.map((v) => ({ value: v, label: money(v) }))} className="w-full" buttonClass="h-10 rounded-lg px-3 text-[14px]" />
      </Field>
      <div className="flex flex-wrap gap-x-6 gap-y-2.5 sm:col-span-2 lg:col-span-5">
        <CheckRow checked={f.stocksOnly} onChange={(v) => upd({ stocksOnly: v })} label={t('sc.f.stocksOnly')} />
        <CheckRow checked={f.unusual} onChange={(v) => upd({ unusual: v })} label={t('sc.f.unusual')} tip={t('sc.tip.ratio')} />
      </div>
    </div>
  )
}

function ContractTable({ rows, sort, dir, onSort }: { rows: Contract[]; sort: SortKey; dir: 'asc' | 'desc'; onSort: (k: SortKey) => void }) {
  const { t, i18n } = useTranslation()
  const H = ({ k, right, tip }: { k: SortKey; right?: boolean; tip?: string }) => (
    <th className={clsx('px-3 py-2.5 font-normal', right && 'text-right')}>
      <span className={clsx('inline-flex items-center gap-1', right && 'flex-row-reverse')}>
        <button type="button" onClick={() => onSort(k)} className={clsx('inline-flex items-center gap-1 transition-colors hover:text-ink', sort === k && 'text-ink')}>
          {t(`sc.col.${k}`)}
          {sort === k && (dir === 'desc' ? <ArrowDown size={12} /> : <ArrowUp size={12} />)}
        </button>
        {tip && <InfoTip text={tip} align={right ? 'right' : 'center'} />}
      </span>
    </th>
  )
  return (
    <div className="overflow-x-auto rounded-xl border border-line bg-surface">
      <table className="w-full min-w-[860px] text-[13.5px]">
        <thead className="border-b border-line text-left text-[12px] text-dim">
          <tr>
            <H k="tk" />
            <H k="dte" />
            <H k="vol" right tip={t('sc.tip.vol')} />
            <H k="oi" right tip={t('sc.tip.oi')} />
            <H k="ratio" right tip={t('sc.tip.ratio')} />
            <H k="prem" right tip={t('sc.tip.prem')} />
            <th className="px-3 py-2.5 text-right font-normal">{t('sc.col.last')}</th>
            <H k="iv" right tip={t('sc.tip.iv')} />
            <th className="w-10" />
          </tr>
        </thead>
        <tbody>
          {rows.map((c) => (
            <tr key={c.id} className="border-b border-line last:border-0 hover:bg-surface-2/60">
              <td className="px-3 py-2.5">
                <span className="font-medium">{c.tk}</span> <span className="num">{kStr(c.K)}</span>{' '}
                <span className={c.type === 'C' ? 'text-pos' : 'text-neg'}>{t(c.type === 'C' ? 'sc.call' : 'sc.put')}</span>
                {isUnusual(c) && <span className="ml-2 rounded bg-accent/10 px-1.5 py-0.5 text-[11px] text-accent-text">{t('sc.newPos')}</span>}
              </td>
              <td className="px-3 py-2.5 text-mut">
                <span className="num">{fmtDate(c.exp, i18n.language)}</span> <span className="num text-dim">· {t('sc.days', { n: c.dte })}</span>
              </td>
              <td className="num px-3 py-2.5 text-right">{n0(c.vol)}</td>
              <td className="num px-3 py-2.5 text-right text-mut">{n0(c.oi)}</td>
              <td className={clsx('num px-3 py-2.5 text-right', isUnusual(c) ? 'text-accent-text' : 'text-mut')}>{(c.vol / Math.max(1, c.oi)).toFixed(2)}</td>
              <td className="num px-3 py-2.5 text-right font-medium">{compact(c.prem)}</td>
              <td className="num px-3 py-2.5 text-right text-mut">${c.last.toFixed(2)}</td>
              <td className="num px-3 py-2.5 text-right text-mut">{c.iv.toFixed(0)}%</td>
              <td className="px-2 py-1.5 text-right">
                <Link to={calcLink(c.tk, c.type, c.K, c.exp)} title={t('sc.calc')} aria-label={`${t('sc.calc')}: ${c.tk} ${c.K}`} className="inline-grid h-8 w-8 place-items-center rounded-md text-dim hover:bg-surface-2 hover:text-ink">
                  <Calculator size={15} strokeWidth={1.75} />
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function ContractCard({ c }: { c: Contract }) {
  const { t, i18n } = useTranslation()
  return (
    <li className="flex items-center gap-3 rounded-xl border border-line bg-surface px-3.5 py-3">
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className="truncate text-[14.5px]">
            <span className="font-medium">{c.tk}</span> <span className="num">{kStr(c.K)}</span> <span className={c.type === 'C' ? 'text-pos' : 'text-neg'}>{t(c.type === 'C' ? 'sc.call' : 'sc.put')}</span>
          </p>
          <p className="num flex-none text-[14.5px] font-medium">{compact(c.prem)}</p>
        </div>
        <p className="num mt-1 text-[12px] text-dim">
          {fmtDate(c.exp, i18n.language)} · {t('sc.days', { n: c.dte })} · {t('sc.col.vol')} {n0(c.vol)} · {t('sc.col.oi')} {n0(c.oi)}
        </p>
        {isUnusual(c) && <span className="mt-1.5 inline-block rounded bg-accent/10 px-1.5 py-0.5 text-[11px] text-accent-text">{t('sc.newPos')}</span>}
      </div>
      <Link to={calcLink(c.tk, c.type, c.K, c.exp)} aria-label={`${t('sc.calc')}: ${c.tk} ${c.K}`} className="grid h-10 w-10 flex-none place-items-center rounded-lg border border-line text-mut hover:text-ink">
        <Calculator size={16} strokeWidth={1.75} />
      </Link>
    </li>
  )
}

/* ─────────────── big money ─────────────── */

const LIMITS: Record<Source, number[]> = {
  flow: [100_000, 250_000, 500_000, 1_000_000, 2_500_000],
  dp: [500_000, 1_000_000, 5_000_000, 10_000_000, 25_000_000],
  ins: [50_000, 100_000, 250_000, 500_000, 1_000_000],
}
const minKey: Record<Source, 'flowMin' | 'dpMin' | 'insMin'> = { flow: 'flowMin', dp: 'dpMin', ins: 'insMin' }

function Money() {
  const { t } = useTranslation()
  const [f, setF] = useStored<MfFilter>('ouz_sc_mf', MF_DEFAULT)
  const [need, setNeed] = useState(1)
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<Set<string>>(() => new Set())
  const watch = useWatch()
  const chosen = SOURCES.filter((s) => f.on[s])
  const all = useMemo(() => findMoney(f), [f])
  const rows = all.filter((r) => r.matches >= Math.min(need, chosen.length) && (!q.trim() || r.tk.includes(q.trim().toUpperCase()) || r.name.toLowerCase().includes(q.trim().toLowerCase())))
  useEffect(() => {
    if (need > Math.max(1, chosen.length)) setNeed(Math.max(1, chosen.length))
  }, [chosen.length, need])
  const flip = (tk: string) => setOpen((s) => (s.has(tk) ? (s.delete(tk), new Set(s)) : new Set(s.add(tk))))

  return (
    <div className="grid gap-4">
      <p className="max-w-[680px] text-[14px] leading-relaxed text-mut">{t('sc.m.lead')}</p>

      <section className="grid grid-cols-[minmax(0,1fr)] gap-px overflow-hidden rounded-xl border border-line bg-line md:grid-cols-3">
        {SOURCES.map((s) => (
          <div key={s} className={clsx('bg-surface p-4 transition-opacity max-md:px-3.5 max-md:py-3', !f.on[s] && 'opacity-70')}>
            <div className="flex items-center gap-3 md:block">
              <CheckRow checked={f.on[s]} onChange={(v) => setF((x) => ({ ...x, on: { ...x.on, [s]: v } }))} label={t(`sc.m.src.${s}`)} strong />
              <div className="ml-auto flex flex-none gap-1.5 md:hidden">
                <Select label={`${t(`sc.m.src.${s}`)}: ${t('sc.m.min')}`} value={f[minKey[s]]} onChange={(v) => setF((x) => ({ ...x, [minKey[s]]: v }))} options={LIMITS[s].map((v) => ({ value: v, label: `≥ ${compact(v)}` }))} buttonClass="h-9 min-w-[92px] rounded-lg" menuWidth={140} />
                {s === 'ins' && <Select label={t('sc.m.days')} value={f.insDays} onChange={(v) => setF((x) => ({ ...x, insDays: v }))} options={[7, 14, 30, 60, 90].map((v) => ({ value: v, label: t('sc.m.dN', { n: v }) }))} buttonClass="h-9 rounded-lg" menuWidth={120} />}
              </div>
            </div>
            <p className="mt-1.5 pl-6 text-[12.5px] leading-snug text-dim max-md:hidden">{t(`sc.m.srcSub.${s}`)}</p>
            <div className={clsx('mt-3 grid gap-3 pl-6 max-md:hidden', s === 'ins' && 'grid-cols-2')}>
              <Field label={t('sc.m.min')}>
                <Select label={`${t(`sc.m.src.${s}`)}: ${t('sc.m.min')}`} value={f[minKey[s]]} onChange={(v) => setF((x) => ({ ...x, [minKey[s]]: v }))} options={LIMITS[s].map((v) => ({ value: v, label: compact(v) }))} className="w-full" buttonClass="h-9 rounded-lg" />
              </Field>
              {s === 'ins' && (
                <Field label={t('sc.m.days')}>
                  <Select label={t('sc.m.days')} value={f.insDays} onChange={(v) => setF((x) => ({ ...x, insDays: v }))} options={[7, 14, 30, 60, 90].map((v) => ({ value: v, label: t('sc.m.dN', { n: v }) }))} className="w-full" buttonClass="h-9 rounded-lg" />
                </Field>
              )}
            </div>
          </div>
        ))}
      </section>

      {chosen.length === 0 ? (
        <Empty text={t('sc.m.noSrc')} />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <div className="flex items-center gap-2">
              <span className="text-[12.5px] text-mut">{t('sc.m.atLeast')}</span>
              <Segmented label={t('sc.m.atLeast')} value={String(Math.min(need, chosen.length))} onChange={(v) => setNeed(+v)} options={chosen.map((_, i) => ({ value: String(i + 1), label: i + 1 === chosen.length && i > 0 ? t('sc.m.allN', { n: i + 1 }) : `${i + 1}+` }))} />
            </div>
            <label className="flex h-9 min-w-0 items-center gap-2 rounded-lg border border-line bg-bg px-3 focus-within:border-mut max-sm:basis-full sm:w-[240px]">
              <Search size={14} strokeWidth={1.75} className="flex-none text-dim" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('sc.m.searchPh')} aria-label={t('sc.m.search')} className="min-w-0 flex-1 bg-transparent text-[13.5px] outline-none placeholder:text-dim" />
            </label>
            <span className="text-[13px] text-mut sm:ml-auto">{t('sc.m.count', { n: rows.length })}</span>
          </div>

          {rows.length === 0 ? (
            <Empty text={t('sc.m.none')} />
          ) : (
            <ul className="grid gap-2">
              {rows.map((r) => (
                <MoneyRow key={r.tk} r={r} chosen={chosen} f={f} open={open.has(r.tk)} onFlip={() => flip(r.tk)} watched={watch.list.includes(r.tk)} onWatch={() => watch.toggle(r.tk)} />
              ))}
            </ul>
          )}
          <p className="text-[12.5px] leading-relaxed text-dim">{t('sc.m.note')}</p>
        </>
      )}
    </div>
  )
}

function MoneyRow({ r, chosen, f, open, onFlip, watched, onWatch }: { r: MfRow; chosen: Source[]; f: MfFilter; open: boolean; onFlip: () => void; watched: boolean; onWatch: () => void }) {
  const { t } = useTranslation()
  return (
    <li className={clsx('overflow-hidden rounded-xl border bg-surface transition-colors', open ? 'border-line-strong' : 'border-line')}>
      <div className="flex items-center gap-2 pr-2">
        <button type="button" onClick={onFlip} aria-expanded={open} className="flex min-w-0 flex-1 items-center gap-x-4 px-4 py-3 text-left max-sm:pr-1">
          <span className="min-w-0 sm:min-w-[110px]">
            <span className="block text-[15px] font-medium">{r.tk}</span>
            <span className="block truncate text-[12px] text-dim">{r.name}</span>
            <span className="mt-1.5 flex items-center gap-2 sm:hidden">
              <span className="flex gap-1" aria-hidden>
                {chosen.map((s) => <i key={s} className={clsx('h-2 w-2 rounded-full', r.hit.includes(s) ? 'bg-accent' : 'bg-line-strong')} />)}
              </span>
              <span className="num text-[12.5px]">{t('sc.m.of', { n: r.matches, of: r.of })}</span>
            </span>
          </span>
          <span className="flex items-center gap-2 max-sm:hidden">
            <span className="flex gap-1" aria-hidden>
              {chosen.map((s) => <i key={s} className={clsx('h-2 w-2 rounded-full', r.hit.includes(s) ? 'bg-accent' : 'bg-line-strong')} />)}
            </span>
            <span className="num text-[13px]">{t('sc.m.of', { n: r.matches, of: r.of })}</span>
            <span className="text-[12px] text-dim">{t('sc.m.matched')}</span>
          </span>
          <span className="flex flex-wrap gap-1.5 max-md:hidden">
            {r.hit.map((s) => <span key={s} className="rounded-full border border-line px-2 py-0.5 text-[11.5px] text-mut">{t(`sc.m.src.${s}`)}</span>)}
          </span>
          <span className="ml-auto flex-none text-right">
            <span className="num block text-[14px] font-medium">{compact(r.total)}</span>
            {r.last && <span className="num block text-[11.5px] text-dim">{t('sc.m.latest', { t: r.last })}</span>}
          </span>
        </button>
        <button type="button" onClick={onWatch} aria-pressed={watched} aria-label={watched ? t('sc.m.unwatch') : t('sc.m.watch')} title={watched ? t('sc.m.unwatch') : t('sc.m.watch')} className={clsx('grid h-9 w-9 flex-none place-items-center rounded-md transition-colors', watched ? 'text-accent-text' : 'text-dim hover:text-ink')}>
          <Star size={16} strokeWidth={1.75} fill={watched ? 'currentColor' : 'none'} />
        </button>
        <button type="button" onClick={onFlip} aria-hidden tabIndex={-1} className="grid h-9 w-7 flex-none place-items-center text-dim">
          <ChevronDown size={16} strokeWidth={1.75} className={clsx('transition-transform', open && 'rotate-180')} />
        </button>
      </div>
      {open && (
        <div className="fade-in grid gap-px border-t border-line bg-line lg:grid-cols-3">
          {chosen.map((s) => <Evidence key={s} s={s} r={r} f={f} />)}
        </div>
      )}
    </li>
  )
}

const ROLE_N = 4

function Evidence({ s, r, f }: { s: Source; r: MfRow; f: MfFilter }) {
  const { t, i18n } = useTranslation()
  const [all, setAll] = useState(false)
  const items = r.ev[s]
  const lim = f[minKey[s]]
  const head = (
    <p className="flex items-baseline justify-between gap-2 text-[12.5px]">
      <span className="font-medium text-ink">{t(`sc.m.src.${s}`)}</span>
      <span className="text-dim">{items.length ? t('sc.m.found', { n: items.length }) : ''}</span>
    </p>
  )
  if (!items.length)
    return (
      <div className="bg-surface px-4 py-3.5">
        {head}
        <p className="mt-2 text-[12.5px] text-dim">{t('sc.m.checkedNone', { v: compact(lim) })}</p>
      </div>
    )
  const list = all ? items : items.slice(0, ROLE_N)
  return (
    <div className="bg-surface px-4 py-3.5">
      {head}
      <ul className="mt-2.5 grid gap-2.5">
        {s === 'flow' &&
          r.ev.flow.slice(0, list.length).map((e, i) => (
            <li key={i} className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-[13.5px]">
                  <span className="num">{kStr(e.K)}</span> <span className={e.type === 'C' ? 'text-pos' : 'text-neg'}>{t(e.type === 'C' ? 'sc.call' : 'sc.put')}</span> <span className="num text-dim">· {fmtDate(e.exp, i18n.language)}</span>
                  <span className="num float-right font-medium">{compact(e.prem)}</span>
                </p>
                <p className="num mt-0.5 text-[12px] text-dim">
                  {t('sc.m.ev.flowLine', { n: n0(e.size), p: e.price.toFixed(2) })} · {t(`sc.m.ev.side.${e.side}`)}
                  {e.sweep && ` · ${t('sc.m.ev.sweep')}`}
                  {e.multi && ` · ${t('sc.m.ev.multi')}`} · {e.t}
                </p>
              </div>
              <Link to={calcLink(r.tk, e.type, e.K, e.exp)} title={t('sc.calc')} aria-label={t('sc.calc')} className="grid h-8 w-8 flex-none place-items-center rounded-md text-dim hover:bg-surface-2 hover:text-ink">
                <Calculator size={14} strokeWidth={1.75} />
              </Link>
            </li>
          ))}
        {s === 'dp' &&
          r.ev.dp.slice(0, list.length).map((e, i) => (
            <li key={i}>
              <p className="text-[13.5px]">
                <span className="num font-medium">{compact(e.value)}</span>
                <span className="num float-right text-[12px] text-dim">{e.t}</span>
              </p>
              <p className="num mt-0.5 text-[12px] text-dim">{t('sc.m.ev.dpLine', { n: n0(e.size), p: e.price.toFixed(2) })}</p>
            </li>
          ))}
        {s === 'ins' &&
          r.ev.ins.slice(0, list.length).map((e, i) => (
            <li key={i}>
              <p className="text-[13.5px]">
                {t(`sc.m.ev.role.${e.role}`)}
                <span className="num float-right font-medium">{compact(e.value)}</span>
              </p>
              <p className="num mt-0.5 text-[12px] text-dim">
                {t('sc.m.ev.insLine', { n: n0(e.shares), p: e.price.toFixed(2) })} · {t('sc.m.ev.traded', { d: fmtDate(e.tx, i18n.language) })} · {t('sc.m.ev.reported', { d: fmtDate(e.filed, i18n.language) })}
              </p>
            </li>
          ))}
      </ul>
      {items.length > ROLE_N && (
        <button type="button" onClick={() => setAll((a) => !a)} className="mt-2.5 text-[12.5px] text-mut underline-offset-4 hover:text-ink hover:underline">
          {all ? t('sc.m.less') : t('sc.m.more', { n: items.length - ROLE_N })}
        </button>
      )}
      {s === 'flow' && <p className="mt-2.5 text-[11.5px] leading-snug text-dim">{t('sc.m.sideTip')}</p>}
    </div>
  )
}

/* ─────────────── bits ─────────────── */

function Field({ label, tip, children }: { label: string; tip?: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="mb-1.5 flex items-center gap-1.5 text-[12.5px] text-mut">
        {label}
        {tip && <InfoTip text={tip} />}
      </p>
      {children}
    </div>
  )
}

function CheckRow({ checked, onChange, label, tip, strong }: { checked: boolean; onChange: (v: boolean) => void; label: string; tip?: string; strong?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <button type="button" role="checkbox" aria-checked={checked} onClick={() => onChange(!checked)} className={clsx('inline-flex items-center gap-2.5 text-left', strong ? 'text-[14.5px] font-medium' : 'text-[13.5px] text-mut hover:text-ink')}>
        <span className={clsx('grid h-4 w-4 flex-none place-items-center rounded-[4px] border transition-colors', checked ? 'border-accent bg-accent text-accent-ink' : 'border-line-strong bg-bg')}>{checked && <Check size={11} strokeWidth={3} />}</span>
        {label}
      </button>
      {tip && <InfoTip text={tip} />}
    </span>
  )
}

function Stat({ label, value, sub, tip }: { label: string; value: string; sub?: string; tip?: string }) {
  return (
    <div className="bg-surface px-3 py-3 sm:px-4">
      <dt className="flex items-center gap-1 text-[11.5px] leading-tight text-dim sm:text-[12px]">
        {label}
        {tip && <InfoTip text={tip} className="max-sm:hidden" />}
      </dt>
      <dd className="num mt-1 text-[16px] sm:text-[18px]">{value}</dd>
      {sub && <p className="text-[11px] text-dim">{sub}</p>}
    </div>
  )
}

function Empty({ text }: { text: string }) {
  return <p className="rounded-xl border border-dashed border-line-strong px-5 py-10 text-center text-[14px] text-mut">{text}</p>
}
