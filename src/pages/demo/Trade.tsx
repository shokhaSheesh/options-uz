import { clsx } from 'clsx'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AlertTriangle, ArrowRight, Info, Plus, Search, TrendingDown, TrendingUp, X, MoveHorizontal, Activity, ChevronLeft, ChevronRight } from 'lucide-react'
import { btn } from '../../components/ui'
import { InfoTip, Segmented, Select, Sheet, Stepper, usePhone } from '../../components/controls'
import { POPULAR, findTickers, fmtDate, getTicker } from '../../lib/market'
import { MULT, checkOpen, labelFor, netPrice, type Account, type Msg, type OLeg, type OrderKind } from './core'
import StrikeRuler from '../../components/StrikeRuler'
import { DEMO_TICKET, QUICK, QUICK_VIEW, chainStrikes, daysLeft, liveExpiries, prevClose, quickLegs, spotAt, type QuickId, type useDemo } from './live'
import { Card, LegLine, MiniPayoff, pct, setCost, tone, usd } from './bits'
import DatePicker, { fmtDay } from '../../components/DatePicker'
import { FIRST, TODAY_STR, addDays, midOn, tradingDay } from '../historical/hist'

type Demo = ReturnType<typeof useDemo>
/** from: null = open now; a date = a trade entered after the fact, priced on that day */
type Ticket = { legs: OLeg[]; mult: number; kind: OrderKind; limit: number | null; note: string; from: string | null }
const EMPTY: Ticket = { legs: [], mult: 1, kind: 'market', limit: null, note: '', from: null }
const VIEW_ICON = { up: TrendingUp, down: TrendingDown, flat: MoveHorizontal, move: Activity }

