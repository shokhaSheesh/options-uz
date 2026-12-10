import { clsx } from 'clsx'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ChevronDown, Clock } from 'lucide-react'
import { btn } from '../../components/ui'
import { InfoTip, Stepper } from '../../components/controls'
import { fmtDate } from '../../lib/market'
import { blank, encodeState, newId, type Leg } from '../calculator/model'
import { START_OPTIONS, closePreview, groupCost, groupValue, netPrice, reserve, stats, unitsOf, type Account, type Group } from './core'
import type { useDemo } from './live'
import { Card, LegLine, MiniPayoff, signed, tone, usd } from './bits'

type Demo = ReturnType<typeof useDemo>
const when = (iso: string, lang: string) => {
  const d = new Date(iso)
  return `${fmtDate(iso.slice(0, 10), lang)}, ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`
}
function Empty({ text, cta }: { text: string; cta?: { label: string; onClick: () => void } }) {
  return (
    <div className="rounded-xl border border-dashed border-line-strong px-5 py-12 text-center">
      <p className="mx-auto max-w-[420px] text-[14.5px] text-mut">{text}</p>
      {cta && <button type="button" onClick={cta.onClick} className={btn('primary', 'md', 'mt-4')}>{cta.label}</button>}
    </div>
  )
}

/* ── positions ── */
export function Positions({ d, toTrade }: { d: Demo; toTrade: () => void }) {
  const { t } = useTranslation()
  const a = d.acct as Account
  if (!a.groups.length) return <Empty text={t('demo.pos.empty')} cta={{ label: t('demo.pos.go'), onClick: toTrade }} />
  return (
    <div className="grid gap-3">
      {a.groups.map((g) => <PositionCard key={g.id} d={d} g={g} />)}
    </div>
  )
}

function toCalc(g: Group) {
  const legs: Leg[] = g.legs.map((l) => ({ id: newId(), side: l.qty > 0 ? 1 : -1, type: l.type, K: l.K, qty: Math.abs(l.qty), exp: l.exp || '', manual: true, prem: l.avg }))
  return `/calculator#s=${encodeState({ ...blank(), tk: g.tk, legs })}`
}

