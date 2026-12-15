/**
 * Sample "live" market for the paper account. Prices drift gently during New York hours and stand
 * still at the last close outside them. Quotes come from the same engine as the calculator.
 */
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { bs, isAmerican, price } from '../../lib/engine'
import { EXPIRIES, fmtDate, getTicker, ivAt, RATE, strikes } from '../../lib/market'
import {
  checkOpen, closeGroup, equity, fillOpen, inSession, legMult, limitHit, newAccount, sessionEndBefore, snapEquity, uid,
  type Account, type Ctx, type Hist, type OLeg, type Order, type Q,
} from './core'

const DAY = 864e5
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7)
const priceTime = (now: number) => sessionEndBefore(now) ?? now
function wiggle(tk: string, t: number) {
  const h = Math.abs(hash(tk))
  const m = t / 60000
  return 0.55 * Math.sin(m / 37 + (h % 7)) + 0.3 * Math.sin(m / 11 + ((h >> 3) % 5)) + 0.15 * Math.sin(m / 3.1 + ((h >> 5) % 3))
}
export function spotAt(tk: string, now: number) {
  const t = getTicker(tk)
  if (!t) return 0
  const sd = (t.iv / 100) * Math.sqrt(1 / 252)
  return +(t.S * Math.exp(sd * 0.6 * wiggle(tk, priceTime(now)))).toFixed(2)
}
export const prevClose = (tk: string) => {
  const t = getTicker(tk)
  return t ? t.S / (1 + t.chg / 100) : 0
}
export const liveExpiries = (now: number) => EXPIRIES.filter((e) => Date.parse(e.date + 'T21:00:00Z') > now)
export const daysLeft = (exp: string, now: number) => Math.max(0, Math.ceil((Date.parse(exp + 'T21:00:00Z') - now) / DAY))
export const chainStrikes = (tk: string) => {
  const t = getTicker(tk)
  return t ? strikes(t.S) : []
}

const cache = new Map<string, Q | null>()
export function quoteAt(tk: string, l: OLeg, now: number): Q | null {
  const S = spotAt(tk, now)
  if (l.type === 'S') return { bid: S, ask: S, mid: S, stock: true }
  const pt = priceTime(now)
  const key = `${tk}|${l.type}|${l.K}|${l.exp}|${pt}`
  if (cache.has(key)) return cache.get(key)!
  if (cache.size > 6000) cache.clear()
  const t0 = getTicker(tk)
  if (!t0) return null
  const days = Math.max((Date.parse(l.exp + 'T21:00:00Z') - pt) / DAY, 0.05)
  const t = { ...t0, S }
  const iv = ivAt(t, l.K, days)
  const T = days / 365
  const mid = price(l.type, S, l.K, T, iv / 100, RATE / 100, isAmerican(tk))
  const half = Math.max(0.01, Math.min(mid * 0.025 + 0.015, 0.6))
  const r2 = (x: number) => Math.max(0, Math.round(x * 100) / 100)
  const bid = r2(mid - half)
  const ask = r2(Math.max(mid + half, bid + 0.01))
  const q: Q = { bid, ask, mid: (bid + ask) / 2, delta: bs(l.type, S, l.K, T, iv / 100, RATE / 100).d }
  cache.set(key, q)
  return q
}

/* ── quick starts (around the money, on the chosen expiry) ── */
export const QUICK = ['bullCall', 'longCall', 'bullPut', 'csp', 'bearPut', 'longPut', 'bearCall', 'ironCondor', 'longStraddle', 'coveredCall'] as const
export type QuickId = (typeof QUICK)[number]
export const QUICK_VIEW: Record<QuickId, 'up' | 'down' | 'flat' | 'move'> = {
  longCall: 'up', bullCall: 'up', bullPut: 'up', csp: 'up', coveredCall: 'up',
  longPut: 'down', bearPut: 'down', bearCall: 'down', ironCondor: 'flat', longStraddle: 'move',
}
export function quickLegs(id: QuickId, tk: string, exp: string, now: number): OLeg[] {
  const S = spotAt(tk, now)
  const ks = chainStrikes(tk)
  const k = (f: number) => ks.reduce((a, b) => (Math.abs(b - S * f) < Math.abs(a - S * f) ? b : a), ks[0])
  const L = (type: 'C' | 'P', K: number, qty: number): OLeg => ({ type, K, exp, qty })
  switch (id) {
    case 'longCall': return [L('C', k(1), 1)]
    case 'longPut': return [L('P', k(1), 1)]
    case 'bullCall': return [L('C', k(1), 1), L('C', k(1.05), -1)]
    case 'bearPut': return [L('P', k(1), 1), L('P', k(0.95), -1)]
    case 'bullPut': return [L('P', k(0.97), -1), L('P', k(0.92), 1)]
    case 'bearCall': return [L('C', k(1.03), -1), L('C', k(1.08), 1)]
    case 'csp': return [L('P', k(0.95), -1)]
    case 'ironCondor': return [L('P', k(0.96), -1), L('P', k(0.92), 1), L('C', k(1.04), -1), L('C', k(1.08), 1)]
    case 'longStraddle': return [L('C', k(1), 1), L('P', k(1), 1)]
    case 'coveredCall': return [{ type: 'S', K: 0, exp: '', qty: 100 }, L('C', k(1.05), -1)]
  }
}

