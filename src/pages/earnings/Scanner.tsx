import { clsx } from 'clsx'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, Check, ChevronRight, Clock, Search, Star, X } from 'lucide-react'
import { Tag } from '../../components/ui'
import { InfoTip, Segmented, Sheet, usePhone } from '../../components/controls'
import { fmtDate } from '../../lib/market'
import {
  GATES, ITEMS, IV_MIN, UPDATED, band, checks, closeBefore, daysTo, gates, lightOf, passCount, ratioOf, reasonOf,
  type GateState, type Item, type Light,
} from './data'

const LIGHTS: Light[] = ['green', 'yellow', 'red']
const dotCls: Record<Light, string> = { green: 'bg-pos', yellow: 'bg-accent', red: 'bg-neg' }
const txtCls: Record<Light, string> = { green: 'text-pos', yellow: 'text-accent-text', red: 'text-neg' }
const gateCls: Record<GateState, string> = { pass: 'bg-pos', pending: 'bg-accent/70', fail: 'bg-neg' }
type Period = 'all' | 'today' | 'tomorrow' | 'd7' | 'd14' | 'watch'

/* watchlist in localStorage, like the original (bf_watch) */
function useWatch() {
  const [w, setW] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('ouz_er_watch') || '[]')
    } catch {
      return []
    }
  })
  const toggle = (tk: string) =>
    setW((cur) => {
      const n = cur.includes(tk) ? cur.filter((x) => x !== tk) : [...cur, tk]
      localStorage.setItem('ouz_er_watch', JSON.stringify(n))
      return n
    })
  return { w, toggle }
}

export function useWhen() {
  const { t, i18n } = useTranslation()
  return (x: Item, long = false) => {
    const d = daysTo(x.date)
    const rel = d === 0 ? t('er.today') : d === 1 ? t('er.tomorrow') : t('er.inDays', { n: d })
    const date = fmtDate(x.date, i18n.language)
    return long ? `${date} · ${t(`er.when.${x.when}`)}` : { date, rel, when: t(`er.when.${x.when}`) }
  }
}

function GateDots({ x }: { x: Item }) {
  const { t } = useTranslation()
  const g = gates(x)
  return (
    <span className="flex items-center gap-[3px]" aria-label={t('er.precheck', { n: passCount(x) })}>
      {GATES.map((id) => (
        <i key={id} title={`${t(`er.gate.${id}.name`)}: ${t(`er.gstate.${g[id]}`)}`} className={clsx('h-2.5 w-2.5 rounded-full', gateCls[g[id]])} />
      ))}
    </span>
  )
}

function Ratio({ x }: { x: Item }) {
  const r = ratioOf(x)
  if (r == null) return <span className="text-dim">—</span>
  return <span className={clsx('num', r >= IV_MIN ? 'text-ink' : 'text-neg')}>{r.toFixed(2)}×</span>
}

