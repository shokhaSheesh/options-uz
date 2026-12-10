import { clsx } from 'clsx'
import { useMemo, useRef, useState, type PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Plus, RotateCcw, Save, Trash2, Undo2, X } from 'lucide-react'
import { InfoTip, Segmented, Select, Slider, Stepper } from '../../components/controls'
import { btn } from '../../components/ui'
import { EXPIRIES, TICKERS, fmtDate, getTicker, roundK, strikeStep } from '../../lib/market'
import type { OptType } from '../../lib/engine'
import { Card } from '../backtest/Results'
import { PRESETS, legsFor, newId } from '../calculator/model'
import { SCENARIOS, curve, diffDays, keyOf, midNow, open, replay, stress, tradeAt, type Campaign, type Pos, type State } from './sim'

type DraftLeg = { id: string; side: 1 | -1; type: OptType; K: number; qty: number; exp: string }
type Saved = { id: string; name: string; at: number; camp: Campaign }
const STOCKS = TICKERS.filter((t) => t.tk !== 'SPX').map((t) => t.tk)
const STRATS = ['lc', 'lp', 'bcs', 'bps', 'bup', 'bec', 'ic', 'strd', 'strg', 'csp', 'cc', 'cal']
const CUR = 'ouz_wi_cur'
const SAVED = 'ouz_wi_saved'
const usd = (v: number, d = 0) => `$${Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })}`
const money = (v: number) => (Math.abs(v) < 0.5 ? '$0' : `${v > 0 ? '+' : '−'}${usd(v)}`)
const tone = (v: number) => (v > 0.5 ? 'text-pos' : v < -0.5 ? 'text-neg' : '')
const sPct = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)}%`
const load = <T,>(k: string, d: T): T => {
  try {
    return JSON.parse(localStorage.getItem(k) ?? 'null') ?? d
  } catch {
    return d
  }
}
const store = (k: string, v: unknown) => {
  try {
    if (v == null) localStorage.removeItem(k)
    else localStorage.setItem(k, JSON.stringify(v))
  } catch {
    /* storage full: the scenario still works for this visit */
  }
}

export default function WhatIf() {
  const { t } = useTranslation()
  const [camp, setCampRaw] = useState<(Campaign & { name: string }) | null>(() => load(CUR, null))
  const [saved, setSaved] = useState<Saved[]>(() => load(SAVED, []))
  const setCamp = (c: (Campaign & { name: string }) | null) => {
    setCampRaw(c)
    store(CUR, c)
  }
  const saveNow = () => {
    if (!camp) return
    const s = [{ id: newId(), name: camp.name, at: Date.now(), camp }, ...saved.filter((x) => x.name !== camp.name || JSON.stringify(x.camp) !== JSON.stringify(camp))].slice(0, 20)
    setSaved(s)
    store(SAVED, s)
  }
  const del = (id: string) => {
    const s = saved.filter((x) => x.id !== id)
    setSaved(s)
    store(SAVED, s)
  }
  return (
    <div className="wrap pb-24 pt-5 sm:pt-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-semibold leading-none sm:text-[30px]">{t('wi.title')}</h1>
          <p className="mt-2 max-w-[660px] text-[13.5px] text-mut">{t('wi.subtitle')}</p>
        </div>
        <span className="rounded-md border border-line px-2.5 py-1.5 text-[12px] text-dim">{t('wi.model')}</span>
      </div>
      {camp ? (
        <Run camp={camp} setCamp={setCamp} onSave={saveNow} />
      ) : (
        <Setup onStart={(c) => setCamp(c)} saved={saved} onLoad={(s) => setCamp({ ...s.camp, name: s.name })} onDelete={del} />
      )}
      <p className="mt-6 text-[12px] text-dim">{t('wi.disc')}</p>
    </div>
  )
}

/* ── 1. opening position ── */
function Setup({ onStart, saved, onLoad, onDelete }: { onStart: (c: Campaign & { name: string }) => void; saved: Saved[]; onLoad: (s: Saved) => void; onDelete: (id: string) => void }) {
  const { t, i18n } = useTranslation()
  const [tk, setTk] = useState('NVDA')
  const [strat, setStrat] = useState<string | null>('bcs')
  const [legs, setLegs] = useState<DraftLeg[]>(() => legsFor('bcs', getTicker('NVDA')!))
  const tic = getTicker(tk)!
  const step = strikeStep(tic.S)
  const pick = (id: string, ntk = tk) => (setStrat(id), setLegs(legsFor(id, getTicker(ntk)!)))
  const upd = (id: string, p: Partial<DraftLeg>) => (setStrat(null), setLegs((ls) => ls.map((l) => (l.id === id ? { ...l, ...p } : l))))
  const add = (type: OptType) => {
    setStrat(null)
    setLegs((ls) => [...ls, { id: newId(), side: 1, type, K: type === 'S' ? 0 : roundK(tic.S, step), qty: type === 'S' ? 100 : 1, exp: EXPIRIES[4].date }])
  }
  const net = legs.reduce((a, l) => a - l.side * l.qty * (l.type === 'S' ? 1 : 100) * midNow(tk, { type: l.type, K: l.K, exp: l.exp }), 0)
  const name = strat ? PRESETS.find((p) => p.id === strat)!.name : t('wi.custom')
  return (
    <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
      <Card title={t('wi.setup')}>
        <div className="grid gap-4 sm:grid-cols-[200px_minmax(0,1fr)]">
          <div>
            <p className="mb-1.5 text-[12px] text-dim">{t('wi.stock')}</p>
            <Select label={t('wi.stock')} value={tk} onChange={(v) => (setTk(v), pick(strat ?? 'bcs', v))} options={STOCKS.map((x) => ({ value: x, label: x, hint: getTicker(x)?.short }))} className="w-full" buttonClass="h-10 rounded-lg border-line-strong px-3 text-[14px]" />
            <p className="num mt-1.5 text-[12.5px] text-mut">${tic.S.toFixed(2)} · IV {tic.iv}%</p>
          </div>
          <div className="min-w-0">
            <p className="mb-1.5 text-[12px] text-dim">{t('wi.strategy')}</p>
            <div className="flex flex-wrap gap-1.5">
              {STRATS.map((id) => (
                <button key={id} type="button" onClick={() => pick(id)} aria-pressed={strat === id} className={clsx('rounded-lg border px-2.5 py-1.5 text-[12.5px] transition-colors', strat === id ? 'border-accent bg-accent/[0.06] text-ink' : 'border-line text-mut hover:border-line-strong hover:text-ink')}>
                  {PRESETS.find((p) => p.id === id)!.name}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-5 grid gap-2">
          {legs.map((l) => (
            <div key={l.id} className="grid grid-cols-2 items-center gap-2 rounded-lg border border-line p-2.5 sm:grid-cols-[auto_auto_minmax(0,1fr)_auto_auto_auto]">
              <Segmented label={t('wi.side')} value={l.side === 1 ? 'b' : 's'} onChange={(v) => upd(l.id, { side: v === 'b' ? 1 : -1 })} options={[{ value: 'b', label: t('wi.buy') }, { value: 's', label: t('wi.sell') }]} />
              <span className="text-right text-[13px] font-medium sm:text-left">{t(`wi.type.${l.type}`)}</span>
              {l.type === 'S' ? (
                <span className="text-[12.5px] text-dim max-sm:col-span-2">{t('wi.shares')}</span>
              ) : (
                <Select label={t('wi.exp')} value={l.exp} onChange={(v) => upd(l.id, { exp: v })} options={EXPIRIES.slice(0, 12).map((e) => ({ value: e.date, label: fmtDate(e.date, i18n.language, true), hint: t('wi.dte', { n: e.dte }) }))} className="max-sm:col-span-2" />
              )}
              {l.type !== 'S' ? <Stepper label={t('wi.strike')} value={l.K} step={step} min={step} onChange={(v) => upd(l.id, { K: v })} format={(v) => `$${v}`} /> : <span />}
              <Stepper label={t('wi.qty')} value={l.qty} step={l.type === 'S' ? 100 : 1} min={l.type === 'S' ? 100 : 1} max={l.type === 'S' ? 1000 : 20} onChange={(v) => upd(l.id, { qty: v })} format={(v) => `×${v}`} />
              <button type="button" onClick={() => (setStrat(null), setLegs((ls) => ls.filter((x) => x.id !== l.id)))} aria-label={t('wi.remove')} className="grid h-8 w-8 place-items-center justify-self-end rounded-md text-dim hover:bg-surface-2 hover:text-ink">
                <X size={15} />
              </button>
            </div>
          ))}
          {!legs.length && <p className="rounded-lg border border-dashed border-line-strong px-4 py-6 text-center text-[13.5px] text-mut">{t('wi.noLegs')}</p>}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {(['C', 'P', 'S'] as OptType[]).map((ty) => (
            <button key={ty} type="button" onClick={() => add(ty)} className={btn('secondary', 'sm')}>
              <Plus size={13} /> {t(`wi.add.${ty}`)}
            </button>
          ))}
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <p className="text-[14px]">
            {net < 0 ? t('wi.pay') : t('wi.get')} <b className="num font-medium">{usd(net)}</b> <span className="text-[12.5px] text-dim">· {t('wi.atMid')}</span>
          </p>
          <button type="button" disabled={!legs.length} onClick={() => onStart({ ...open(tk, legs), name: `${tk} · ${name}` })} className={btn('primary', 'md')}>
            {t('wi.start')}
          </button>
        </div>
      </Card>

      <div className="grid content-start gap-4">
        <Card title={t('wi.how')}>
          <ol className="grid gap-2.5 text-[13px] text-mut">
            {[1, 2, 3].map((n) => (
              <li key={n} className="flex gap-2.5">
                <span className="grid h-5 w-5 flex-none place-items-center rounded-full bg-surface-2 text-[11px] font-medium text-ink">{n}</span>
                {t(`wi.howS.${n}`)}
              </li>
            ))}
          </ol>
        </Card>
        <Card title={t('wi.saved')}>
          {!saved.length ? (
            <p className="text-[13px] text-dim">{t('wi.savedNone')}</p>
          ) : (
            <ul className="grid gap-1.5">
              {saved.map((s) => {
                const last = replay(s.camp).at(-1)!
                return (
                  <li key={s.id} className="flex items-center gap-2">
                    <button type="button" onClick={() => onLoad(s)} className="min-w-0 flex-1 rounded-md px-2 py-1.5 text-left hover:bg-surface-2">
                      <span className="block truncate text-[13.5px]">{s.name}</span>
                      <span className="text-[11.5px] text-dim">
                        {t('wi.steps', { n: s.camp.steps.length - 1 })} · <span className={tone(last.pnl)}>{money(last.pnl)}</span>
                      </span>
                    </button>
                    <button type="button" onClick={() => onDelete(s.id)} aria-label={t('wi.del')} className="grid h-8 w-8 place-items-center rounded-md text-dim hover:bg-surface-2 hover:text-neg">
                      <Trash2 size={14} />
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      </div>
    </div>
  )
}

/* ── 2. stepping through time ── */
function Run({ camp, setCamp, onSave }: { camp: Campaign & { name: string }; setCamp: (c: (Campaign & { name: string }) | null) => void; onSave: () => void }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const states = useMemo(() => replay(camp), [camp])
  const [sel, setSel] = useState<number | null>(null)
  const [savedTick, setSavedTick] = useState(false)
  const k = sel != null && sel < states.length ? sel : states.length - 1
  const st = states[k]
  const last = states[states.length - 1]
  const isLast = k === states.length - 1
  const firstExp = last.pos.filter((p) => p.type !== 'S').map((p) => p.exp).sort()[0] ?? null
  const done = !last.pos.length

  const push = (days: number, move: number, ivd: number) => {
    const c = structuredClone(camp)
    c.steps.push({ days, S: +(last.S * (1 + move / 100)).toFixed(2), iv: Math.max(5, last.iv + ivd), trades: [] })
    setSel(null)
    setCamp(c)
  }
  const trade = (pos: Pos | { type: OptType; K: number; exp: string }, qty: number) => {
    const c = structuredClone(camp)
    c.steps[c.steps.length - 1].trades.push(tradeAt(c, last, { type: pos.type, K: pos.K, exp: pos.exp }, qty))
    setCamp(c)
  }
  const closeAll = () => {
    const c = structuredClone(camp)
    c.steps[c.steps.length - 1].trades.push(...last.pos.map((p) => tradeAt(c, last, p, -p.qty)))
    setCamp(c)
  }
  const undo = () => {
    const c = structuredClone(camp)
    if (c.steps.length > 1) c.steps.pop()
    setSel(null)
    setCamp(c)
  }

  return (
    <div className="mt-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3 sm:px-5">
        <div className="min-w-0">
          <p className="truncate text-[15px] font-medium">{camp.name}</p>
          <p className="text-[12.5px] text-mut">{t('wi.opened', { d: fmtDate(camp.start, lang, true), s: camp.S0.toFixed(2), iv: camp.iv0 })}</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => (onSave(), setSavedTick(true), setTimeout(() => setSavedTick(false), 1600))} className={btn('secondary', 'sm')}>
            <Save size={14} /> {savedTick ? t('wi.savedOk') : t('wi.save')}
          </button>
          <button type="button" onClick={() => setCamp(null)} className={btn('ghost', 'sm')}>
            <RotateCcw size={14} /> {t('wi.restart')}
          </button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
        <div className="grid content-start gap-4">
          {done ? (
            <section className="rounded-xl border border-line bg-surface p-4 sm:p-5">
              <p className="text-[12px] text-dim">{t('wi.final')}</p>
              <p className={clsx('num mt-1 text-[28px] font-semibold', tone(last.pnl))}>{money(last.pnl)}</p>
              <p className="mt-1 text-[13px] text-mut">{t('wi.finalSub', { n: diffDays(camp.start, last.date) })}</p>
              <button type="button" onClick={undo} className={clsx(btn('secondary', 'sm'), 'mt-3')}><Undo2 size={14} /> {t('wi.undo')}</button>
            </section>
          ) : (
            <NextStep last={last} firstExp={firstExp} onGo={push} />
          )}
          <Card title={t('wi.timeline')}>
            <ol className="grid gap-1">
              {states.map((s, i) => {
                const prev = i ? states[i - 1] : null
                const step = camp.steps[i]
                return (
                  <li key={i}>
                    <button type="button" onClick={() => setSel(i)} aria-current={i === k ? 'step' : undefined} className={clsx('grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors', i === k ? 'bg-surface-2' : 'hover:bg-surface-2/60')}>
                      <span className={clsx('grid h-6 w-6 place-items-center rounded-full text-[11px] font-medium', i === k ? 'bg-accent text-accent-ink' : 'bg-surface-2 text-mut')}>{i}</span>
                      <span className="min-w-0">
                        <span className="block text-[13px]">{i === 0 ? t('wi.stepOpen') : t('wi.stepDay', { n: diffDays(camp.start, s.date) })} · <span className="text-mut">{fmtDate(s.date, lang)}</span></span>
                        <span className="num block truncate text-[11.5px] text-dim">
                          ${s.S.toFixed(2)}{prev ? ` (${sPct((s.S / prev.S - 1) * 100)})` : ''} · IV {s.iv.toFixed(0)}%
                          {step.trades.length > 0 && i > 0 ? ` · ${t('wi.nTrades', { n: step.trades.length })}` : ''}
                          {s.expired.length > 0 ? ` · ${t('wi.nExpired', { n: s.expired.length })}` : ''}
                        </span>
                      </span>
                      <b className={clsx('num text-[13px] font-medium', tone(s.pnl))}>{money(s.pnl)}</b>
                    </button>
                  </li>
                )
              })}
            </ol>
            {states.length > 1 && !done && (
              <button type="button" onClick={undo} className={clsx(btn('ghost', 'sm'), 'mt-2')}><Undo2 size={14} /> {t('wi.undo')}</button>
            )}
          </Card>
        </div>

        <div className="grid min-w-0 content-start gap-4">
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-4">
            <Tile label={t('wi.k.pnl')} value={money(st.pnl)} cls={tone(st.pnl)} sub={st.realized ? t('wi.k.real', { v: money(st.realized) }) : undefined} />
            <Tile label={t('wi.k.value')} tip={t('wi.k.valueTip')} value={`${st.value < 0 ? '−' : ''}${usd(st.value)}`} />
            <Tile label={t('wi.k.theta')} tip={t('wi.k.thetaTip')} value={money(st.greeks.t)} cls={tone(st.greeks.t)} />
            <Tile label={t('wi.k.delta')} tip={t('wi.k.deltaTip', { tk: camp.tk })} value={money(st.greeks.d)} sub={t('wi.k.vega', { v: money(st.greeks.v) })} />
          </dl>

          {st.pos.length > 0 && (
            <Card title={<>{t('wi.chart')} <span className="font-normal text-dim">· {fmtDate(st.date, lang, true)}</span></>}>
              <Chart camp={camp} st={st} />
            </Card>
          )}

          <Card title={<>{t('wi.positions')} <span className="font-normal text-dim">· {k === 0 ? t('wi.stepOpen') : t('wi.stepDay', { n: diffDays(camp.start, st.date) })}</span></>} aside={isLast && st.pos.length > 0 ? <button type="button" onClick={closeAll} className={btn('secondary', 'sm')}>{t('wi.closeAll')}</button> : undefined}>
            {!st.pos.length ? (
              <p className="text-[13.5px] text-mut">{t('wi.noPos')}</p>
            ) : (
              <ul className="grid gap-2">
                {st.pos.map((p) => {
                  const now = p.type === 'S' ? st.S : valueNow(camp, p, st)
                  const m = p.type === 'S' ? 1 : 100
                  const pl = (now - p.avg) * p.qty * m
                  return (
                    <li key={keyOf(p)} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-lg border border-line px-3 py-2.5 sm:grid-cols-[minmax(0,1fr)_110px_110px_90px_auto]">
                      <span className="min-w-0 text-[13.5px]">
                        <b className={clsx('font-medium', p.qty > 0 ? 'text-pos' : 'text-neg')}>{p.qty > 0 ? t('wi.long') : t('wi.short')} {Math.abs(p.qty)}</b>{' '}
                        {p.type === 'S' ? t('wi.shares') : `${camp.tk} $${p.K} ${t(`wi.type.${p.type}`)}`}
                        {p.type !== 'S' && <span className="block text-[11.5px] text-dim">{t('wi.expires', { d: fmtDate(p.exp, lang), n: Math.max(0, diffDays(st.date, p.exp)) })}</span>}
                      </span>
                      <span className="num text-[12.5px] text-mut max-sm:hidden">{t('wi.avg')} ${p.avg.toFixed(2)}</span>
                      <span className="num text-[12.5px] text-mut max-sm:hidden">{t('wi.now')} ${now.toFixed(2)}</span>
                      <b className={clsx('num text-right text-[13.5px] font-medium', tone(pl))}>{money(pl)}</b>
                      {isLast ? (
                        <button type="button" onClick={() => trade(p, -p.qty)} className="justify-self-end rounded-md border border-line px-2.5 py-1 text-[12px] text-mut hover:border-line-strong hover:text-ink max-sm:col-span-2">{t('wi.close')}</button>
                      ) : (
                        <span className="max-sm:hidden" />
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
            {isLast && !done && <AddLeg camp={camp} st={last} onAdd={trade} />}
            {!isLast && <p className="mt-3 text-[12px] text-dim">{t('wi.pastStep')}</p>}
          </Card>

          {st.pos.length > 0 && (
            <Card title={<>{t('wi.stress')} <InfoTip text={t('wi.stressTip')} /></>}>
              <Stress camp={camp} st={st} />
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
const valueNow = (camp: Campaign, p: Pos, st: State) => {
  const c = curve(camp, { ...st, pos: [{ ...p, qty: 1 }], cash: 0 }, [st.S]).now[0]
  return c / (p.type === 'S' ? 1 : 100)
}

function Tile({ label, tip, value, cls, sub }: { label: string; tip?: string; value: string; cls?: string; sub?: string }) {
  return (
    <div className="bg-surface px-4 py-3.5">
      <dt className="flex items-center gap-1.5 text-[12px] text-dim">{label}{tip && <InfoTip text={tip} />}</dt>
      <dd className={clsx('num mt-1 text-[20px] leading-tight', cls)}>{value}</dd>
      {sub && <dd className="mt-0.5 text-[11.5px] text-dim">{sub}</dd>}
    </div>
  )
}

function NextStep({ last, firstExp, onGo }: { last: State; firstExp: string | null; onGo: (days: number, move: number, iv: number) => void }) {
  const { t, i18n } = useTranslation()
  const [days, setDays] = useState(7)
  const [move, setMove] = useState(0)
  const [ivd, setIvd] = useState(0)
  const toExp = firstExp ? Math.max(1, diffDays(last.date, firstExp)) : null
  const quick = [{ k: 'd1', n: 1 }, { k: 'w1', n: 7 }, { k: 'w2', n: 14 }, { k: 'm1', n: 30 }, ...(toExp ? [{ k: 'exp', n: toExp }] : [])]
  const S = last.S * (1 + move / 100)
  const chip = (on: boolean) => clsx('rounded-full border px-2.5 py-1 text-[12px] transition-colors', on ? 'border-accent bg-accent/[0.06] text-ink' : 'border-line text-mut hover:border-line-strong hover:text-ink')
  return (
    <Card title={t('wi.next')}>
      <p className="mb-2 text-[12px] text-dim">{t('wi.quick')}</p>
      <div className="flex flex-wrap gap-1.5">
        {SCENARIOS.map((s) => (
          <button key={s.id} type="button" onClick={() => (setDays(s.days), setMove(s.move), setIvd(s.iv))} className={chip(days === s.days && move === s.move && ivd === s.iv)}>
            {t(`wi.sc.${s.id}`)}
          </button>
        ))}
      </div>

      <div className="mt-4 grid gap-4">
        <div>
          <div className="mb-1.5 flex items-center justify-between text-[12px] text-dim">
            <span>{t('wi.days')}</span>
            <Stepper label={t('wi.days')} value={days} min={1} max={365} onChange={setDays} format={(v) => t('wi.dte', { n: v })} />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {quick.map((q) => (
              <button key={q.k} type="button" onClick={() => setDays(q.n)} className={chip(days === q.n)}>{t(`wi.q.${q.k}`)}</button>
            ))}
          </div>
        </div>
        <div>
          <div className="mb-2 flex items-baseline justify-between text-[12px]">
            <span className="text-dim">{t('wi.price')}</span>
            <span className="num text-[13px]">${S.toFixed(2)} <span className={tone(move)}>{sPct(move)}</span></span>
          </div>
          <Slider label={t('wi.price')} value={move} min={-30} max={30} center={0} onChange={(v) => setMove(Math.round(v * 2) / 2)} />
        </div>
        <div>
          <div className="mb-2 flex items-baseline justify-between text-[12px]">
            <span className="flex items-center gap-1.5 text-dim">{t('wi.iv')}<InfoTip text={t('wi.ivTip')} /></span>
            <span className="num text-[13px]">{Math.max(5, last.iv + ivd).toFixed(0)}% <span className="text-dim">({ivd > 0 ? '+' : ivd < 0 ? '−' : '±'}{Math.abs(ivd)})</span></span>
          </div>
          <Slider label={t('wi.iv')} value={ivd} min={-30} max={30} center={0} onChange={(v) => setIvd(Math.round(v))} />
        </div>
      </div>
      <button type="button" onClick={() => (onGo(days, move, ivd), setMove(0), setIvd(0))} className={clsx(btn('primary', 'md'), 'mt-5 w-full justify-center')}>
        {t('wi.go', { d: fmtDate(new Date(Date.parse(last.date) + days * 864e5).toISOString().slice(0, 10), i18n.language) })}
      </button>
      {toExp != null && days >= toExp && <p className="mt-2 text-[12px] text-mut">{t('wi.expNote')}</p>}
    </Card>
  )
}

function AddLeg({ camp, st, onAdd }: { camp: Campaign; st: State; onAdd: (c: { type: OptType; K: number; exp: string }, qty: number) => void }) {
  const { t, i18n } = useTranslation()
  const [openF, setOpenF] = useState(false)
  const step = strikeStep(st.S)
  const exps = EXPIRIES.filter((e) => e.date > st.date).slice(0, 10)
  const [side, setSide] = useState<'b' | 's'>('s')
  const [type, setType] = useState<'C' | 'P'>('C')
  const [K, setK] = useState(roundK(st.S, step))
  const [exp, setExp] = useState(exps[2]?.date ?? exps[0]?.date ?? '')
  const [qty, setQty] = useState(1)
  if (!exps.length) return null
  const fill = tradeAt(structuredClone(camp), st, { type, K, exp }, 1).fill
  if (!openF)
    return (
      <button type="button" onClick={() => setOpenF(true)} className={clsx(btn('ghost', 'sm'), 'mt-3')}>
        <Plus size={14} /> {t('wi.adjust')}
      </button>
    )
  return (
    <div className="mt-3 rounded-lg border border-dashed border-line-strong p-3">
      <p className="mb-2 text-[12.5px] text-mut">{t('wi.adjustSub')}</p>
      <div className="flex flex-wrap items-center gap-2">
        <Segmented label={t('wi.side')} value={side} onChange={setSide} options={[{ value: 'b', label: t('wi.buy') }, { value: 's', label: t('wi.sell') }]} />
        <Segmented label={t('wi.typeL')} value={type} onChange={setType} options={[{ value: 'C', label: t('wi.type.C') }, { value: 'P', label: t('wi.type.P') }]} />
        <Stepper label={t('wi.strike')} value={K} step={step} min={step} onChange={setK} format={(v) => `$${v}`} />
        <Select label={t('wi.exp')} value={exp} onChange={setExp} options={exps.map((e) => ({ value: e.date, label: fmtDate(e.date, i18n.language, true) }))} />
        <Stepper label={t('wi.qty')} value={qty} min={1} max={20} onChange={setQty} format={(v) => `×${v}`} />
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <span className="num text-[12.5px] text-mut">{t('wi.fillAt', { v: fill.toFixed(2), tot: usd(fill * 100 * qty) })}</span>
        <span className="flex gap-2">
          <button type="button" onClick={() => setOpenF(false)} className={btn('ghost', 'sm')}>{t('wi.cancel')}</button>
          <button type="button" onClick={() => (onAdd({ type, K, exp }, side === 'b' ? qty : -qty), setOpenF(false))} className={btn('primary', 'sm')}>{t('wi.addTrade')}</button>
        </span>
      </div>
    </div>
  )
}

/* ── P/L across prices at the selected step ── */
function Chart({ camp, st }: { camp: Campaign; st: State }) {
  const { t, i18n } = useTranslation()
  const [hi, setHi] = useState<number | null>(null)
  const box = useRef<SVGSVGElement>(null)
  const W = 720
  const H = 220
  const n = 121
  const lo = st.S * 0.7
  const hiS = st.S * 1.3
  const xs = Array.from({ length: n }, (_, i) => lo + ((hiS - lo) * i) / (n - 1))
  const c = curve(camp, st, xs)
  const all = [...c.now, ...c.exp, 0]
  const top = Math.max(...all)
  const bot = Math.min(...all)
  const pad = (top - bot) * 0.08 || 1
  const sy = (v: number) => (H * (top + pad - v)) / (top - bot + 2 * pad)
  const sx = (i: number) => (i / (n - 1)) * W
  const path = (ys: number[]) => ys.map((v, i) => `${i ? 'L' : 'M'}${sx(i).toFixed(1)} ${sy(v).toFixed(1)}`).join('')
  const k = hi ?? (n - 1) / 2
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const r = box.current!.getBoundingClientRect()
    setHi(Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left) / r.width) * (n - 1)))))
  }
  const sameDay = c.firstExp <= st.date
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-[12.5px]">
        <span className="num text-dim">{camp.tk} ${xs[k].toFixed(2)}</span>
        <span className="flex items-center gap-1.5"><i className="h-0.5 w-3 bg-accent" /><span className="text-mut">{t('wi.onDay', { d: fmtDate(st.date, i18n.language) })}</span><b className={clsx('num font-medium', tone(c.now[k]))}>{money(c.now[k])}</b></span>
        {!sameDay && <span className="flex items-center gap-1.5"><i className="h-0 w-3 border-t border-dashed border-mut" /><span className="text-mut">{t('wi.atExp', { d: fmtDate(c.firstExp, i18n.language) })}</span><b className={clsx('num font-medium', tone(c.exp[k]))}>{money(c.exp[k])}</b></span>}
      </div>
      <svg ref={box} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" onPointerMove={move} onPointerLeave={() => setHi(null)} className="block h-[200px] w-full touch-pan-y sm:h-[230px]" role="img" aria-label={t('wi.chart')}>
        <rect x="0" y={sy(0)} width={W} height={H - sy(0)} fill="var(--neg)" fillOpacity=".04" />
        <line x1="0" x2={W} y1={sy(0)} y2={sy(0)} stroke="var(--line-strong)" vectorEffect="non-scaling-stroke" />
        {!sameDay && <path d={path(c.exp)} fill="none" stroke="var(--mut)" strokeWidth="1.25" strokeDasharray="4 3" vectorEffect="non-scaling-stroke" />}
        <path d={path(c.now)} fill="none" stroke="var(--accent)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        <line x1={W / 2} x2={W / 2} y1="0" y2={H} stroke="var(--ink)" strokeOpacity=".35" vectorEffect="non-scaling-stroke" />
        {hi != null && <line x1={sx(k)} x2={sx(k)} y1="0" y2={H} stroke="var(--ink)" strokeOpacity=".3" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />}
      </svg>
      <div className="mt-1.5 flex justify-between text-[11px] text-dim">
        <span className="num">${lo.toFixed(0)} (−30%)</span>
        <span className="num text-ink/70">${st.S.toFixed(2)}</span>
        <span className="num">${hiS.toFixed(0)} (+30%)</span>
      </div>
    </div>
  )
}

function Stress({ camp, st }: { camp: Campaign; st: State }) {
  const { t } = useTranslation()
  const moves = [-15, -10, -5, 0, 5, 10, 15]
  const shifts = [10, 0, -10]
  const g = stress(camp, st, moves, shifts)
  const mx = Math.max(1, ...g.flat().map(Math.abs))
  return (
    <div className="-mx-4 overflow-x-auto sm:-mx-5">
      <table className="w-full min-w-[520px] border-separate border-spacing-1 px-3 text-[12.5px] sm:px-4">
        <thead>
          <tr>
            <th className="px-1 text-left text-[11.5px] font-normal text-dim">{t('wi.ivCol')}</th>
            {moves.map((m) => (
              <th key={m} className="num px-1 text-center text-[11.5px] font-normal text-dim">{m > 0 ? '+' : ''}{m}%</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {g.map((row, i) => (
            <tr key={shifts[i]}>
              <th className="num whitespace-nowrap px-1 text-left text-[11.5px] font-normal text-dim">{shifts[i] > 0 ? '+' : shifts[i] < 0 ? '−' : '±'}{Math.abs(shifts[i])}</th>
              {row.map((v, j) => (
                <td key={j} className={clsx('num rounded px-1.5 py-2 text-center', tone(v), moves[j] === 0 && shifts[i] === 0 && 'ring-1 ring-ink/30')} style={{ background: `color-mix(in oklab, ${v >= 0 ? 'var(--pos)' : 'var(--neg)'} ${Math.round((Math.abs(v) / mx) * 22)}%, transparent)` }}>
                  {money(v)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