function PositionCard({ d, g }: { d: Demo; g: Group }) {
  const { t, i18n } = useTranslation()
  const a = d.acct as Account
  const [open, setOpen] = useState(false)
  const [closing, setClosing] = useState(false)
  const tot = unitsOf(g)
  const [units, setUnits] = useState(tot)
  const S = d.ctx.spotOf(g.tk)
  const cost = groupCost(g)
  const value = groupValue(g, d.ctx) ?? cost
  const pnl = value - cost - g.comm
  const basis = Math.abs(cost) + (reserve(g.legs, S) || 0)
  const pv = closePreview(g, d.ctx, units, a.commission)
  const held = reserve(g.legs, S)
  return (
    <Card>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-4 px-4 py-3.5 text-left sm:px-5">
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2">
            <span className="font-semibold">{g.tk}</span>
            <span className="truncate text-[14px]">{t(`demo.names.${g.label}`)}</span>
          </span>
          <span className="mt-0.5 block text-[12px] text-dim">{t('demo.pos.opened', { d: when(g.opened, i18n.language) })}</span>
        </span>
        <span className="text-right">
          <span className={clsx('num block text-[16px]', tone(pnl))}>{signed(pnl)}</span>
          <span className={clsx('num block text-[12px]', tone(pnl))}>{basis > 0 ? `${pnl >= 0 ? '+' : '−'}${Math.abs((pnl / basis) * 100).toFixed(1)}%` : ''}</span>
        </span>
        <ChevronDown size={16} className={clsx('shrink-0 text-dim transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="border-t border-line">
          <div className="grid gap-4 px-4 py-4 sm:px-5 md:grid-cols-2">
            <div>
              <div className="grid gap-1.5 text-[13.5px]">
                {g.legs.map((l, i) => {
                  const q = d.ctx.quotes(g.tk, l)
                  return <LegLine key={i} l={l} px={<>{l.avg.toFixed(2)} → {q ? q.mid.toFixed(2) : '—'}</>} />
                })}
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-[12.5px]">
                <div><dt className="text-dim">{cost >= 0 ? t('demo.pos.paid') : t('demo.pos.got')}</dt><dd className="num">{usd(Math.abs(cost))}</dd></div>
                <div><dt className="text-dim">{t('demo.pos.now')}</dt><dd className="num">{signed(value)}</dd></div>
                {held > 0 && <div><dt className="flex items-center gap-1 text-dim">{t('demo.held')}<InfoTip text={t('demo.heldTip')} align="left" /></dt><dd className="num">{usd(held)}</dd></div>}
                <div><dt className="text-dim">{t('demo.pos.comm')}</dt><dd className="num">{usd(g.comm)}</dd></div>
              </dl>
              {g.note && <p className="mt-3 border-l-2 border-line-strong pl-3 text-[13px] italic text-mut">{g.note}</p>}
            </div>
            <div className="rounded-lg border border-line p-2">
              <MiniPayoff legs={g.legs} cost={cost + g.comm} spot={S} />
              <p className="px-1 pt-1 text-[11.5px] text-dim">{t('demo.pos.chart')}</p>
            </div>
          </div>
          <div className="border-t border-line px-4 py-3.5 sm:px-5">
            {!closing ? (
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => setClosing(true)} className={btn('primary', 'md')}>{t('demo.pos.close')}</button>
                <Link to={toCalc(g)} className={btn('secondary', 'md')}>{t('demo.pos.calc')}</Link>
              </div>
            ) : (
              <div className="fade-in grid gap-3 rounded-lg border border-accent/50 bg-accent-soft/50 p-3.5">
                {tot > 1 && (
                  <div className="flex items-center justify-between gap-3 text-[13px]">
                    <span className="text-mut">{t('demo.pos.howMany', { n: tot })}</span>
                    <Stepper label={t('demo.sets')} value={units} min={1} max={tot} onChange={setUnits} className="w-[110px]" />
                  </div>
                )}
                {pv ? (
                  <p className="text-[14px] leading-snug">
                    {pv.cash >= 0 ? t('demo.pos.getBack', { v: usd(pv.cash) }) : t('demo.pos.payToClose', { v: usd(-pv.cash) })}{' '}
                    <span className={tone(pv.pnl)}>{t('demo.pos.result', { v: signed(pv.pnl) })}</span>
                  </p>
                ) : (
                  <p className="text-[13px] text-neg">{t('demo.msg.noQuote')}</p>
                )}
                <div className="flex gap-2">
                  <button type="button" disabled={!pv} onClick={() => d.close(g.id, units < tot ? units : undefined)} className={btn('primary', 'md', 'flex-1')}>{units < tot ? t('demo.pos.closePart', { n: units }) : t('demo.pos.closeAll')}</button>
                  <button type="button" onClick={() => setClosing(false)} className={btn('secondary', 'md')}>{t('demo.cancel')}</button>
                </div>
                <p className="text-[11.5px] text-dim">{t('demo.pos.closeNote')}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </Card>
  )
}

/* ── orders ── */
export function Orders({ d }: { d: Demo }) {
  const { t, i18n } = useTranslation()
  const a = d.acct as Account
  const waiting = a.orders.filter((o) => o.status === 'open')
  const done = a.orders.filter((o) => o.status !== 'open').slice(0, 20)
  return (
    <div className="grid gap-6">
      <section>
        <h3 className="mb-2 flex items-center gap-1.5 text-[14.5px] font-medium">{t('demo.ord.waiting')}<InfoTip text={t('demo.ord.waitingTip')} align="left" /></h3>
        {waiting.length ? (
          <Card>
            <ul>
              {waiting.map((o) => {
                const net = netPrice(o.tk, o.legs, d.ctx)
                return (
                  <li key={o.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line px-4 py-3 last:border-b-0 sm:px-5">
                    <Clock size={16} className="text-accent-text" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14px]"><span className="font-semibold">{o.tk}</span> {t(`demo.names.${o.label}`)} × {o.mult}</span>
                      <span className="block text-[12.5px] text-mut">
                        {(o.limit ?? 0) >= 0 ? t('demo.ord.payLimit', { v: '$' + Math.abs(o.limit ?? 0).toFixed(2) }) : t('demo.ord.getLimit', { v: '$' + Math.abs(o.limit ?? 0).toFixed(2) })}
                        {net != null && <> · {t('demo.ord.nowAt', { v: '$' + Math.abs(net).toFixed(2) })}</>}
                      </span>
                    </span>
                    <button type="button" onClick={() => d.cancel(o.id)} className={btn('secondary', 'sm')}>{t('demo.ord.cancel')}</button>
                  </li>
                )
              })}
            </ul>
          </Card>
        ) : (
          <p className="rounded-xl border border-dashed border-line-strong px-4 py-6 text-center text-[13.5px] text-dim">{t('demo.ord.none')}</p>
        )}
      </section>
      {done.length > 0 && (
        <section>
          <h3 className="mb-2 text-[14.5px] font-medium">{t('demo.ord.recent')}</h3>
          <Card>
            <ul>
              {done.map((o) => (
                <li key={o.id} className="flex items-center gap-4 border-b border-line px-4 py-2.5 text-[13px] last:border-b-0 sm:px-5">
                  <span className="min-w-0 flex-1 truncate"><span className="font-medium">{o.tk}</span> {t(`demo.names.${o.label}`)} × {o.mult}</span>
                  <span className="hidden text-dim sm:inline">{when(o.filledAt ?? o.created, i18n.language)}</span>
                  <span className={clsx('w-[92px] text-right', o.status === 'filled' ? 'text-pos' : 'text-dim')}>{t(`demo.ord.st.${o.status}`)}</span>
                </li>
              ))}
            </ul>
          </Card>
        </section>
      )}
    </div>
  )
}

/* ── results ── */
export function Results({ d }: { d: Demo }) {
  const { t, i18n } = useTranslation()
  const a = d.acct as Account
  const s = stats(a)
  const closes = a.history.filter((h) => h.kind !== 'open').slice().reverse()
  let run = 0
  const pts = [0, ...closes.map((h) => (run += h.pnl ?? 0))]
  return (
    <div className="grid gap-5">
      <dl className="grid grid-cols-2 overflow-hidden rounded-xl border border-line bg-surface md:grid-cols-3 lg:grid-cols-6 [&>div]:border-line [&>div]:border-b [&>div]:border-r">
        <Tile label={t('demo.res.realized')} value={signed(s.realized)} cls={tone(s.realized)} />
        <Tile label={t('demo.res.trades')} value={String(s.n)} sub={s.n ? t('demo.res.winsOf', { w: s.wins, n: s.n }) : undefined} />
        <Tile label={t('demo.res.winRate')} value={s.winRate != null ? `${Math.round(s.winRate * 100)}%` : '—'} />
        <Tile label={t('demo.res.avgWin')} value={s.avgWin != null ? signed(s.avgWin) : '—'} cls="text-pos" />
        <Tile label={t('demo.res.avgLoss')} value={s.avgLoss != null ? signed(s.avgLoss) : '—'} cls="text-neg" />
        <Tile label={t('demo.res.pf')} tip={t('demo.res.pfTip')} value={s.pf == null ? '—' : isFinite(s.pf) ? `$${s.pf.toFixed(2)}` : '∞'} sub={t('demo.res.pfSub')} />
      </dl>

      <Card className="p-4 sm:p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-[14.5px] font-medium">{t('demo.res.curve')}</h3>
          <span className="text-[12px] text-dim">{t('demo.res.comm', { v: usd(s.comm) })}</span>
        </div>
        {closes.length ? <Curve pts={pts} /> : <p className="py-10 text-center text-[13.5px] text-dim">{t('demo.res.curveEmpty')}</p>}
      </Card>

      {s.n > 0 && (
        <Card>
          <h3 className="border-b border-line px-4 py-3 text-[14.5px] font-medium sm:px-5">{t('demo.res.closed')}</h3>
          <ul>
            {a.history.filter((h) => h.kind !== 'open').slice(0, 40).map((h) => (
              <li key={h.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 border-b border-line px-4 py-3 last:border-b-0 sm:px-5">
                <span className="min-w-0">
                  <span className="block truncate text-[14px]"><span className="font-semibold">{h.tk}</span> {t(`demo.names.${h.label}`)}{h.partial && <span className="text-dim"> · {t('demo.res.partial')}</span>}</span>
                  <span className="block text-[12px] text-dim">{h.kind === 'expire' ? t('demo.res.expired') : t('demo.res.closedOn')} {when(h.t, i18n.language)}</span>
                  {h.note && <span className="mt-1 block text-[12.5px] italic text-mut">“{h.note}”</span>}
                </span>
                <span className={clsx('num text-[15px]', tone(h.pnl ?? 0))}>{signed(h.pnl ?? 0)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}
function Tile({ label, value, sub, cls, tip }: { label: string; value: string; sub?: string; cls?: string; tip?: string }) {
  return (
    <div className="-mb-px -mr-px px-4 py-3.5">
      <dt className="flex items-center gap-1.5 text-[12px] text-dim">{label}{tip && <InfoTip text={tip} align="left" />}</dt>
      <dd className={clsx('num mt-1 text-[18px]', cls)}>{value}</dd>
      {sub && <dd className="text-[11.5px] text-dim">{sub}</dd>}
    </div>
  )
}
function Curve({ pts }: { pts: number[] }) {
  const W = 720
  const H = 180
  const hi = Math.max(1, ...pts)
  const lo = Math.min(-1, ...pts)
  const sx = (i: number) => 8 + ((W - 16) * i) / Math.max(1, pts.length - 1)
  const sy = (v: number) => 10 + ((H - 20) * (hi - v)) / (hi - lo)
  const p = pts.map((v, i) => `${i ? 'L' : 'M'}${sx(i).toFixed(1)} ${sy(v).toFixed(1)}`).join('')
  const last = pts[pts.length - 1]
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="mt-3 block h-[180px] w-full" role="img" aria-label={signed(last)}>
      <line x1="0" x2={W} y1={sy(0)} y2={sy(0)} stroke="var(--line-strong)" strokeDasharray="3 4" vectorEffect="non-scaling-stroke" />
      <path d={p} fill="none" stroke={last >= 0 ? 'var(--pos)' : 'var(--neg)'} strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      {pts.map((v, i) => i > 0 && <circle key={i} cx={sx(i)} cy={sy(v)} r="3" fill={v - pts[i - 1] >= 0 ? 'var(--pos)' : 'var(--neg)'} />)}
    </svg>
  )
}

/* ── settings ── */
export function Settings({ d }: { d: Demo }) {
  const { t, i18n } = useTranslation()
  const a = d.acct as Account
  const [bal, setBal] = useState(a.start)
  const [sure, setSure] = useState(false)
  return (
    <div className="grid max-w-[640px] gap-5">
      <Card className="p-4 sm:p-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h3 className="text-[14.5px] font-medium">{t('demo.set.comm')}</h3>
            <p className="mt-0.5 text-[13px] text-mut">{t('demo.set.commLead')}</p>
          </div>
          <Stepper label={t('demo.set.comm')} value={a.commission} min={0} max={5} step={0.05} format={(v) => '$' + v.toFixed(2)} onChange={d.setCommission} className="w-[120px] shrink-0" />
        </div>
      </Card>
      <Card className="p-4 sm:p-5">
        <h3 className="text-[14.5px] font-medium">{t('demo.set.reset')}</h3>
        <p className="mt-0.5 text-[13px] text-mut">{t('demo.set.resetLead')}</p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {START_OPTIONS.map((v) => (
            <button key={v} type="button" onClick={() => setBal(v)} className={clsx('num h-9 rounded-lg border px-3 text-[13.5px]', bal === v ? 'border-accent bg-accent-soft' : 'border-line hover:border-line-strong')}>{usd(v, 0)}</button>
          ))}
        </div>
        {!sure ? (
          <button type="button" onClick={() => setSure(true)} className={btn('secondary', 'md', 'mt-4')}>{t('demo.set.resetBtn')}</button>
        ) : (
          <div className="fade-in mt-4 rounded-lg border border-neg/40 bg-neg/8 p-3.5">
            <p className="text-[13.5px]">{t('demo.set.sure', { v: usd(bal, 0) })}</p>
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={() => (d.reset(bal), setSure(false))} className="h-10 rounded-lg bg-neg px-4 text-[14px] font-medium text-white hover:opacity-90">{t('demo.set.yes')}</button>
              <button type="button" onClick={() => setSure(false)} className={btn('secondary', 'md')}>{t('demo.cancel')}</button>
            </div>
          </div>
        )}
      </Card>
      <p className="text-[12.5px] text-dim">{t('demo.set.info', { d: fmtDate(a.created.slice(0, 10), i18n.language, true), n: a.resets })}</p>
    </div>
  )
}