/* ── account hook ── */
const KEY = 'ouz_demo_v1'
/** Calculator → Demo hand-off: { tk, legs: OLeg[] } waiting to be loaded into the order ticket */
export const DEMO_TICKET = 'ouz_demo_ticket'
const load = (): Account | null => {
  try {
    const a = JSON.parse(localStorage.getItem(KEY) || 'null')
    return a && a.v === 1 ? a : null
  } catch {
    return null
  }
}
const save = (a: Account | null) => {
  try {
    if (a) localStorage.setItem(KEY, JSON.stringify(a))
    else localStorage.removeItem(KEY)
  } catch {
    /* storage full or blocked — the session still works */
  }
}

export type Event = { id: string; k: 'filled' | 'queued' | 'closed' | 'cancelled' | 'limitFilled'; label: string; tk: string; v?: number }

export function useDemo() {
  const { t, i18n } = useTranslation()
  const [acct, setAcct] = useState<Account | null>(load)
  const [now, setNow] = useState(() => Date.now())
  const [ev, setEv] = useState<Event | null>(null)
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 4000)
    return () => clearInterval(id)
  }, [])
  useEffect(() => {
    if (!ev) return
    const id = setTimeout(() => setEv(null), 4200)
    return () => clearTimeout(id)
  }, [ev])

  const lang = i18n.language
  const ctx: Ctx = useMemo(
    () => ({
      quotes: (tk, l) => quoteAt(tk, l, now),
      spotOf: (tk) => spotAt(tk, now),
      name: (l) => (l.type === 'S' ? t('demo.shares') : `${l.K} ${l.type === 'C' ? 'call' : 'put'} · ${fmtDate(l.exp, lang)}`),
    }),
    [now, t, lang],
  )

  const commit = (a: Account) => {
    save(a)
    setAcct(a)
  }

  // every tick: waiting limit orders, expired options, today's equity
  useEffect(() => {
    if (!acct) return
    const a: Account = structuredClone(acct)
    for (const o of a.orders) {
      if (o.status === 'open' && limitHit(o, ctx) && checkOpen(a, o, ctx).ok) {
        fillOpen(a, o, ctx)
        setEv({ id: uid(), k: 'limitFilled', label: o.label, tk: o.tk, v: o.fillPx })
      }
    }
    settleExpired(a, ctx, now)
    snapEquity(a, equity(a, ctx))
    commit(a)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now])

  const mutate = (fn: (a: Account) => void) => {
    if (!acct) return
    const a: Account = structuredClone(acct)
    fn(a)
    commit(a)
  }

  return {
    acct,
    now,
    ctx,
    ev,
    open: inSession(now),
    create: (start: number) => commit(newAccount(start)),
    reset: (start: number) => acct && commit(newAccount(start, acct)),
    setCommission: (v: number) => mutate((a) => (a.commission = v)),
    place: (o: Omit<Order, 'id' | 'status' | 'created'>) =>
      mutate((a) => {
        const order: Order = { ...o, id: uid(), status: 'open', created: new Date().toISOString() }
        a.orders.unshift(order)
        if (order.kind === 'market' || limitHit(order, ctx)) {
          fillOpen(a, order, ctx)
          setEv({ id: uid(), k: 'filled', label: order.label, tk: order.tk, v: order.fillPx })
        } else setEv({ id: uid(), k: 'queued', label: order.label, tk: order.tk, v: order.limit ?? undefined })
        if (a.orders.length > 80) a.orders.length = 80
      }),
    cancel: (id: string) =>
      mutate((a) => {
        const o = a.orders.find((x) => x.id === id)
        if (o && o.status === 'open') {
          o.status = 'cancelled'
          setEv({ id: uid(), k: 'cancelled', label: o.label, tk: o.tk })
        }
      }),
    close: (gid: string, units?: number) =>
      mutate((a) => {
        const h = closeGroup(a, gid, ctx, new Date(), null, { units })
        if (h && !('error' in h)) setEv({ id: uid(), k: 'closed', label: h.label, tk: h.tk, v: h.pnl })
      }),
  }
}

/** expired options settle in cash at intrinsic value */
function settleExpired(a: Account, ctx: Ctx, now: number) {
  for (const g of [...a.groups]) {
    const exp = g.legs.filter((l) => l.type !== 'S' && Date.parse(l.exp + 'T21:00:00Z') <= now)
    if (!exp.length) continue
    const S = ctx.spotOf(g.tk)
    let cash = 0
    let pnl = 0
    for (const l of exp) {
      const v = l.type === 'C' ? Math.max(S - l.K, 0) : Math.max(l.K - S, 0)
      cash += l.qty * v * legMult(l)
      pnl += l.qty * (v - l.avg) * legMult(l)
    }
    const tot = g.legs.reduce((s, l) => s + (l.type === 'S' ? 0 : Math.abs(l.qty)), 0) || 1
    const openComm = (g.comm * exp.reduce((s, l) => s + Math.abs(l.qty), 0)) / tot
    a.cash += cash
    g.legs = g.legs.filter((l) => !exp.includes(l))
    g.comm -= openComm
    if (!g.legs.length) a.groups = a.groups.filter((x) => x !== g)
    const h: Hist = { id: uid(), t: new Date(now).toISOString(), kind: 'expire', tk: g.tk, label: g.label, legs: exp, cash: +cash.toFixed(2), pnl: +(pnl - openComm).toFixed(2), opened: g.opened, note: g.note, gid: g.id }
    a.history.unshift(h)
  }
}