/* ── detail: side panel on desktop, bottom sheet on phones ── */
function Detail({ x, onClose, watched, onWatch }: { x: Item; onClose: () => void; watched: boolean; onWatch: () => void }) {
  const { t, i18n } = useTranslation()
  const when = useWhen()
  const L = lightOf(x)
  const g = gates(x)
  const b = band(x)
  const r = ratioOf(x)
  const ch = checks(x)
  const official = ch.filter((c) => c === 'PASS').length
  const w = when(x) as { date: string; rel: string; when: string }
  const gateText = (id: (typeof GATES)[number]) => {
    const s = g[id]
    if (id === 'band' && s === 'pass' && b) return t('er.gate.band.pass', { l: `$${b.L.toFixed(2)}`, u: `$${b.U.toFixed(2)}` })
    if (id === 'iv' && r != null) return t(`er.gate.iv.${s}`, { v: r.toFixed(2) })
    if (id === 'time' && s === 'pass') return t('er.gate.time.pass', { w: w.when })
    return t(`er.gate.${id}.${s}`)
  }
  const verdict =
    L === 'green'
      ? t('er.verdict.green', { d: fmtDate(closeBefore(x), i18n.language) })
      : L === 'yellow'
        ? t('er.verdict.yellow', { r: t(`er.reason.${reasonOf(x)}`) })
        : t('er.verdict.red', { r: t(`er.reason.${reasonOf(x)}`) })
  const vcState = x.ivE != null ? x.vc.state : 'insufficient'

  return (
    <div>
      <div className="flex items-start justify-between gap-4 px-5 pt-1 md:pt-5">
        <div>
          <div className="flex items-baseline gap-2.5">
            <span className="text-[22px] font-semibold leading-none">{x.tk}</span>
            <span className="text-[14px] text-mut">{x.name}</span>
          </div>
          <div className="mt-2 text-[13px] text-mut">
            {w.date} · {w.when} · <span className={x.confirmed ? '' : 'text-accent-text'}>{x.confirmed ? t('er.confirmed') : t('er.estimated')}</span>
          </div>
        </div>
        <button type="button" onClick={onWatch} aria-pressed={watched} title={t('er.watch')} className={clsx('grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-line transition-colors', watched ? 'text-accent-text' : 'text-dim hover:text-ink')}>
          <Star size={16} strokeWidth={1.75} fill={watched ? 'currentColor' : 'none'} />
        </button>
      </div>

      <div className={clsx('mx-5 mt-4 rounded-lg border px-4 py-3', L === 'green' ? 'border-pos/30 bg-pos/6' : L === 'yellow' ? 'border-accent/40 bg-accent-soft' : 'border-neg/30 bg-neg/6')}>
        <div className={clsx('flex items-center gap-2 text-[13px] font-medium', txtCls[L])}>
          <i className={clsx('h-2 w-2 rounded-full', dotCls[L])} />
          {t(`er.light.${L}`)}
        </div>
        <p className="mt-1 text-[14px] leading-snug">{verdict}</p>
      </div>

      <dl className="mx-5 mt-4 grid grid-cols-2 overflow-hidden rounded-lg border border-line [&>div:nth-child(2n)]:border-l [&>div:nth-child(n+3)]:border-t [&>div]:border-line">
        <Fact label={t('er.f.price')} value={`$${x.S.toFixed(2)}`} />
        <Fact label={t('er.f.range')} tip={t('er.f.rangeTip')} value={b ? `$${b.L.toFixed(0)}–$${b.U.toFixed(0)}` : '—'} sub={b ? `±${(b.move * 100).toFixed(1)}%` : t('er.f.later')} />
        <Fact label={t('er.f.ratio')} tip={t('er.f.ratioTip')} value={r != null ? `${r.toFixed(2)}×` : '—'} cls={r != null && r < IV_MIN ? 'text-neg' : ''} sub={r != null ? `IV ${x.ivE}% / ${x.iv30}%` : t('er.f.later')} />
        <Fact label={t('er.f.calm')} tip={t('er.f.calmTip')} value={t(`er.vc.${vcState}`)} small />
      </dl>

      <section className="mt-5 px-5">
        <h3 className="flex items-center gap-2 text-[13.5px] font-medium">
          {t('er.precheck', { n: passCount(x) })}
          <InfoTip text={t('er.precheckTip')} align="left" />
        </h3>
        <ul className="mt-2">
          {GATES.map((id) => (
            <li key={id} className="flex gap-3 border-t border-line py-2.5 first:border-t-0">
              <StateIcon s={g[id]} />
              <div className="min-w-0">
                <div className="text-[13.5px]">{t(`er.gate.${id}.name`)}</div>
                <div className="text-[12.5px] leading-snug text-mut">{gateText(id)}</div>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <details className="group mx-5 mt-3 rounded-lg border border-line">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-[13.5px] font-medium [&::-webkit-details-marker]:hidden">
          <span>{t('er.official', { n: official })}</span>
          <ChevronRight size={15} className="text-dim transition-transform group-open:rotate-90" />
        </summary>
        <p className="px-4 text-[12.5px] leading-snug text-mut">{t('er.officialLead')}</p>
        <ol className="mt-2 px-4 pb-3">
          {ch.map((c, i) => (
            <li key={i} className="flex items-baseline justify-between gap-3 border-t border-line py-2 text-[12.5px] first:border-t-0">
              <span className="flex gap-2">
                <span className="num w-5 shrink-0 text-dim">{i + 1}</span>
                <span>{t(`er.checks.${i}`)}</span>
              </span>
              <span className={clsx('shrink-0 whitespace-nowrap', c === 'PASS' ? 'text-pos' : c === 'FAIL' ? 'text-neg' : 'text-dim')}>{t(`er.cstate.${c}`)}</span>
            </li>
          ))}
        </ol>
      </details>

      <div className="sticky bottom-0 mt-5 grid gap-2 border-t border-line bg-surface px-5 py-4">
        <Link to={`/earnings/${x.tk}`} onClick={onClose} className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-accent text-[14.5px] font-medium text-accent-ink transition-opacity hover:opacity-90">
          {t('er.analyse')} <ArrowRight size={16} strokeWidth={2} />
        </Link>
        <p className="text-center text-[11.5px] text-dim">{t('er.notAdvice')}</p>
      </div>
    </div>
  )
}

function Fact({ label, value, sub, tip, cls, small }: { label: string; value: string; sub?: string; tip?: string; cls?: string; small?: boolean }) {
  return (
    <div className="px-3.5 py-3">
      <dt className="flex items-center gap-1.5 text-[11.5px] text-dim">
        {label}
        {tip && <InfoTip text={tip} align="left" />}
      </dt>
      <dd className={clsx('mt-1 leading-tight', small ? 'text-[14px]' : 'num text-[16px]', cls)}>{value}</dd>
      {sub && <dd className="num mt-0.5 text-[11.5px] text-dim">{sub}</dd>}
    </div>
  )
}

export function StateIcon({ s }: { s: GateState }) {
  const cls = 'mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full'
  if (s === 'pass') return <span className={clsx(cls, 'bg-pos/15 text-pos')}><Check size={12} strokeWidth={2.5} /></span>
  if (s === 'fail') return <span className={clsx(cls, 'bg-neg/15 text-neg')}><X size={12} strokeWidth={2.5} /></span>
  return <span className={clsx(cls, 'bg-accent-soft text-accent-text')}><Clock size={12} strokeWidth={2.25} /></span>
}

function Panel({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  const phone = usePhone()
  useEffect(() => {
    if (!open || phone) return
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  }, [open, phone, onClose])
  if (phone) return <Sheet open={open} onClose={onClose}>{children}</Sheet>
  if (!open) return null
  return (
    <div className="fixed inset-0 z-[60]">
      <div className="fade-in absolute inset-0 bg-black/25" onClick={onClose} aria-hidden />
      <aside role="dialog" aria-modal="true" className="sheet-right absolute bottom-0 right-0 top-0 w-[440px] overflow-y-auto border-l border-line-strong bg-surface shadow-[-20px_0_50px_-20px_rgb(0_0_0/0.4)]">
        <button type="button" onClick={onClose} aria-label="Close" className="absolute right-3 top-3 z-10 grid h-9 w-9 place-items-center rounded-lg text-dim hover:bg-surface-2 hover:text-ink">
          <X size={17} strokeWidth={1.75} />
        </button>
        {children}
      </aside>
    </div>
  )
}

/* ── page ── */
export default function Scanner() {
  const { t, i18n } = useTranslation()
  const when = useWhen()
  const { w, toggle } = useWatch()
  const [q, setQ] = useState('')
  const [light, setLight] = useState<Light | 'all'>('all')
  const [period, setPeriod] = useState<Period>('all')
  const [open, setOpen] = useState<string | null>(null)

  const counts = useMemo(() => {
    const c = { all: ITEMS.length, green: 0, yellow: 0, red: 0 }
    for (const x of ITEMS) c[lightOf(x)]++
    return c
  }, [])

  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    return ITEMS.filter((x) => {
      const d = daysTo(x.date)
      if (d < 0) return false
      if (s && !x.tk.toLowerCase().startsWith(s) && !x.name.toLowerCase().includes(s)) return false
      if (light !== 'all' && lightOf(x) !== light) return false
      if (period === 'today' && d !== 0) return false
      if (period === 'tomorrow' && d !== 1) return false
      if (period === 'd7' && d > 7) return false
      if (period === 'd14' && d > 14) return false
      if (period === 'watch' && !w.includes(x.tk)) return false
      return true
    }).sort((a, b) => a.date.localeCompare(b.date) || passCount(b) - passCount(a) || (a.when === 'bmo' ? -1 : 1) - (b.when === 'bmo' ? -1 : 1) || b.cap - a.cap)
  }, [q, light, period, w])

  const cur = ITEMS.find((x) => x.tk === open) ?? null
  const updated = new Date(UPDATED).toLocaleTimeString(i18n.language === 'en' ? 'en-US' : i18n.language, { hour: '2-digit', minute: '2-digit', timeZone: 'America/New_York' })

  return (
    <div className="wrap pb-20 pt-6 sm:pt-10">
      {/* intro */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-12 lg:gap-8">
        <div className="flex items-center gap-2 text-[13px] text-dim lg:col-span-3 lg:flex-col lg:items-start lg:pt-3">
          {t('nav.items.earnings.t')} <Tag pro>Pro</Tag>
        </div>
        <div className="lg:col-span-9">
          <h1 className="display text-[34px] leading-[1.06] sm:text-[48px]">{t('er.title')}</h1>
          <p className="mt-3 max-w-[640px] text-[15.5px] leading-relaxed text-mut">{t('er.lead')}</p>
          <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-dim">
            <i className="h-1.5 w-1.5 rounded-full bg-pos" />
            {t('er.updated', { t: updated })} · {t('calc.sample')}
          </p>
        </div>
      </div>

      {/* status tiles = filter */}
      <div role="radiogroup" aria-label={t('er.filter')} className="mt-8 grid grid-cols-2 gap-2 md:grid-cols-4">
        {(['all', ...LIGHTS] as const).map((k) => {
          const on = light === k
          return (
            <button
              key={k}
              role="radio"
              aria-checked={on}
              onClick={() => setLight(k)}
              className={clsx('rounded-xl border p-3.5 text-left transition-colors sm:p-4', on ? 'border-accent bg-accent-soft' : 'border-line bg-surface hover:border-line-strong')}
            >
              <span className="flex items-center gap-2 text-[12.5px] text-mut">
                {k !== 'all' && <i className={clsx('h-2 w-2 rounded-full', dotCls[k])} />}
                {k === 'all' ? t('er.allReports') : t(`er.light.${k}`)}
              </span>
              <span className="num mt-1.5 block text-[26px] leading-none">{counts[k]}</span>
            </button>
          )
        })}
      </div>
      <p className="mt-3 flex items-start gap-2 text-[12.5px] leading-snug text-dim">
        <span>{t('er.readyNote')}</span>
        <InfoTip text={t('er.readyTip')} />
      </p>

      {/* search + period */}
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <label className="relative block sm:w-[280px]">
          <Search size={15} strokeWidth={1.75} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-dim" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('er.search')} aria-label={t('er.search')} spellCheck={false} className="h-10 w-full rounded-lg border border-line-strong bg-bg pl-9 pr-3 text-[14px] outline-none placeholder:text-dim focus:border-mut" />
        </label>
        <div className="-mx-5 overflow-x-auto px-5 sm:mx-0 sm:px-0">
          <Segmented
            label={t('er.period')}
            value={period}
            onChange={setPeriod}
            options={(['all', 'today', 'tomorrow', 'd7', 'd14', 'watch'] as Period[]).map((p) => ({ value: p, label: p === 'watch' ? <span className="inline-flex items-center gap-1"><Star size={12} strokeWidth={2} />{t('er.p.watch')}</span> : t(`er.p.${p}`) }))}
          />
        </div>
      </div>

      {/* grouped list */}
      <div className="mt-6 grid gap-6">
        {LIGHTS.map((L) => {
          const rows = list.filter((x) => lightOf(x) === L)
          if (!rows.length) return null
          return (
            <section key={L} className="overflow-hidden rounded-xl border border-line bg-surface">
              <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-line px-4 py-3 sm:px-5">
                <h2 className={clsx('flex items-center gap-2 text-[14.5px] font-medium', txtCls[L])}>
                  <i className={clsx('h-2 w-2 rounded-full', dotCls[L])} />
                  {t(`er.light.${L}`)} <span className="num text-dim">{rows.length}</span>
                </h2>
                <p className="text-[12.5px] text-dim">{t(`er.group.${L}`)}</p>
              </header>
              {/* desktop header */}
              <div className="hidden grid-cols-[28px_minmax(0,2.2fr)_minmax(0,1.6fr)_minmax(0,1.3fr)_minmax(0,0.9fr)_minmax(0,1.4fr)_minmax(0,1.6fr)_20px] gap-x-4 border-b border-line px-5 py-2 text-[11.5px] text-dim md:grid">
                <span />
                <span>{t('er.col.company')}</span>
                <span>{t('er.col.report')}</span>
                <span>{t('er.col.precheck')}</span>
                <span className="flex items-center gap-1">{t('er.col.ratio')}<InfoTip text={t('er.f.ratioTip')} /></span>
                <span className="flex items-center gap-1">{t('er.col.range')}<InfoTip text={t('er.f.rangeTip')} /></span>
                <span>{t('er.col.status')}</span>
                <span />
              </div>
              <ul>
                {rows.map((x) => {
                  const wv = when(x) as { date: string; rel: string; when: string }
                  const b = band(x)
                  const watched = w.includes(x.tk)
                  const status = L === 'green' ? t('er.reason.finalWindow', { d: fmtDate(closeBefore(x), i18n.language) }) : t(`er.reason.${reasonOf(x)}`)
                  return (
                    <li key={x.tk} className="border-b border-line last:border-b-0">
                      <div className="grid grid-cols-[28px_minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-3 transition-colors hover:bg-surface-2/60 md:grid-cols-[28px_minmax(0,2.2fr)_minmax(0,1.6fr)_minmax(0,1.3fr)_minmax(0,0.9fr)_minmax(0,1.4fr)_minmax(0,1.6fr)_20px] md:gap-x-4 md:px-5">
                        <button type="button" onClick={() => toggle(x.tk)} aria-pressed={watched} aria-label={t('er.watch')} className={clsx('grid h-7 w-7 place-items-center rounded-md', watched ? 'text-accent-text' : 'text-dim hover:text-ink')}>
                          <Star size={15} strokeWidth={1.75} fill={watched ? 'currentColor' : 'none'} />
                        </button>
                        <button type="button" onClick={() => setOpen(x.tk)} className="min-w-0 text-left md:contents">
                          <span className="block min-w-0">
                            <span className="text-[14.5px] font-semibold">{x.tk}</span>
                            <span className="ml-2 text-[13px] text-mut md:ml-0 md:block md:truncate">{x.name}</span>
                            {/* phone second line */}
                            <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-mut md:hidden">
                              <span>{wv.date} · {wv.when}</span>
                              <GateDots x={x} />
                              <span className={txtCls[L]}>{status}</span>
                            </span>
                          </span>
                          <span className="hidden text-[13px] md:block">
                            <span className="num">{wv.date}</span> <span className="text-dim">· {wv.rel}</span>
                            <span className="block text-[12px] text-dim">{wv.when}{!x.confirmed && <span className="text-accent-text"> · {t('er.estimated')}</span>}</span>
                          </span>
                          <span className="hidden items-center gap-2 md:flex">
                            <GateDots x={x} />
                            <span className="num text-[12px] text-dim">{passCount(x)}/7</span>
                          </span>
                          <span className="hidden text-[13.5px] md:block"><Ratio x={x} /></span>
                          <span className="num hidden text-[13px] md:block">{b ? <>${b.L.toFixed(0)}–${b.U.toFixed(0)}<span className="block text-[11.5px] text-dim">±{(b.move * 100).toFixed(1)}%</span></> : <span className="text-dim">—</span>}</span>
                          <span className={clsx('hidden text-[13px] leading-snug md:block', txtCls[L])}>{status}</span>
                        </button>
                        <span className="flex items-center gap-2 md:contents">
                          <span className={clsx('num rounded-md border border-line px-2 py-0.5 text-[12px] md:hidden', daysTo(x.date) <= 1 ? 'text-accent-text' : 'text-mut')}>{wv.rel}</span>
                          <button type="button" onClick={() => setOpen(x.tk)} aria-label={t('er.details')} className="text-dim hover:text-ink">
                            <ChevronRight size={17} strokeWidth={1.75} />
                          </button>
                        </span>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </section>
          )
        })}
        {list.length === 0 && (
          <p className="rounded-xl border border-dashed border-line-strong px-4 py-10 text-center text-[14px] text-dim">{period === 'watch' ? t('er.emptyWatch') : t('er.empty')}</p>
        )}
      </div>

      <p className="mt-8 max-w-[860px] text-[12px] leading-relaxed text-dim">{t('er.disclaimer')}</p>

      <Panel open={!!cur} onClose={() => setOpen(null)}>
        {cur && <Detail x={cur} onClose={() => setOpen(null)} watched={w.includes(cur.tk)} onWatch={() => toggle(cur.tk)} />}
      </Panel>
    </div>
  )
}
