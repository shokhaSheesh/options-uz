import { clsx } from 'clsx'
import { useMemo, useRef, useState, type PointerEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ChevronDown, Search } from 'lucide-react'
import { InfoTip, Segmented, Select } from '../../components/controls'
import { Tag, btn } from '../../components/ui'
import { fmtDate, getTicker } from '../../lib/market'
import { Card } from '../backtest/Results'
import { NotFound } from '../states/Pages'
import { KINDS, QUARTERS, Q_DEFAULT, SHOWN, STATUSES, STOCKS, compactN, deadline, fullN, qLabel, query, rows, summary, type Kind, type Query, type Row, type Sort, type Status, type Summary } from './data'

const PAGE = 25
const COLORS = ['var(--accent)', 'color-mix(in oklab, var(--accent) 72%, var(--surface))', 'color-mix(in oklab, var(--accent) 50%, var(--surface))', 'color-mix(in oklab, var(--accent) 34%, var(--surface))', 'color-mix(in oklab, var(--accent) 22%, var(--surface))']
const pct = (v: number, d = 1) => `${(v * 100).toFixed(d)}%`
const pctS = (v: number, d = 1) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(d)}%`

export default function Institutions() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const nav = useNavigate()
  const { tk: raw } = useParams()
  const tk = (raw ?? 'NVDA').toUpperCase()
  const ok = STOCKS.includes(tk)
  const [q, setQ] = useState(QUARTERS[QUARTERS.length - 1])
  const all = useMemo(() => (ok ? rows(tk, q) : []), [ok, tk, q])
  const S = useMemo(() => (ok ? summary(tk, q) : null), [ok, tk, q])
  if (!S) return <NotFound />
  const name = getTicker(tk)?.name ?? tk
  const dh = S.holders - S.holdersPrev
  const last = S.byQ[S.byQ.length - 1]
  const net = last.hfBuy - last.hfSell

  return (
    <div className="wrap pb-24 pt-5 sm:pt-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2.5 text-[26px] font-semibold leading-none sm:text-[30px]">
            {t('in.title')} <Tag pro>Pro</Tag>
          </h1>
          <p className="mt-2 max-w-[640px] text-[13.5px] text-mut">{t('in.subtitle')}</p>
        </div>
        <span className="rounded-md border border-line px-2.5 py-1.5 text-[12px] text-dim">{t('bt.sample')}</span>
      </div>

      <section className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-4 rounded-xl border border-line bg-surface p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-[1.2fr_1fr_1.4fr]">
        <div className="min-w-0">
          <p className="mb-1.5 text-[12px] text-dim">{t('in.stock')}</p>
          <Select label={t('in.stock')} value={tk} onChange={(v) => nav(`/institutions/${v}`, { replace: true })} options={STOCKS.map((x) => ({ value: x, label: x, hint: getTicker(x)?.short }))} className="w-full" buttonClass="h-10 rounded-lg border-line-strong px-3 text-[14px]" />
        </div>
        <div className="min-w-0">
          <p className="mb-1.5 flex items-center gap-1.5 text-[12px] text-dim">{t('in.quarter')}<InfoTip text={t('in.quarterTip')} /></p>
          <Select label={t('in.quarter')} value={q} onChange={setQ} options={[...SHOWN].reverse().map((x) => ({ value: x, label: qLabel(x), hint: fmtDate(x, lang, true) }))} className="w-full" buttonClass="h-10 rounded-lg border-line-strong px-3 text-[14px]" />
        </div>
        <div className="min-w-0 text-[12.5px] text-mut sm:col-span-2 lg:col-span-1 lg:self-end">
          <p>{t('in.asOf', { d: fmtDate(q, lang, true) })}</p>
          <p className="mt-0.5 text-dim">{t('in.filed', { a: fmtDate(S.filedFrom, lang), b: fmtDate(S.filedTo, lang), d: fmtDate(deadline(q), lang, true) })}</p>
        </div>
      </section>

      {/* in short */}
      <section className="mt-4 rounded-xl border border-line bg-surface p-4 sm:p-5">
        <p className="text-[12px] text-dim">{name}</p>
        <p className="mt-1.5 text-[15px] leading-relaxed">
          {t('in.s.own', { tk, v: pct(S.instPct, 0) })}{' '}
          {t(dh > 0 ? 'in.s.more' : dh < 0 ? 'in.s.fewer' : 'in.s.same', { n: S.holders, d: Math.abs(dh), date: fmtDate(q, lang, true) })}{' '}
          {t(net >= 0 ? 'in.s.hfBuy' : 'in.s.hfSell', { b: compactN(last.hfBuy), s: compactN(last.hfSell) })}
        </p>
        <p className="mt-2 text-[12.5px] text-mut">{t('in.s.note')}</p>
      </section>

      <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
        <Card title={<>{t('in.c.own')} <span className="font-normal text-dim">· {qLabel(q)}</span></>}>
          <Donut S={S} />
        </Card>
        <Card title={t('in.c.holders')}>
          <QBars data={S.byQ.map((x) => ({ q: x.q, v: x.holders }))} fmt={(v) => String(Math.round(v))} label={t('in.c.holdersS')} />
          <p className="mt-3 text-[12.5px] text-mut">{t('in.c.holdersNote')}</p>
        </Card>
      </div>
      <Card className="mt-4" title={<>{t('in.c.hf')} <InfoTip text={t('in.c.hfTip')} /></>}>
        <Flow S={S} tk={tk} />
      </Card>

      <FundTable all={all} tk={tk} q={q} />

      <p className="mt-6 text-[12px] text-dim">{t('in.disc')}</p>
    </div>
  )
}

/* ── who owns it ── */
function Donut({ S }: { S: Summary }) {
  const { t } = useTranslation()
  const segs = [
    ...S.top.map((x, i) => ({ name: x.name, v: x.pct, c: COLORS[i] })),
    { name: t('in.c.otherInst'), v: S.otherPct, c: 'var(--mut)' },
    { name: t('in.c.rest'), v: Math.max(0, 1 - S.instPct), c: 'var(--surface-2)' },
  ]
  const R = 90
  const r = 60
  const C = 100
  let a = -Math.PI / 2
  const paths = segs.map((s) => {
    const da = s.v * Math.PI * 2
    const a2 = a + Math.max(0, da - 0.012)
    const p = (rr: number, tt: number) => [C + rr * Math.cos(tt), C + rr * Math.sin(tt)]
    const lg = a2 - a > Math.PI ? 1 : 0
    const [x1, y1] = p(R, a)
    const [x2, y2] = p(R, a2)
    const [x3, y3] = p(r, a2)
    const [x4, y4] = p(r, a)
    const d = `M${x1},${y1} A${R},${R} 0 ${lg} 1 ${x2},${y2} L${x3},${y3} A${r},${r} 0 ${lg} 0 ${x4},${y4} Z`
    a += da
    return { d, ...s }
  })
  return (
    <div className="grid items-center gap-5 sm:grid-cols-[180px_minmax(0,1fr)]">
      <div className="relative mx-auto w-[180px]">
        <svg viewBox="0 0 200 200" className="block w-full" role="img" aria-label={t('in.c.own')}>
          {paths.map((s) => (
            <path key={s.name} d={s.d} fill={s.c} stroke="var(--line)" strokeWidth={s.c === 'var(--surface-2)' ? 1 : 0}><title>{`${s.name}: ${pct(s.v)}`}</title></path>
          ))}
        </svg>
        <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
          <b className="num text-[22px] font-semibold">{pct(S.instPct, 0)}</b>
          <span className="text-[11px] text-dim">{t('in.c.inFunds')}</span>
        </div>
      </div>
      <ul className="grid gap-1.5 text-[13px]">
        {segs.map((s) => (
          <li key={s.name} className="flex items-center gap-2">
            <i className="h-2.5 w-2.5 flex-none rounded-sm border border-line" style={{ background: s.c }} />
            <span className="min-w-0 flex-1 truncate">{s.name}</span>
            <b className="num font-medium">{pct(s.v)}</b>
          </li>
        ))}
      </ul>
    </div>
  )
}

/* ── simple quarter bars with a readout ── */
function QBars({ data, fmt, label, h = 150 }: { data: { q: string; v: number }[]; fmt: (v: number) => string; label: string; h?: number }) {
  const [hi, setHi] = useState<number | null>(null)
  const mx = Math.max(...data.map((d) => d.v))
  const mn = Math.min(...data.map((d) => d.v))
  const lo = Math.max(0, mn - (mx - mn) * 1.2)
  const k = hi ?? data.length - 1
  const dv = k > 0 ? data[k].v - data[k - 1].v : null
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-baseline gap-x-3 text-[12.5px]">
        <span className="num text-dim">{qLabel(data[k].q)}</span>
        <span className="text-mut">{label} <b className="num font-medium text-ink">{fmt(data[k].v)}</b></span>
        {dv != null && <span className={clsx('num', dv > 0 ? 'text-pos' : dv < 0 ? 'text-neg' : 'text-dim')}>{dv > 0 ? '+' : dv < 0 ? '−' : '±'}{fmt(Math.abs(dv))}</span>}
      </div>
      <div className="flex items-end gap-1.5" style={{ height: h }} onPointerLeave={() => setHi(null)}>
        {data.map((d, i) => (
          <div key={d.q} className="flex h-full flex-1 items-end" onPointerEnter={() => setHi(i)}>
            <i className={clsx('block w-full rounded-t', i === k ? 'bg-accent' : 'bg-accent/45')} style={{ height: `${Math.max(4, ((d.v - lo) / (mx - lo || 1)) * 100)}%` }} />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex gap-1.5 text-[10.5px] text-dim">
        {data.map((d) => (
          <span key={d.q} className="num flex-1 truncate text-center">{qLabel(d.q).replace(' 20', " '")}</span>
        ))}
      </div>
    </div>
  )
}

/* ── hedge fund buying and selling + price ── */
function Flow({ S, tk }: { S: Summary; tk: string }) {
  const { t } = useTranslation()
  const [hi, setHi] = useState<number | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const d = S.byQ.slice(1)
  const mx = Math.max(...d.flatMap((x) => [x.hfBuy, x.hfSell]), 1)
  const pMin = Math.min(...d.map((x) => x.price))
  const pMax = Math.max(...d.map((x) => x.price))
  const k = hi ?? d.length - 1
  const H = 180
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const r = box.current!.getBoundingClientRect()
    setHi(Math.max(0, Math.min(d.length - 1, Math.floor(((e.clientX - r.left) / r.width) * d.length))))
  }
  const W = 700
  const py = (p: number) => 10 + (1 - (p - pMin) / (pMax - pMin || 1)) * 60
  const line = d.map((x, i) => `${i ? 'L' : 'M'}${(((i + 0.5) / d.length) * W).toFixed(1)} ${py(x.price).toFixed(1)}`).join('')
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-[12.5px]">
        <span className="num text-dim">{qLabel(d[k].q)}</span>
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-pos/70" /><span className="text-mut">{t('in.c.bought')}</span><b className="num font-medium">{compactN(d[k].hfBuy)}</b></span>
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-neg/70" /><span className="text-mut">{t('in.c.sold')}</span><b className="num font-medium">{compactN(d[k].hfSell)}</b></span>
        <span className="flex items-center gap-1.5"><i className="h-0.5 w-3 bg-ink/60" /><span className="text-mut">{t('in.c.price', { tk })}</span><b className="num font-medium">${d[k].price.toFixed(2)}</b></span>
      </div>
      <div ref={box} onPointerMove={move} onPointerLeave={() => setHi(null)} className="touch-pan-y">
        <svg viewBox={`0 0 ${W} 80`} preserveAspectRatio="none" className="block h-[70px] w-full" aria-hidden>
          <path d={line} fill="none" stroke="var(--ink)" strokeOpacity=".55" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        </svg>
        <div className="relative mt-1 flex gap-2" style={{ height: H }}>
          <i className="absolute inset-x-0 top-1/2 h-px bg-line-strong" />
          {d.map((x, i) => (
            <div key={x.q} className={clsx('relative flex-1 rounded', i === k && 'bg-ink/[0.04]')}>
              <i className="absolute inset-x-[18%] bottom-1/2 rounded-t bg-pos/70" style={{ height: `${(x.hfBuy / mx) * 48}%` }} />
              <i className="absolute inset-x-[18%] top-1/2 rounded-b bg-neg/70" style={{ height: `${(x.hfSell / mx) * 48}%` }} />
            </div>
          ))}
        </div>
      </div>
      <div className="mt-1.5 flex gap-2 text-[10.5px] text-dim">
        {d.map((x) => (
          <span key={x.q} className="num flex-1 truncate text-center">{qLabel(x.q).replace(' 20', " '")}</span>
        ))}
      </div>
      <p className="mt-3 text-[12.5px] text-mut">{t('in.c.hfNote')}</p>
    </div>
  )
}

/* ── the funds ── */
function FundTable({ all, tk, q }: { all: Row[]; tk: string; q: string }) {
  const { t, i18n } = useTranslation()
  const [f, setF] = useState<Query>(Q_DEFAULT)
  const [shown, setShown] = useState(PAGE)
  const [open, setOpen] = useState<string | null>(null)
  const { list, counts } = useMemo(() => query(all, f), [all, f])
  const set = (p: Partial<Query>) => (setF((x) => ({ ...x, ...p })), setShown(PAGE))
  const sortBy = (k: Sort) => set(f.sort === k ? { dir: f.dir === 'desc' ? 'asc' : 'desc' } : { sort: k, dir: k === 'name' ? 'asc' : 'desc' })
  const kinds: (Kind | 'all' | 'known')[] = ['all', ...KINDS, 'known']
  const Th = ({ k, tip, right = true }: { k: Sort; tip?: string; right?: boolean }) => (
    <th className={clsx('px-3 pb-2 font-normal', right ? 'text-right' : 'text-left')}>
      <button type="button" onClick={() => sortBy(k)} className={clsx('inline-flex items-center gap-1 hover:text-ink', f.sort === k ? 'text-ink' : 'text-dim')}>
        {t(`in.col.${k}`)}
        {f.sort === k && <span aria-hidden>{f.dir === 'desc' ? '↓' : '↑'}</span>}
      </button>
      {tip && <InfoTip text={tip} className="ml-1 align-middle" />}
    </th>
  )
  return (
    <Card className="mt-4" title={<>{t('in.t.title', { tk })} <span className="font-normal text-dim">· {qLabel(q)}</span></>}>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
        <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] sm:-mx-5 sm:px-5">
          {kinds.map((k) => (
            <button key={k} type="button" onClick={() => set({ kind: k })} aria-pressed={f.kind === k} className={clsx('shrink-0 whitespace-nowrap rounded-full border px-3 py-1 text-[12.5px] transition-colors', f.kind === k ? 'border-accent bg-accent/[0.06] text-ink' : 'border-line text-mut hover:border-line-strong hover:text-ink')}>
              {t(`in.kind.${k}`)}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="-mx-4 flex min-w-0 max-w-full gap-1 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
            {(['all', ...STATUSES] as (Status | 'all')[]).map((s) => (
              <button key={s} type="button" onClick={() => set({ status: s })} aria-pressed={f.status === s} className={clsx('flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1.5 text-[12.5px] transition-colors', f.status === s ? 'bg-surface-2 text-ink' : 'text-mut hover:text-ink')}>
                {t(`in.st.${s}`)} <span className="num text-[11.5px] text-dim">{counts[s]}</span>
              </button>
            ))}
          </div>
          <label className="relative ml-auto w-full sm:w-[240px]">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-dim" aria-hidden />
            <input value={f.q} onChange={(e) => set({ q: e.target.value })} placeholder={t('in.t.search')} aria-label={t('in.t.search')} className="h-9 w-full rounded-lg border border-line-strong bg-transparent pl-8 pr-3 text-[13.5px] outline-none placeholder:text-dim focus:border-accent" />
          </label>
        </div>
      </div>

      {!list.length ? (
        <div className="py-10 text-center">
          <p className="text-[14px] text-mut">{t('in.t.none')}</p>
          <button type="button" onClick={() => set(Q_DEFAULT)} className={clsx(btn('secondary', 'sm'), 'mt-3')}>{t('in.t.clear')}</button>
        </div>
      ) : (
        <>
          {/* desktop table */}
          <div className="-mx-5 mt-4 overflow-x-auto max-md:hidden">
            <table className="w-full min-w-[860px] text-[13px]">
              <thead>
                <tr className="text-[12px]">
                  <Th k="name" right={false} />
                  <Th k="units" />
                  <Th k="pct" tip={t('in.col.pctTip')} />
                  <Th k="outPct" tip={t('in.col.outPctTip', { tk })} />
                  <Th k="pfPct" tip={t('in.col.pfPctTip')} />
                  <Th k="avg" tip={t('in.col.avgTip')} />
                  <th className="px-5 pb-2 text-right text-[12px] font-normal text-dim">{t('in.col.hist')}</th>
                </tr>
              </thead>
              <tbody>
                {list.slice(0, shown).map((r) => (
                  <FundRow key={r.id} r={r} open={open === r.id} onToggle={() => setOpen(open === r.id ? null : r.id)} />
                ))}
              </tbody>
            </table>
          </div>
          {/* phone cards */}
          <ul className="mt-4 grid gap-2 md:hidden">
            {list.slice(0, shown).map((r) => (
              <FundCard key={r.id} r={r} open={open === r.id} onToggle={() => setOpen(open === r.id ? null : r.id)} />
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-[12.5px] text-dim">
            <span>{t('in.t.showing', { n: Math.min(shown, list.length), of: list.length })}</span>
            {shown < list.length && (
              <button type="button" onClick={() => setShown((s) => s + PAGE)} className={btn('secondary', 'sm')}>{t('in.t.more')}</button>
            )}
          </div>
        </>
      )}
      <p className="mt-4 text-[12px] text-dim">{t('in.t.note', { d: fmtDate(deadline(q), i18n.language, true) })}</p>
    </Card>
  )
}

function Badges({ r }: { r: Row }) {
  const { t } = useTranslation()
  const cls: Partial<Record<Status, string>> = { new: 'text-pos border-pos/40', closed: 'text-neg border-neg/40', unknown: 'text-dim border-line-strong' }
  return (
    <span className="mt-0.5 flex flex-wrap gap-1">
      <span className="rounded border border-line px-1.5 text-[10.5px] text-dim">{t(`in.kind.${r.kind}`)}</span>
      {r.known && <span className="rounded border border-accent/40 px-1.5 text-[10.5px] text-accent-text">{t('in.kind.known')}</span>}
      {cls[r.status] && <span className={clsx('rounded border px-1.5 text-[10.5px]', cls[r.status])}>{t(`in.st.${r.status}`)}</span>}
    </span>
  )
}
function ChangeCell({ r }: { r: Row }) {
  const { t } = useTranslation()
  if (r.status === 'new') return <span className="text-pos">{t('in.st.new')}</span>
  if (r.status === 'closed') return <span className="text-neg">−100%</span>
  if (r.pct == null) return <span className="text-dim">—</span>
  return <span className={r.pct > 0 ? 'text-pos' : r.pct < 0 ? 'text-neg' : 'text-dim'}>{pctS(r.pct)}</span>
}
function Mini({ h }: { h: (number | null)[] }) {
  const v = h.slice(-4)
  const mx = Math.max(1, ...v.map((x) => x ?? 0))
  return (
    <span className="inline-flex h-6 items-end gap-0.5" aria-hidden>
      {v.map((x, i) => {
        const p = i ? v[i - 1] : null
        return <i key={i} className={clsx('block w-1.5 rounded-sm', x == null || p == null ? 'bg-mut/40' : x > p ? 'bg-pos/70' : x < p ? 'bg-neg/70' : 'bg-mut/50')} style={{ height: `${x ? Math.max(18, (x / mx) * 100) : 8}%` }} />
      })}
    </span>
  )
}
function FundRow({ r, open, onToggle }: { r: Row; open: boolean; onToggle: () => void }) {
  const { t } = useTranslation()
  return (
    <>
      <tr className={clsx('border-t border-line', open && 'bg-surface-2/60')}>
        <td className="max-w-[300px] py-2.5 pl-5 pr-3">
          <b className="block truncate font-medium" title={r.name}>{r.name}</b>
          <Badges r={r} />
        </td>
        <td className="num px-3 py-2.5 text-right">{r.units == null ? '—' : fullN(r.units)}</td>
        <td className="num px-3 py-2.5 text-right"><ChangeCell r={r} /></td>
        <td className="num px-3 py-2.5 text-right">{r.outPct == null ? '—' : pct(r.outPct, 2)}</td>
        <td className="num px-3 py-2.5 text-right">{r.pfPct == null ? '—' : pct(r.pfPct, 2)}</td>
        <td className="num px-3 py-2.5 text-right">{r.avg == null ? '—' : `$${r.avg.toFixed(2)}`}</td>
        <td className="py-2.5 pl-3 pr-5 text-right">
          <button type="button" onClick={onToggle} aria-expanded={open} aria-label={t('in.t.history', { f: r.name })} className="inline-flex items-center gap-2 rounded-md px-1.5 py-1 hover:bg-surface-2">
            <Mini h={r.hist} />
            <ChevronDown size={14} className={clsx('text-dim transition-transform', open && 'rotate-180')} />
          </button>
        </td>
      </tr>
      {open && (
        <tr className="bg-surface-2/60">
          <td colSpan={7} className="px-5 pb-4">
            <History r={r} />
          </td>
        </tr>
      )}
    </>
  )
}
function FundCard({ r, open, onToggle }: { r: Row; open: boolean; onToggle: () => void }) {
  const { t } = useTranslation()
  return (
    <li className="rounded-lg border border-line">
      <button type="button" onClick={onToggle} aria-expanded={open} className="w-full p-3 text-left">
        <span className="flex items-start justify-between gap-3">
          <span className="min-w-0">
            <b className="block truncate text-[14px] font-medium">{r.name}</b>
            <Badges r={r} />
          </span>
          <ChevronDown size={16} className={clsx('mt-0.5 flex-none text-dim transition-transform', open && 'rotate-180')} />
        </span>
        <span className="mt-2.5 grid grid-cols-3 gap-2 text-[12px]">
          <span><span className="block text-dim">{t('in.col.units')}</span><b className="num font-medium">{r.units == null ? '—' : compactN(r.units)}</b></span>
          <span><span className="block text-dim">{t('in.col.pctS')}</span><b className="num font-medium"><ChangeCell r={r} /></b></span>
          <span><span className="block text-dim">{t('in.col.outPctS')}</span><b className="num font-medium">{r.outPct == null ? '—' : pct(r.outPct, 2)}</b></span>
        </span>
      </button>
      {open && (
        <div className="border-t border-line px-3 pb-3">
          <div className="mt-2.5 grid grid-cols-2 gap-2 text-[12px]">
            <span><span className="block text-dim">{t('in.col.pfPct')}</span><b className="num font-medium">{r.pfPct == null ? '—' : pct(r.pfPct, 2)}</b></span>
            <span><span className="block text-dim">{t('in.col.avg')}</span><b className="num font-medium">{r.avg == null ? '—' : `$${r.avg.toFixed(2)}`}</b></span>
          </div>
          <History r={r} />
        </div>
      )}
    </li>
  )
}

function History({ r }: { r: Row }) {
  const { t } = useTranslation()
  const [mode, setMode] = useState<'units' | 'chg'>('units')
  const qs = SHOWN.slice(-r.hist.length)
  const vals = r.hist.map((v, i) => (mode === 'units' ? v : v == null || i === 0 || r.hist[i - 1] == null ? null : v - r.hist[i - 1]!))
  const ok = vals.filter((v): v is number => v != null)
  const mx = Math.max(1, ...ok.map(Math.abs))
  const neg = ok.some((v) => v < 0)
  return (
    <div className="pt-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[12.5px] text-mut">{t('in.t.histTitle')}</p>
        <Segmented label={t('in.t.histTitle')} value={mode} onChange={setMode} options={[{ value: 'units', label: t('in.t.hUnits') }, { value: 'chg', label: t('in.t.hChg') }]} />
      </div>
      <div className="relative mt-3 flex h-[120px] gap-1.5">
        {neg && <i className="absolute inset-x-0 top-1/2 h-px bg-line-strong" />}
        {vals.map((v, i) => (
          <div key={qs[i]} className="relative flex-1" title={`${qLabel(qs[i])}: ${v == null ? '—' : fullN(v)}`}>
            {v == null ? (
              <span className="absolute inset-x-0 bottom-1/2 text-center text-[10px] text-dim">—</span>
            ) : neg ? (
              <i className={clsx('absolute inset-x-[12%] rounded', v >= 0 ? 'bottom-1/2 bg-pos/70' : 'top-1/2 bg-neg/70')} style={{ height: `${Math.max(1, (Math.abs(v) / mx) * 48)}%` }} />
            ) : (
              <i className={clsx('absolute inset-x-[12%] bottom-0 rounded-t', mode === 'units' ? 'bg-accent/70' : 'bg-pos/70')} style={{ height: `${Math.max(2, (v / mx) * 100)}%` }} />
            )}
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex gap-1.5 text-[10px] text-dim">
        {qs.map((x, i) => (
          <span key={x} className="num flex-1 truncate text-center">
            <span className="block">{qLabel(x).replace(' 20', " '")}</span>
            <span className="block text-mut">{vals[i] == null ? '—' : compactN(vals[i]!)}</span>
          </span>
        ))}
      </div>
      {mode === 'chg' && <p className="mt-2 text-[11.5px] text-dim">{t('in.t.chgNote')}</p>}
    </div>
  )
}