export default function Trade({ d, first }: { d: Demo; first: boolean }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const phone = usePhone()
  const [tk, setTkRaw] = useState(() => localStorage.getItem('ouz_demo_tk') || 'AAPL')
  const exps = liveExpiries(d.now)
  const [exp, setExp] = useState(() => (exps.find((e) => daysLeft(e.date, Date.now()) >= 7) ?? exps[0]).date)
  const [mode, setMode] = useState<'quick' | 'chain'>('quick')
  const [ticket, setTicket] = useState<Ticket>(EMPTY)
  const [sheet, setSheet] = useState(false)
  const ticketRef = useRef<HTMLDivElement>(null)

  const setTk = (x: string) => {
    setTkRaw(x)
    localStorage.setItem('ouz_demo_tk', x)
    setTicket(EMPTY)
  }
  const S = spotAt(tk, d.now)
  const tkr = getTicker(tk)
  const chg = S / prevClose(tk) - 1

  const show = () => (phone ? setSheet(true) : ticketRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }))

  // Strategy sent over from the Calculator: load it into the ticket once, snapping expiries to ones the demo lists
  useEffect(() => {
    const raw = localStorage.getItem(DEMO_TICKET)
    if (!raw) return
    localStorage.removeItem(DEMO_TICKET)
    try {
      const h = JSON.parse(raw) as { tk: string; legs: OLeg[] }
      if (!getTicker(h.tk) || !h.legs?.length || !exps.length) return
      const gap = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b))
      const near = (e: string) => exps.reduce((b, x) => (gap(x.date, e) < gap(b, e) ? x.date : b), exps[0].date)
      setTkRaw(h.tk)
      localStorage.setItem('ouz_demo_tk', h.tk)
      setTicket({ ...EMPTY, legs: h.legs.map((l) => ({ ...l, exp: near(l.exp) })) })
      setTimeout(show, 50)
    } catch {
      /* ignore */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const pickQuick = (id: QuickId) => {
    setTicket({ ...EMPTY, legs: quickLegs(id, tk, exp, d.now) })
    show()
  }
  const addFromChain = (type: 'C' | 'P', K: number, side: 1 | -1) => {
    setTicket((tk0) => {
      const i = tk0.legs.findIndex((l) => l.type === type && l.K === K && l.exp === exp)
      if (i >= 0) {
        const l = tk0.legs[i]
        if (Math.sign(l.qty) === side) return { ...tk0, legs: tk0.legs.filter((_, j) => j !== i) }
        return { ...tk0, legs: tk0.legs.map((x, j) => (j === i ? { ...x, qty: -x.qty } : x)) }
      }
      return { ...tk0, legs: [...tk0.legs, { type, K, exp, qty: side }] }
    })
  }

  const ticketEl = (
    <TicketPanel
      d={d}
      tk={tk}
      ticket={ticket}
      setTicket={setTicket}
      defExp={exp}
      onPlaced={() => {
        setTicket(EMPTY)
        setSheet(false)
      }}
    />
  )

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start">
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5">
        {first && (
          <Card className="border-accent/40 bg-accent-soft/50 p-4 sm:p-5">
            <h3 className="text-[15px] font-medium">{t('demo.first.title')}</h3>
            <ol className="mt-2 grid gap-1.5 text-[13.5px] text-mut">
              {(t('demo.first.steps', { returnObjects: true }) as string[]).map((s, i) => (
                <li key={i} className="flex gap-2.5"><span className="num text-accent-text">{i + 1}</span>{s}</li>
              ))}
            </ol>
          </Card>
        )}

        {/* stock */}
        <Card className="p-4 sm:p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <div className="flex items-baseline gap-2.5">
                <span className="text-[24px] font-semibold leading-none">{tk}</span>
                <span className="truncate text-[14px] text-mut">{tkr?.name}</span>
              </div>
              <div className="mt-2 flex items-baseline gap-2.5">
                <span className="num text-[20px]">${S.toFixed(2)}</span>
                <span className={clsx('num text-[13px]', tone(chg))}>{pct(chg)}</span>
                <span className="text-[12px] text-dim">{t('demo.today')}</span>
              </div>
            </div>
            <TickerSearch onPick={setTk} />
          </div>
          <div className="-mx-4 mt-4 flex gap-1.5 overflow-x-auto px-4 sm:-mx-5 sm:px-5">
            {POPULAR.filter((x) => x !== tk).slice(0, 6).map((x) => (
              <button key={x} type="button" onClick={() => setTk(x)} className="h-7 shrink-0 rounded-md border border-line px-2.5 text-[12.5px] text-mut hover:border-line-strong hover:text-ink">{x}</button>
            ))}
          </div>
        </Card>

        {/* expiry */}
        <div>
          <div className="mb-2 flex items-center gap-1.5 text-[13px] text-mut">
            {t('demo.expiry')}
            <InfoTip text={t('demo.expiryTip')} align="left" />
          </div>
          <div className="-mx-5 flex gap-1.5 overflow-x-auto px-5 pb-1 sm:mx-0 sm:px-0">
            {exps.slice(0, 12).map((e) => {
              const on = e.date === exp
              return (
                <button key={e.date} type="button" onClick={() => setExp(e.date)} className={clsx('flex shrink-0 flex-col items-start rounded-lg border px-3 py-1.5 text-left transition-colors', on ? 'border-accent bg-accent-soft' : 'border-line bg-surface hover:border-line-strong')}>
                  <span className="whitespace-nowrap text-[13px]">{fmtDate(e.date, lang)}</span>
                  <span className="num text-[11px] text-dim">{t('demo.daysShort', { n: daysLeft(e.date, d.now) })}</span>
                </button>
              )
            })}
          </div>
        </div>

        {/* quick / chain */}
        <Card className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
            <Segmented label={t('demo.how')} value={mode} onChange={setMode} options={[{ value: 'quick', label: t('demo.quick') }, { value: 'chain', label: t('demo.chain') }]} />
            <span className="text-[12.5px] text-dim">{mode === 'quick' ? t('demo.quickHint') : t('demo.chainHint')}</span>
          </div>
          {mode === 'quick' ? (
            <div className="grid gap-2 p-3 sm:grid-cols-2 sm:p-4">
              {QUICK.map((id) => {
                const Icon = VIEW_ICON[QUICK_VIEW[id]]
                const legs = quickLegs(id, tk, exp, d.now)
                const net = netPrice(tk, legs, d.ctx)
                return (
                  <button key={id} type="button" onClick={() => pickQuick(id)} className="group flex items-start gap-3 rounded-lg border border-line p-3 text-left transition-colors hover:border-accent/60 hover:bg-accent-soft/40">
                    <Icon size={18} strokeWidth={1.75} className="mt-0.5 shrink-0 text-mut group-hover:text-accent-text" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14px] font-medium">{t(`demo.names.${id}`)}</span>
                      <span className="block text-[12.5px] leading-snug text-mut">{t(`demo.qs.${id}`)}</span>
                    </span>
                    {net != null && (
                      <span className="shrink-0 text-right">
                        <span className="num block text-[13px]">{usd(Math.abs(net) * MULT, 0)}</span>
                        <span className="block text-[11px] text-dim">{net >= 0 ? t('demo.youPay') : t('demo.youGet')}</span>
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          ) : (
            <Chain d={d} tk={tk} exp={exp} legs={ticket.legs} onPick={addFromChain} />
          )}
        </Card>
      </div>

      {/* ticket: sticky column on desktop, sheet on phones */}
      {phone ? (
        <>
          {ticket.legs.length > 0 && !sheet && (
            <div className="fixed inset-x-0 bottom-[calc(58px+env(safe-area-inset-bottom))] z-30 border-t border-line-strong bg-surface/95 px-4 py-2.5 backdrop-blur md:hidden">
              <button type="button" onClick={() => setSheet(true)} className="flex w-full items-center justify-between gap-3">
                <span className="min-w-0 text-left">
                  <span className="block truncate text-[14px] font-medium">{t(`demo.names.${labelFor(ticket.legs)}`)} · {tk}</span>
                  <span className="block text-[12px] text-mut">{t('demo.legsN', { count: ticket.legs.length })}</span>
                </span>
                <span className={btn('primary', 'sm')}>{t('demo.reviewOrder')}</span>
              </button>
            </div>
          )}
          <Sheet open={sheet} onClose={() => setSheet(false)} title={t('demo.order')}>
            {ticketEl}
          </Sheet>
        </>
      ) : (
        <div ref={ticketRef} className="sticky top-[72px]">
          <Card>{ticketEl}</Card>
        </div>
      )}
    </div>
  )
}

function TickerSearch({ onPick }: { onPick: (tk: string) => void }) {
  const { t } = useTranslation()
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const res = q.trim() ? findTickers(q).slice(0, 6) : []
  return (
    <div className="relative sm:w-[260px]">
      <Search size={15} strokeWidth={1.75} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-dim" />
      <input
        value={q}
        onChange={(e) => (setQ(e.target.value), setOpen(true))}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && res[0]) (onPick(res[0].tk), setQ(''), setOpen(false))
        }}
        placeholder={t('demo.searchStock')}
        aria-label={t('demo.searchStock')}
        spellCheck={false}
        className="h-10 w-full rounded-lg border border-line-strong bg-bg pl-9 pr-3 text-[14px] outline-none placeholder:text-dim focus:border-mut"
      />
      {open && res.length > 0 && (
        <ul className="absolute left-0 right-0 top-[calc(100%+4px)] z-20 overflow-hidden rounded-lg border border-line-strong bg-surface shadow-lg">
          {res.map((x) => (
            <li key={x.tk}>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => (onPick(x.tk), setQ(''), setOpen(false))} className="flex w-full items-baseline gap-2.5 px-3 py-2 text-left hover:bg-surface-2">
                <span className="w-12 font-medium">{x.tk}</span>
                <span className="truncate text-[13px] text-mut">{x.name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Chain({ d, tk, exp, legs, onPick }: { d: Demo; tk: string; exp: string; legs: OLeg[]; onPick: (type: 'C' | 'P', K: number, side: 1 | -1) => void }) {
  const { t } = useTranslation()
  const [rows, setRows] = useState(8)
  const S = d.ctx.spotOf(tk)
  const ks = chainStrikes(tk)
  let i0 = ks.findIndex((k) => k >= S)
  if (i0 < 0) i0 = ks.length
  const view = ks.slice(Math.max(0, i0 - rows), Math.min(ks.length, i0 + rows))
  const sel = (type: 'C' | 'P', K: number) => legs.find((l) => l.type === type && l.K === K && l.exp === exp)
  const cell = (type: 'C' | 'P', K: number, side: 1 | -1, shade: boolean) => {
    const q = d.ctx.quotes(tk, { type, K, exp, qty: side })
    const l = sel(type, K)
    const on = l && Math.sign(l.qty) === side
    const v = q ? (side > 0 ? q.ask : q.bid) : null
    return (
      <td className={clsx('p-0.5', shade && 'bg-surface-2/60')}>
        <button
          type="button"
          onClick={() => onPick(type, K, side)}
          aria-pressed={!!on}
          aria-label={`${side > 0 ? t('calc.buy') : t('calc.sell')} ${K} ${type === 'C' ? 'call' : 'put'} ${v?.toFixed(2) ?? ''}`}
          className={clsx(
            'num h-8 w-full rounded-md text-[13px] transition-colors',
            on ? (side > 0 ? 'bg-pos text-white' : 'bg-neg text-white') : side > 0 ? 'text-pos hover:bg-pos/12' : 'text-neg hover:bg-neg/12',
          )}
        >
          {v != null ? v.toFixed(2) : '—'}
        </button>
      </td>
    )
  }
  const itm = (type: 'C' | 'P', K: number) => (type === 'C' ? K < S : K > S)
  return (
    <div>
      <div className="overflow-x-auto px-2 py-2 sm:px-3">
        <table className="w-full min-w-[420px] text-center">
          <thead>
            <tr className="text-[11.5px] text-dim">
              <th colSpan={2} className="pb-1 font-normal">{t('demo.calls')}</th>
              <th />
              <th colSpan={2} className="pb-1 font-normal">{t('demo.puts')}</th>
            </tr>
            <tr className="border-b border-line text-[11px] text-dim">
              <th className="pb-1.5 font-normal">{t('demo.sellBid')}</th>
              <th className="pb-1.5 font-normal">{t('demo.buyAsk')}</th>
              <th className="pb-1.5 font-normal">{t('demo.strike')}</th>
              <th className="pb-1.5 font-normal">{t('demo.sellBid')}</th>
              <th className="pb-1.5 font-normal">{t('demo.buyAsk')}</th>
            </tr>
          </thead>
          <tbody>
            {view.map((K, i) => (
              <FragmentRow key={K} spotBefore={view[i - 1] != null && view[i - 1] < S && K >= S} S={S} tk={tk}>
                <tr className="border-b border-line/60">
                  {cell('C', K, -1, itm('C', K))}
                  {cell('C', K, 1, itm('C', K))}
                  <td className="num px-2 text-[13px] font-medium">{K}</td>
                  {cell('P', K, -1, itm('P', K))}
                  {cell('P', K, 1, itm('P', K))}
                </tr>
              </FragmentRow>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-2.5 text-[12px] text-dim sm:px-5">
        <span className="flex items-center gap-3">
          <span className="flex items-center gap-1.5"><i className="h-2.5 w-3.5 rounded-sm bg-surface-2" />{t('demo.itm')}</span>
          <InfoTip text={t('demo.itmTip')} align="left" />
        </span>
        <button type="button" onClick={() => setRows((r) => (r < 20 ? r + 6 : 8))} className="text-accent-text hover:underline">{rows < 20 ? t('demo.moreStrikes') : t('demo.fewerStrikes')}</button>
      </div>
    </div>
  )
}
function FragmentRow({ spotBefore, S, tk, children }: { spotBefore: boolean; S: number; tk: string; children: React.ReactNode }) {
  return (
    <>
      {spotBefore && (
        <tr>
          <td colSpan={5} className="py-1">
            <div className="flex items-center gap-2 text-[11.5px] text-accent-text">
              <i className="h-px flex-1 bg-accent/50" />
              <span className="num">{tk} ${S.toFixed(2)}</span>
              <i className="h-px flex-1 bg-accent/50" />
            </div>
          </td>
        </tr>
      )}
      {children}
    </>
  )
}

/* ── order ticket ── */
function TicketPanel({ d, tk, ticket, setTicket, defExp, onPlaced }: { d: Demo; tk: string; ticket: Ticket; setTicket: (f: Ticket | ((x: Ticket) => Ticket)) => void; defExp: string; onPlaced: () => void }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const acct = d.acct as Account
  const [review, setReview] = useState(false)
  useEffect(() => setReview(false), [ticket])
  const [act, setAct] = useState<number | null>(0)
  const legs = ticket.legs
  const S = d.ctx.spotOf(tk)
  const exps = liveExpiries(d.now)
  const ks = chainStrikes(tk)
  const day = ticket.from ? tradingDay(tk, ticket.from) : null
  const past = useMemo(() => (day ? { day, px: legs.map((l) => +midOn(tk, l, day).toFixed(2)) } : undefined), [day, tk, legs])
  const kind = past ? 'market' : ticket.kind
  const chk = useMemo(() => (legs.length ? checkOpen(acct, { tk, legs, mult: ticket.mult, kind, limit: ticket.limit, past }, d.ctx) : null), [acct, tk, legs, ticket.mult, kind, ticket.limit, past, d.ctx])
  const upd = (i: number, p: Partial<OLeg>) => setTicket((x) => ({ ...x, legs: x.legs.map((l, j) => (j === i ? { ...l, ...p } : l)) }))
  const addLeg = (type: 'C' | 'P' | 'S') => (
    type !== 'S' && setAct(legs.length),
    setTicket((x) => ({
      ...x,
      legs: [...x.legs, type === 'S' ? { type: 'S', K: 0, exp: '', qty: 100 } : { type, K: ks.reduce((a, b) => (Math.abs(b - S) < Math.abs(a - S) ? b : a), ks[0]), exp: defExp, qty: 1 }],
    })))
  const label = legs.length ? labelFor(legs) : ''
  const hasStock = legs.some((l) => l.type === 'S')

  if (!legs.length)
    return (
      <div className="p-5">
        <h3 className="text-[15.5px] font-medium">{t('demo.order')}</h3>
        <p className="mt-2 text-[13.5px] leading-relaxed text-mut">{t('demo.emptyTicket')}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={() => addLeg('C')} className={btn('secondary', 'sm')}><Plus size={14} /> Call</button>
          <button type="button" onClick={() => addLeg('P')} className={btn('secondary', 'sm')}><Plus size={14} /> Put</button>
          <button type="button" onClick={() => addLeg('S')} className={btn('secondary', 'sm')}><Plus size={14} /> {t('demo.stock')}</button>
        </div>
      </div>
    )

  const net = chk?.net ?? null
  const px = chk?.px ?? null
  const debit = (px ?? 0) >= 0
  const total = px != null ? Math.abs(px) * MULT * ticket.mult : null
  const rp = chk?.rp
  const pc = px != null ? setCost(legs, px, ticket.mult) : null

  return (
    <div className="grid">
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3.5 sm:px-5">
        <h3 className="min-w-0 truncate text-[15.5px] font-medium">{t(`demo.names.${label}`)} <span className="text-mut">· {tk}</span></h3>
        <button type="button" onClick={() => setTicket(EMPTY)} className="shrink-0 text-[12.5px] text-dim hover:text-ink">{t('demo.clear')}</button>
      </div>

      {/* strike ruler: drag a chip to change its strike */}
      {legs.some((l) => l.type !== 'S') && (
        <div className="border-b border-line px-4 pb-2 pt-3 sm:px-5">
          <div className="mb-1.5 flex items-baseline justify-between gap-2 text-[12px]">
            <span className="text-mut">{t('demo.ruler')}</span>
            <span className="num text-dim">
              {t('demo.rulerSpot')} <span className="text-accent-text">${S.toFixed(2)}</span>
            </span>
          </div>
          <StrikeRuler
            strikes={ks.filter((k) => Math.abs(k / S - 1) < 0.3)}
            spot={S}
            legs={legs.flatMap((l, i) => (l.type === 'S' ? [] : [{ i, K: l.K, type: l.type, qty: l.qty }]))}
            active={act}
            onPick={setAct}
            onChange={(i, K) => upd(i, { K })}
            label={t('demo.ruler')}
            spotLabel={`${t('demo.rulerSpot')} $${S.toFixed(2)}`}
          />
        </div>
      )}

      {/* legs */}
      <ul className="grid gap-2 px-4 py-3 sm:px-5">
        {legs.map((l, i) => {
          const q = d.ctx.quotes(tk, l)
          return (
            <li key={i} onClick={() => l.type !== 'S' && setAct(i)} className={clsx('rounded-lg border p-2.5 transition-colors', act === i && l.type !== 'S' ? 'border-line-strong bg-surface-2/60' : 'border-line')}>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => upd(i, { qty: -l.qty })} className={clsx('h-8 w-[68px] shrink-0 rounded-md text-[12.5px] font-medium', l.qty > 0 ? 'bg-pos/14 text-pos' : 'bg-neg/14 text-neg')}>
                  {l.qty > 0 ? t('calc.buy') : t('calc.sell')}
                </button>
                <Stepper label={t('demo.qty')} value={Math.abs(l.qty)} min={1} max={l.type === 'S' ? 10000 : 50} step={l.type === 'S' ? 100 : 1} onChange={(v) => upd(i, { qty: Math.sign(l.qty) * v })} className="w-[96px]" />
                {l.type === 'S' ? (
                  <span className="text-[13px] text-mut">{t('demo.shares')}</span>
                ) : (
                  <button type="button" onClick={() => upd(i, { type: l.type === 'C' ? 'P' : 'C' })} className="h-8 rounded-md border border-line px-2.5 text-[12.5px] hover:border-line-strong">
                    {l.type === 'C' ? 'Call' : 'Put'}
                  </button>
                )}
                <button type="button" onClick={(e) => (e.stopPropagation(), setAct(null), setTicket((x) => ({ ...x, legs: x.legs.filter((_, j) => j !== i) })))} aria-label={t('demo.removeLeg')} className="ml-auto grid h-8 w-8 shrink-0 place-items-center rounded-md text-dim hover:bg-surface-2 hover:text-ink">
                  <X size={15} />
                </button>
              </div>
              {l.type !== 'S' && (
                <div className="mt-2 flex items-center gap-2">
                  <div role="group" aria-label={t('demo.strike')} className="flex h-9 w-[104px] shrink-0 items-center rounded-md border border-line">
                    <button type="button" aria-label={t('demo.strikeDown')} onClick={() => { const j = ks.indexOf(l.K); if (j > 0) upd(i, { K: ks[j - 1] }) }} className="grid h-full w-7 place-items-center text-mut hover:text-ink"><ChevronLeft size={15} /></button>
                    <span className="num flex-1 text-center text-[13px]">{l.K}</span>
                    <button type="button" aria-label={t('demo.strikeUp')} onClick={() => { const j = ks.indexOf(l.K); if (j >= 0 && j < ks.length - 1) upd(i, { K: ks[j + 1] }) }} className="grid h-full w-7 place-items-center text-mut hover:text-ink"><ChevronRight size={15} /></button>
                  </div>
                  <Select label={t('demo.expiry')} value={l.exp} onChange={(v) => upd(i, { exp: v })} options={exps.slice(0, 12).map((e) => ({ value: e.date, label: fmtDate(e.date, lang), hint: t('demo.daysShort', { n: daysLeft(e.date, d.now) }) }))} className="min-w-0 flex-1" />
                  <span className="num shrink-0 text-right text-[12px] leading-tight text-mut">
                    {past ? (
                      <span className="text-ink">{past.px[i].toFixed(2)}</span>
                    ) : q ? (
                      <>
                        <span className="text-neg">{q.bid.toFixed(2)}</span> / <span className="text-pos">{q.ask.toFixed(2)}</span>
                      </>
                    ) : '—'}
                  </span>
                </div>
              )}
            </li>
          )
        })}
      </ul>
      <div className="flex flex-wrap gap-x-4 gap-y-1 px-4 pb-3 text-[12.5px] sm:px-5">
        <button type="button" onClick={() => addLeg('C')} className="text-accent-text hover:underline">+ Call</button>
        <button type="button" onClick={() => addLeg('P')} className="text-accent-text hover:underline">+ Put</button>
        {!hasStock && <button type="button" onClick={() => addLeg('S')} className="text-accent-text hover:underline">+ {t('demo.stock')}</button>}
      </div>

      {/* size + order type */}
      <div className="grid gap-3 border-t border-line px-4 py-3.5 sm:px-5">
        <div className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-1.5 text-[13px] text-mut">{t('demo.sets')}<InfoTip text={t('demo.setsTip')} align="left" /></span>
          <Stepper label={t('demo.sets')} value={ticket.mult} min={1} max={100} onChange={(v) => setTicket((x) => ({ ...x, mult: v }))} className="w-[110px]" />
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-1.5 text-[13px] text-mut">{t('demo.when')}<InfoTip text={t('demo.whenTip')} align="left" /></span>
          <Segmented
            label={t('demo.when')}
            value={ticket.from ? 'past' : 'now'}
            onChange={(v) => setTicket((x) => ({ ...x, from: v === 'past' ? tradingDay(tk, addDays(TODAY_STR, -30)) : null }))}
            options={[{ value: 'now', label: t('demo.now') }, { value: 'past', label: t('demo.earlier') }]}
          />
        </div>
        {ticket.from && (
          <div className="grid gap-1.5">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[13px] text-mut">{t('demo.openedOn')}</span>
              <DatePicker label={t('demo.openedOn')} value={ticket.from} min={FIRST} max={addDays(TODAY_STR, -1)} onChange={(v) => setTicket((x) => ({ ...x, from: v }))} className="w-[170px]" />
            </div>
            <p className="text-[12px] leading-snug text-dim">{t('demo.pastNote', { d: fmtDay(day!, lang), s: '$' + midOn(tk, { type: 'S', K: 0, exp: '' }, day!).toFixed(2) })}</p>
          </div>
        )}
        {!hasStock && !ticket.from && (
          <div className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-1.5 text-[13px] text-mut">{t('demo.orderType')}<InfoTip text={t('demo.orderTypeTip')} align="left" /></span>
            <Segmented
              label={t('demo.orderType')}
              value={ticket.kind}
              onChange={(k) => setTicket((x) => ({ ...x, kind: k, limit: k === 'limit' && x.limit == null && net != null ? +net.toFixed(2) : x.limit }))}
              options={[{ value: 'market', label: t('demo.market') }, { value: 'limit', label: t('demo.limit') }]}
            />
          </div>
        )}
        {kind === 'limit' && !hasStock && (
          <div className="flex items-center justify-between gap-3">
            <span className="text-[13px] text-mut">{(ticket.limit ?? net ?? 0) >= 0 ? t('demo.payAtMost') : t('demo.getAtLeast')}</span>
            <Stepper label={t('demo.limit')} value={Math.abs(ticket.limit ?? 0)} min={0} step={0.05} format={(v) => '$' + v.toFixed(2)} onChange={(v) => setTicket((x) => ({ ...x, limit: (net != null && net < 0 ? -1 : 1) * v }))} className="w-[130px]" />
          </div>
        )}
        {kind === 'limit' && net != null && <p className="-mt-1 text-[12px] text-dim">{t('demo.limitNow', { v: '$' + Math.abs(net).toFixed(2) })}</p>}
      </div>

      {/* outcome */}
      {chk && (
        <div className="border-t border-line">
          <dl className="grid grid-cols-2 [&>div]:border-line [&>div:nth-child(2n)]:border-l [&>div:nth-child(n+3)]:border-t">
            <Fig label={past ? (debit ? t('demo.youPaid') : t('demo.youGot')) : debit ? t('demo.youPay') : t('demo.youGet')} value={total != null ? usd(total) : '—'} sub={t('demo.plusComm', { v: usd(chk.comm) })} />
            <Fig label={t('demo.maxLoss')} value={rp ? (isFinite(rp.maxLoss) ? usd(-rp.maxLoss) : '∞') : '—'} cls="text-neg" />
            <Fig label={t('demo.maxProfit')} value={rp ? (isFinite(rp.maxProfit) ? usd(rp.maxProfit) : t('calc.stats.unlimited')) : '—'} cls="text-pos" />
            <Fig label={t('demo.breakeven')} value={rp && rp.breakevens.length ? rp.breakevens.slice(0, 2).map((b) => '$' + b.toFixed(2)).join(' · ') : '—'} />
          </dl>
          {pc && rp && <div className="border-t border-line px-3 pt-2"><MiniPayoff legs={pc.legs} cost={pc.cost} spot={S} /></div>}
          <div className="grid gap-1 border-t border-line px-4 py-3 text-[12.5px] sm:px-5">
            {chk.reserve > 0 && isFinite(chk.reserve) && (
              <p className="flex justify-between gap-3 text-mut"><span className="flex items-center gap-1.5">{t('demo.held')}<InfoTip text={t('demo.heldTip')} align="left" /></span><span className="num">{usd(chk.reserve)}</span></p>
            )}
            <p className="flex justify-between gap-3 text-mut"><span>{t('demo.bpAfter')}</span><span className={clsx('num', chk.bpAfter < 0 && 'text-neg')}>{usd(chk.bpAfter)} <span className="text-dim">/ {usd(chk.bpNow)}</span></span></p>
          </div>
        </div>
      )}

      {/* messages */}
      {chk && (chk.errors.length > 0 || chk.warnings.length > 0 || chk.info.length > 0) && (
        <ul className="grid gap-1.5 border-t border-line px-4 py-3 text-[12.5px] leading-snug sm:px-5">
          {chk.errors.map((m, i) => <MsgRow key={'e' + i} m={m} kind="error" />)}
          {chk.warnings.map((m, i) => <MsgRow key={'w' + i} m={m} kind="warn" />)}
          {chk.info.map((m, i) => <MsgRow key={'i' + i} m={m} kind="info" />)}
        </ul>
      )}

      {/* note + action */}
      <div className="grid gap-3 border-t border-line px-4 py-3.5 sm:px-5">
        <label className="grid gap-1.5">
          <span className="text-[13px] text-mut">{t('demo.note')}</span>
          <textarea value={ticket.note} onChange={(e) => setTicket((x) => ({ ...x, note: e.target.value }))} rows={2} maxLength={280} placeholder={t('demo.notePh')} className="resize-none rounded-lg border border-line-strong bg-bg px-3 py-2 text-[13.5px] outline-none placeholder:text-dim focus:border-mut" />
        </label>
        {!review ? (
          <button type="button" disabled={!chk?.ok} onClick={() => setReview(true)} className={btn('primary', 'lg', 'w-full')}>
            {t('demo.reviewOrder')} <ArrowRight size={16} strokeWidth={2} />
          </button>
        ) : (
          <div className="fade-in rounded-lg border border-accent/50 bg-accent-soft/60 p-3.5">
            <p className="text-[14px] leading-snug">
              {t(past ? (debit ? 'demo.confirm.pastPay' : 'demo.confirm.pastGet') : kind === 'market' ? (debit ? 'demo.confirm.mktPay' : 'demo.confirm.mktGet') : debit ? 'demo.confirm.limPay' : 'demo.confirm.limGet', {
                d: day ? fmtDay(day, lang) : '',
                n: ticket.mult,
                name: t(`demo.names.${label}`),
                tk,
                v: total != null ? usd(total) : '—',
              })}
            </p>
            <div className="mt-2 grid gap-0.5 text-[13px]">
              {legs.map((l, i) => <LegLine key={i} l={l} mult={ticket.mult} />)}
            </div>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  d.place({ tk, legs, mult: ticket.mult, kind: hasStock ? 'market' : kind, limit: kind === 'limit' ? ticket.limit : null, note: ticket.note.trim(), label, ...(past ? { past } : {}) })
                  onPlaced()
                }}
                className={btn('primary', 'md', 'flex-1')}
              >
                {past ? t('demo.placePast') : t('demo.place')}
              </button>
              <button type="button" onClick={() => setReview(false)} className={btn('secondary', 'md')}>{t('demo.edit')}</button>
            </div>
          </div>
        )}
        <p className="text-center text-[11.5px] text-dim">{t('demo.fillsNote')}</p>
      </div>
    </div>
  )
}

function Fig({ label, value, sub, cls }: { label: string; value: string; sub?: string; cls?: string }) {
  return (
    <div className="px-4 py-3 sm:px-5">
      <dt className="text-[12px] text-dim">{label}</dt>
      <dd className={clsx('num mt-0.5 text-[16px]', cls)}>{value}</dd>
      {sub && <dd className="text-[11px] text-dim">{sub}</dd>}
    </div>
  )
}

function MsgRow({ m, kind }: { m: Msg; kind: 'error' | 'warn' | 'info' }) {
  const { t } = useTranslation()
  const p: Record<string, string | number> = { ...m.p }
  for (const k of ['need', 'have', 'get', 'hold', 'loss']) if (typeof p[k] === 'number') p[k] = usd(p[k] as number)
  if (typeof p.label === 'string') p.label = t(`demo.names.${p.label}`)
  if (typeof p.newLabel === 'string') p.newLabel = t(`demo.names.${p.newLabel}`)
  const Icon = kind === 'error' ? X : kind === 'warn' ? AlertTriangle : Info
  return (
    <li className={clsx('flex gap-2', kind === 'error' ? 'text-neg' : kind === 'warn' ? 'text-accent-text' : 'text-mut')}>
      <Icon size={14} strokeWidth={2} className="mt-[1px] shrink-0" />
      <span>{t(`demo.msg.${m.k}`, p)}</span>
    </li>
  )
}

