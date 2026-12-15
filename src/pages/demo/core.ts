/**
 * Paper-trading core, ported from the client's demo-trading/dt-core.js.
 * Cash account: a long option costs its premium; a short option's worst-case expiry loss is held as collateral.
 * Unlimited-risk positions (naked calls, short stock) are refused. Fills: buy at ask, sell at bid.
 * Messages come back as codes + params so the UI can word them in each language.
 */
import { price, type OptType } from '../../lib/engine'
import { RATE } from '../../lib/market'

export const MULT = 100
export const START_OPTIONS = [2000, 5000, 10000, 25000, 100000]
const DAY = 864e5

export type LT = OptType
export type OLeg = { type: LT; K: number; exp: string; qty: number }
export type HLeg = OLeg & { avg: number }
export type Q = { bid: number; ask: number; mid: number; delta?: number; stock?: boolean }
export type Group = { id: string; tk: string; label: string; opened: string; note: string; comm: number; legs: HLeg[] }
export type OrderKind = 'market' | 'limit'
export type Order = {
  id: string
  tk: string
  legs: OLeg[]
  mult: number
  kind: OrderKind
  limit: number | null
  note: string
  label: string
  status: 'open' | 'filled' | 'cancelled'
  created: string
  filledAt?: string
  fillPx?: number
  comm?: number
  /** entered after the fact: the day it was opened and the per-leg price that day */
  past?: { day: string; px: number[] }
}
export type Hist = {
  id: string
  t: string
  kind: 'open' | 'close' | 'expire'
  tk: string
  label: string
  legs: HLeg[]
  mult?: number
  px?: number
  cash: number
  comm?: number
  pnl?: number
  basis?: number
  note?: string
  opened?: string
  gid: string
  partial?: boolean
}
export type Account = { v: 1; start: number; cash: number; commission: number; created: string; groups: Group[]; orders: Order[]; history: Hist[]; equity: { d: string; v: number }[]; resets: number }
export type Ctx = { quotes: (tk: string, l: OLeg) => Q | null; spotOf: (tk: string) => number; name: (l: OLeg) => string }
export type Msg = { k: string; p?: Record<string, string | number> }

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
export const legMult = (l: { type: LT }) => (l.type === 'S' ? 1 : MULT)
const ok = (x: unknown): x is number => typeof x === 'number' && isFinite(x)
const intrinsic = (l: OLeg, S: number) => (l.type === 'C' ? Math.max(S - l.K, 0) : l.type === 'P' ? Math.max(l.K - S, 0) : S)

/* ── New York clock ── */
export function nyParts(now = new Date()) {
  const f = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false, weekday: 'short' })
  const o: Record<string, string> = {}
  for (const p of f.formatToParts(now)) o[p.type] = p.value
  return { date: `${o.year}-${o.month}-${o.day}`, h: +o.hour % 24, m: +o.minute, wd: o.weekday }
}
export const nyDate = (now = new Date()) => nyParts(now).date
const isWd = (date: string) => {
  const w = new Date(date + 'T12:00:00Z').getUTCDay()
  return w >= 1 && w <= 5
}
const prevDate = (date: string) => new Date(Date.parse(date + 'T12:00:00Z') - DAY).toISOString().slice(0, 10)
export function inSession(t: number) {
  const p = nyParts(new Date(t))
  const x = p.h * 60 + p.m
  return isWd(p.date) && x >= 570 && x < 960
}
function nyEpoch(date: string, h: number, m = 0) {
  const [y, mo, d] = date.split('-').map(Number)
  let g = Date.UTC(y, mo - 1, d, h, m) + 5 * 3600e3
  for (let i = 0; i < 2; i++) {
    const p = nyParts(new Date(g))
    const diff = (Date.parse(p.date + 'T00:00:00Z') - Date.parse(date + 'T00:00:00Z')) / 6e4 + (p.h * 60 + p.m) - (h * 60 + m)
    if (!diff) break
    g -= diff * 6e4
  }
  return g
}
/** outside the session: the last 16:00 NY close before t; inside: null */
export function sessionEndBefore(t: number) {
  if (inSession(t)) return null
  const p = nyParts(new Date(t))
  let d = p.date
  if (!(isWd(d) && p.h * 60 + p.m >= 960)) {
    d = prevDate(d)
    while (!isWd(d)) d = prevDate(d)
  }
  return nyEpoch(d, 16, 0)
}

/* ── prices ── */
export const fillPx = (q: Q | null, side: number) => (!q ? null : q.stock ? q.mid : side > 0 ? (q.ask > 0 ? q.ask : null) : q.ask > 0 && q.bid >= 0 ? q.bid : null)
export const spreadPct = (q: Q | null) => (q && q.mid > 0 ? (q.ask - q.bid) / q.mid : null)
/** net price of one set, per share: + = debit, − = credit */
export function netPrice(tk: string, legs: OLeg[], ctx: Ctx, mode: 'natural' | 'mid' = 'natural') {
  let s = 0
  for (const l of legs) {
    const q = ctx.quotes(tk, l)
    if (!q) return null
    const px = mode === 'mid' ? q.mid : fillPx(q, Math.sign(l.qty))
    if (px == null) return null
    s += (l.qty * px * legMult(l)) / MULT
  }
  return s
}

/* ── payoff & risk ── */
/** liquidation value ($) at the nearest option expiry; later longs at intrinsic (conservative), later shorts with time value */
export function valueAt(legs: OLeg[], S: number) {
  const near = legs.filter((l) => l.type !== 'S').map((l) => l.exp).sort()[0]
  let v = 0
  for (const l of legs) {
    let px: number
    if (l.type === 'S' || !near || l.exp <= near || l.qty > 0) px = intrinsic(l, S)
    else px = price(l.type, S, l.K, Math.max(0, (Date.parse(l.exp) - Date.parse(near)) / DAY / 365), 0.35, RATE / 100, false)
    v += l.qty * px * legMult(l)
  }
  return v
}
function grid(legs: OLeg[], spot: number) {
  const ks = legs.filter((l) => l.type !== 'S').map((l) => l.K)
  const hi = Math.max(spot || 0, ...ks, 1) * 3
  const pts = new Set([0, hi, ...ks])
  for (let i = 1; i < 240; i++) pts.add((hi * i) / 240)
  if (spot > 0) pts.add(spot)
  return [...pts].sort((a, b) => a - b)
}
const far = (legs: OLeg[], spot: number) => Math.max(spot || 0, ...legs.filter((l) => l.type !== 'S').map((l) => l.K), 1) * 4
export const unboundedDown = (legs: OLeg[], spot: number) => valueAt(legs, far(legs, spot) * 2) < valueAt(legs, far(legs, spot)) - 1e-6
export const unboundedUp = (legs: OLeg[], spot: number) => valueAt(legs, far(legs, spot) * 2) > valueAt(legs, far(legs, spot)) + 1e-6
/** collateral: the worst-case obligation */
export function reserve(legs: OLeg[], spot: number) {
  if (!legs.length) return 0
  if (unboundedDown(legs, spot)) return Infinity
  let mn = Infinity
  for (const S of grid(legs, spot)) mn = Math.min(mn, valueAt(legs, S))
  return Math.max(0, -mn)
}
/** cost: premium paid ($, + = paid) */
export function riskProfile(legs: OLeg[], cost: number, spot: number) {
  if (!legs.length) return null
  const g = grid(legs, spot)
  const pl = g.map((S) => valueAt(legs, S) - cost)
  let mx = -Infinity
  let mn = Infinity
  for (const v of pl) {
    mx = Math.max(mx, v)
    mn = Math.min(mn, v)
  }
  const be: number[] = []
  for (let i = 1; i < g.length; i++) {
    const a = pl[i - 1]
    const b = pl[i]
    if ((a < 0 && b >= 0) || (a > 0 && b <= 0)) {
      const x = g[i - 1] + ((g[i] - g[i - 1]) * -a) / (b - a)
      if (!be.some((y) => Math.abs(y - x) < 0.01)) be.push(+x.toFixed(2))
    }
  }
  return { maxProfit: unboundedUp(legs, spot) ? Infinity : mx, maxLoss: unboundedDown(legs, spot) ? -Infinity : mn, breakevens: be.filter((x) => x > 0) }
}

/* ── strategy name (an i18n key under demo.names) ── */
export function labelFor(legs: OLeg[]): string {
  const o = legs.filter((l) => l.type !== 'S')
  const st = legs.filter((l) => l.type === 'S')
  const C = o.filter((l) => l.type === 'C')
  const P = o.filter((l) => l.type === 'P')
  const exps = new Set(o.map((l) => l.exp))
  if (!o.length && st.length) return st[0].qty > 0 ? 'stockLong' : 'stockShort'
  if (st.length === 1 && o.length === 1 && C.length === 1 && C[0].qty < 0 && st[0].qty > 0) return 'coveredCall'
  if (st.length === 1 && o.length === 1 && P.length === 1 && P[0].qty > 0 && st[0].qty > 0) return 'protectivePut'
  if (st.length) return 'stockOpts'
  if (o.length === 1) return (o[0].qty > 0 ? 'long' : 'short') + (o[0].type === 'C' ? 'Call' : 'Put')
  if (exps.size > 1 && o.length === 2 && o[0].type === o[1].type && o[0].qty === -o[1].qty) return o[0].K === o[1].K ? 'calendar' : 'diagonal'
  if (o.length === 2 && exps.size === 1) {
    if (C.length === 2 && C[0].qty === -C[1].qty) return (C[0].K < C[1].K ? C[0] : C[1]).qty > 0 ? 'bullCall' : 'bearCall'
    if (P.length === 2 && P[0].qty === -P[1].qty) return (P[0].K > P[1].K ? P[0] : P[1]).qty > 0 ? 'bearPut' : 'bullPut'
    if (C.length === 1 && P.length === 1 && Math.sign(C[0].qty) === Math.sign(P[0].qty)) return (C[0].qty > 0 ? 'long' : 'short') + (C[0].K === P[0].K ? 'Straddle' : 'Strangle')
  }
  const byK = (a: OLeg[]) => [...a].sort((x, y) => x.K - y.K)
  if (o.length === 3 && exps.size === 1 && (C.length === 3 || P.length === 3)) {
    const [a, m, b] = byK(o)
    if (a.K < m.K && m.K < b.K && Math.sign(a.qty) === Math.sign(b.qty) && m.qty === -(a.qty + b.qty)) return 'butterfly'
  }
  if (o.length === 4 && exps.size === 1 && C.length === 2 && P.length === 2 && C[0].qty === -C[1].qty && P[0].qty === -P[1].qty) {
    const sc = C.find((l) => l.qty < 0)!
    const sp = P.find((l) => l.qty < 0)!
    const cIn = sc.K === Math.min(C[0].K, C[1].K)
    const pIn = sp.K === Math.max(P[0].K, P[1].K)
    if (cIn && pIn) return sc.K === sp.K ? 'ironFly' : 'ironCondor'
    if (!cIn && !pIn) return 'revIronCondor'
  }
  if (o.length === 4 && exps.size === 1 && (C.length === 4 || P.length === 4)) {
    const [a, b, c, d] = byK(o)
    if (a.K < b.K && b.K < c.K && c.K < d.K && a.qty === d.qty && b.qty === c.qty && a.qty === -b.qty) return 'condor'
  }
  return 'custom'
}

/* ── account ── */
export function newAccount(start = 10000, prev?: Partial<Account>): Account {
  return { v: 1, start, cash: start, commission: prev?.commission ?? 0.65, created: new Date().toISOString(), groups: [], orders: [], history: [], equity: [], resets: (prev?.resets ?? 0) + (prev?.created ? 1 : 0) }
}
export const commissionFor = (legs: OLeg[], mult: number, rate: number) => legs.reduce((s, l) => s + (l.type === 'S' ? 0 : Math.abs(l.qty) * mult * rate), 0)
export const totalReserve = (a: Account, spotOf: (tk: string) => number) => a.groups.reduce((s, g) => s + reserve(g.legs, spotOf(g.tk)), 0)
export const buyingPower = (a: Account, spotOf: (tk: string) => number) => a.cash - totalReserve(a, spotOf)
export function groupValue(g: Group, ctx: Ctx) {
  let v = 0
  for (const l of g.legs) {
    const q = ctx.quotes(g.tk, l)
    if (!q) return null
    v += l.qty * q.mid * legMult(l)
  }
  return v
}
export const groupCost = (g: Group) => g.legs.reduce((s, l) => s + l.qty * l.avg * legMult(l), 0)
export function equity(a: Account, ctx: Ctx) {
  let v = a.cash
  for (const g of a.groups) v += groupValue(g, ctx) ?? groupCost(g)
  return v
}

/* ── how an order relates to what you already hold ── */
const ckey = (l: OLeg) => (l.type === 'S' ? 'S' : `${l.type}|${l.K}|${l.exp}`)
function mergeLegs(base: HLeg[], add: OLeg[]) {
  const out = base.map((l) => ({ ...l }))
  for (const n of add) {
    const x = out.find((l) => ckey(l) === ckey(n))
    if (!x) {
      out.push({ ...n, avg: 0 })
      continue
    }
    if (Math.sign(x.qty) !== Math.sign(n.qty)) return null
    x.qty += n.qty
  }
  return out
}
type Plan = { kind: 'new' } | { kind: 'error'; msg: Msg } | { kind: 'close'; gid: string; legIdx: number; units: number; label: string } | { kind: 'add'; gid: string; extra: number; label: string; newLabel: string }
export function planOpen(a: Account, o: Pick<Order, 'tk' | 'legs' | 'mult'>, ctx: Ctx): Plan {
  const legs = o.legs.map((l) => ({ ...l, qty: l.qty * o.mult }))
  const S = ctx.spotOf(o.tk)
  const same = a.groups.filter((g) => g.tk === o.tk)
  for (const g of same) {
    const ix = legs.map((n) => g.legs.findIndex((x) => ckey(x) === ckey(n) && Math.sign(x.qty) === -Math.sign(n.qty)))
    if (ix.every((i) => i < 0)) continue
    if (legs.length !== 1) return { kind: 'error', msg: { k: 'oppLegs', p: { tk: o.tk } } }
    const held = g.legs[ix[0]]
    const q = Math.abs(legs[0].qty)
    if (q > Math.abs(held.qty)) return { kind: 'error', msg: { k: 'closeTooMany', p: { have: Math.abs(held.qty), n: q, leg: ctx.name(held) } } }
    return { kind: 'close', gid: g.id, legIdx: ix[0], units: q, label: g.label }
  }
  if (reserve(legs, S) !== Infinity) return { kind: 'new' }
  let best: Plan | null = null
  for (const g of same) {
    const m = mergeLegs(g.legs, legs)
    if (!m) continue
    const r = reserve(m, S)
    if (r === Infinity) continue
    const extra = r - reserve(g.legs, S)
    if (!best || (best.kind === 'add' && extra < best.extra)) best = { kind: 'add', gid: g.id, extra: Math.max(0, extra), label: g.label, newLabel: labelFor(m) }
  }
  return best ?? { kind: 'new' }
}

export type Check = {
  ok: boolean
  errors: Msg[]
  warnings: Msg[]
  info: Msg[]
  net: number | null
  px: number | null
  cash: number
  comm: number
  reserve: number
  bpNow: number
  bpAfter: number
  rp: ReturnType<typeof riskProfile>
  plan: Plan
}
export function checkOpen(a: Account, o: Pick<Order, 'tk' | 'legs' | 'mult' | 'kind' | 'limit' | 'past'>, ctx: Ctx): Check {
  const errors: Msg[] = []
  const warnings: Msg[] = []
  const info: Msg[] = []
  const legs = o.legs.map((l) => ({ ...l, qty: l.qty * o.mult }))
  const plan0 = planOpen(a, o, ctx)
  const plan: Plan = o.past && plan0.kind !== 'error' ? { kind: 'new' } : plan0
  if (plan.kind === 'error') errors.push(plan.msg)
  if (!legs.length) errors.push({ k: 'noLegs' })
  const spot = ctx.spotOf(o.tk)
  const net = o.past ? o.legs.reduce((s, l, i) => s + (l.qty * o.past!.px[i] * legMult(l)) / MULT, 0) : netPrice(o.tk, o.legs, ctx)
  if (net == null) errors.push({ k: 'noQuote' })
  const px = !o.past && o.kind === 'limit' && ok(o.limit) ? o.limit : net
  const cash = -(px ?? 0) * MULT * o.mult
  const comm = commissionFor(o.legs, o.mult, a.commission)
  const res = plan.kind === 'close' ? 0 : plan.kind === 'add' ? plan.extra : reserve(legs, spot)
  if (plan.kind === 'close') {
    const g = a.groups.find((x) => x.id === plan.gid)!
    const rest = g.legs.map((l, i) => (i === plan.legIdx ? { ...l, qty: l.qty - Math.sign(l.qty) * plan.units } : l)).filter((l) => l.qty)
    if (rest.length && reserve(rest, spot) === Infinity) errors.push({ k: 'nakedRest' })
    else info.push({ k: rest.length ? 'closesPart' : 'closes', p: { label: g.label, n: plan.units } })
  }
  if (plan.kind === 'add') info.push({ k: 'adds', p: { tk: o.tk, label: plan.label, newLabel: plan.newLabel } })
  if (res === Infinity) errors.push({ k: legs.some((l) => l.type === 'S' && l.qty < 0) ? 'shortStock' : 'nakedCall' })
  const bpNow = buyingPower(a, ctx.spotOf)
  const bpAfter = bpNow + cash - comm - (res === Infinity ? 0 : res)
  if (res !== Infinity && px != null && bpAfter < -0.005) errors.push({ k: 'bp', p: { need: -(cash - comm - res), have: bpNow } })
  if (o.kind === 'limit' && !ok(o.limit)) errors.push({ k: 'limitMissing' })
  const eq = equity(a, ctx)
  const rp = px != null && res !== Infinity && plan.kind === 'new' ? riskProfile(legs, -cash, spot) : null
  if (rp && ok(rp.maxLoss) && eq > 0) {
    const r = -rp.maxLoss / eq
    if (r > 0.05) warnings.push({ k: 'riskPct', p: { p: Math.round(r * 100) } })
  }
  for (const l of o.legs) {
    if (l.type === 'S') continue
    const q = ctx.quotes(o.tk, l)
    const sp = spreadPct(q)
    const d = Math.max(0, Math.round((Date.parse(l.exp + 'T21:00:00Z') - Date.now()) / DAY))
    if (o.past) continue
    if (sp != null && sp > 0.15) warnings.push({ k: 'wideSpread', p: { leg: ctx.name(l), p: Math.round(sp * 100) } })
    if (l.qty < 0 && q && !(q.bid > 0) && plan.kind !== 'close') warnings.push({ k: 'bidZero', p: { leg: ctx.name(l) } })
    if (d <= 7) warnings.push({ k: 'shortDte', p: { leg: ctx.name(l), d } })
    if (l.qty > 0 && q && ok(q.delta) && Math.abs(q.delta) < 0.15) info.push({ k: 'lottery', p: { leg: ctx.name(l), p: Math.round(Math.abs(q.delta) * 100) } })
  }
  if (px != null && px < 0 && rp && ok(rp.maxLoss)) info.push({ k: 'credit', p: { get: -px * MULT * o.mult, hold: res, loss: -rp.maxLoss } })
  const uniq = (m: Msg[]) => m.filter((x, i) => m.findIndex((y) => JSON.stringify(y) === JSON.stringify(x)) === i)
  return { ok: !errors.length, errors: uniq(errors), warnings: uniq(warnings), info: uniq(info), net, px, cash, comm, reserve: res, bpNow, bpAfter, rp, plan }
}

/** fill an opening order (mutates the account) */
export function fillOpen(a: Account, o: Order, ctx: Ctx, now = new Date()): Group | null {
  const plan0 = planOpen(a, o, ctx)
  // a trade entered after the fact always becomes its own position, dated and priced on its day
  const plan: Plan = o.past && plan0.kind !== 'error' ? { kind: 'new' } : plan0
  if (o.past) now = new Date(o.past.day + 'T15:00:00Z')
  if (plan.kind === 'error') return null
  if (plan.kind === 'close') {
    const per = Math.abs(o.legs[0].qty) || 1
    const h = closeGroup(a, plan.gid, ctx, now, plan.legIdx, { units: plan.units, ...(o.kind === 'limit' && ok(o.limit) ? { limitNet: o.limit / per } : {}) })
    if (!h || 'error' in h) return null
    Object.assign(o, { status: 'filled', filledAt: now.toISOString(), comm: h.comm })
    return a.groups.find((x) => x.id === plan.gid) ?? null
  }
  const legPx = o.past ? [...o.past.px] : o.legs.map((l) => fillPx(ctx.quotes(o.tk, l), Math.sign(l.qty)) ?? 0)
  let net = o.legs.reduce((s, l, i) => s + (l.qty * legPx[i] * legMult(l)) / MULT, 0)
  if (!o.past && o.kind === 'limit' && ok(o.limit) && Math.abs(net - o.limit) > 1e-9) {
    const diff = o.limit - net
    let bi = 0
    o.legs.forEach((l, i) => {
      if (Math.abs(l.qty * legMult(l)) >= Math.abs(o.legs[bi].qty * legMult(o.legs[bi]))) bi = i
    })
    const L = o.legs[bi]
    legPx[bi] = Math.max(0, legPx[bi] + (diff * MULT) / (L.qty * legMult(L)))
    net = o.limit
  }
  const comm = commissionFor(o.legs, o.mult, a.commission)
  const cash = -net * MULT * o.mult
  a.cash += cash - comm
  const newLegs: HLeg[] = o.legs.map((l, i) => ({ type: l.type, K: l.K, exp: l.exp, qty: l.qty * o.mult, avg: +legPx[i].toFixed(4) }))
  let g: Group
  if (plan.kind === 'add') {
    g = a.groups.find((x) => x.id === plan.gid)!
    for (const n of newLegs) {
      const x = g.legs.find((l) => ckey(l) === ckey(n))
      if (x) {
        const q = x.qty + n.qty
        x.avg = +((x.avg * x.qty + n.avg * n.qty) / q).toFixed(4)
        x.qty = q
      } else g.legs.push(n)
    }
    g.comm += comm
    g.label = labelFor(g.legs)
  } else {
    g = { id: uid(), tk: o.tk, label: labelFor(o.legs), opened: now.toISOString(), note: o.note, comm, legs: newLegs }
    a.groups.push(g)
  }
  Object.assign(o, { status: 'filled', filledAt: now.toISOString(), fillPx: +net.toFixed(4), comm })
  a.history.unshift({ id: uid(), t: now.toISOString(), kind: 'open', tk: o.tk, label: g.label, legs: newLegs, mult: o.mult, px: +net.toFixed(4), cash: +(cash - comm).toFixed(2), comm, note: o.note, gid: g.id })
  return g
}

const gcd = (x: number, y: number): number => (y ? gcd(y, x % y) : x)
/** how many identical "sets" a group consists of */
export const unitsOf = (g: Group, legIdx: number | null = null) => (legIdx == null ? g.legs : [g.legs[legIdx]]).reduce((u, l) => gcd(u, Math.abs(l.qty)), 0) || 1

/** what closing would bring back right now (market) */
export function closePreview(g: Group, ctx: Ctx, units: number, rate: number) {
  const tot = unitsOf(g)
  const frac = Math.min(units, tot) / tot
  const legs = g.legs.map((l) => ({ ...l, qty: l.qty * frac }))
  const pxs = legs.map((l) => fillPx(ctx.quotes(g.tk, l), -Math.sign(l.qty)))
  if (pxs.some((p) => p == null)) return null
  const comm = commissionFor(legs, 1, rate)
  let cash = 0
  let pnl = 0
  legs.forEach((l, i) => {
    cash += l.qty * pxs[i]! * legMult(l)
    pnl += l.qty * (pxs[i]! - l.avg) * legMult(l)
  })
  return { cash: cash - comm, pnl: pnl - comm - g.comm * frac, comm }
}

export function closeGroup(a: Account, gid: string, ctx: Ctx, now = new Date(), legIdx: number | null = null, opts: { units?: number; limitNet?: number } = {}): Hist | { error: string } | null {
  const g = a.groups.find((x) => x.id === gid)
  if (!g) return null
  const unitTot = unitsOf(g, legIdx)
  const units = ok(opts.units) && opts.units >= 1 && Math.floor(opts.units) < unitTot ? Math.floor(opts.units) : null
  const frac = units ? units / unitTot : 1
  const src = legIdx == null ? g.legs : [g.legs[legIdx]]
  const legs = src.map((l) => ({ ...l, qty: l.qty * frac }))
  if (legIdx != null) {
    const rest = g.legs.map((l, i) => (i === legIdx ? { ...l, qty: l.qty - legs[0].qty } : l)).filter((l) => l.qty)
    if (rest.length && reserve(rest, ctx.spotOf(g.tk)) === Infinity) return { error: 'nakedRest' }
  }
  const pxs = legs.map((l) => fillPx(ctx.quotes(g.tk, l), -Math.sign(l.qty)))
  if (pxs.some((p) => p == null)) return { error: 'noQuote' }
  if (ok(opts.limitNet)) {
    const want = opts.limitNet * MULT * (units || unitTot)
    const nat = legs.reduce((s, l, i) => s + -l.qty * pxs[i]! * legMult(l), 0)
    let bi = 0
    legs.forEach((l, i) => {
      if (Math.abs(l.qty * legMult(l)) >= Math.abs(legs[bi].qty * legMult(legs[bi]))) bi = i
    })
    pxs[bi] = Math.max(0, pxs[bi]! + (want - nat) / (-legs[bi].qty * legMult(legs[bi])))
  }
  const comm = commissionFor(legs, 1, a.commission)
  let cash = 0
  let pnl = 0
  legs.forEach((l, i) => {
    cash += l.qty * pxs[i]! * legMult(l)
    pnl += l.qty * (pxs[i]! - l.avg) * legMult(l)
  })
  const contracts = (x: OLeg[]) => x.reduce((s, l) => s + (l.type === 'S' ? 0 : Math.abs(l.qty)), 0)
  const openComm = legIdx == null && !units ? g.comm : (g.comm || 0) * (contracts(legs) / (contracts(g.legs) || 1) || 0)
  a.cash += cash - comm
  const label = g.label
  if (units) {
    src.forEach((l, i) => (l.qty -= legs[i].qty))
    g.comm -= openComm
    g.label = labelFor(g.legs)
  } else if (legIdx == null) a.groups = a.groups.filter((x) => x !== g)
  else {
    g.legs.splice(legIdx, 1)
    g.comm -= openComm
    if (!g.legs.length) a.groups = a.groups.filter((x) => x !== g)
    else g.label = labelFor(g.legs)
  }
  const cost = legs.reduce((s, l) => s + l.qty * l.avg * legMult(l), 0)
  const h: Hist = {
    id: uid(),
    t: now.toISOString(),
    kind: 'close',
    tk: g.tk,
    label,
    legs: legs.map((l, i) => ({ ...l, avg: +pxs[i]!.toFixed(4) })),
    cash: +(cash - comm).toFixed(2),
    comm,
    pnl: +(pnl - comm - openComm).toFixed(2),
    basis: Math.abs(cost) + (reserve(legs, ctx.spotOf(g.tk)) || 0),
    opened: g.opened,
    note: g.note,
    gid: g.id,
    ...(a.groups.includes(g) ? { partial: true } : {}),
  }
  a.history.unshift(h)
  return h
}

/** limit order reached? debit: natural ≤ limit; credit (negative): natural credit ≥ limit credit */
export function limitHit(o: Order, ctx: Ctx) {
  const net = netPrice(o.tk, o.legs, ctx)
  return net != null && ok(o.limit) && net <= o.limit + 1e-9
}

export function snapEquity(a: Account, eq: number, now = new Date()) {
  const d = nyDate(now)
  const last = a.equity[a.equity.length - 1]
  if (last && last.d === d) last.v = +eq.toFixed(2)
  else a.equity.push({ d, v: +eq.toFixed(2) })
  if (a.equity.length > 750) a.equity.splice(0, a.equity.length - 750)
}

export function stats(a: Account) {
  const by = new Map<string, { pnl: number; basis: number; label: string; tk: string; t: string; note?: string }>()
  for (const h of a.history) {
    if (h.kind !== 'close' && h.kind !== 'expire') continue
    const e = by.get(h.gid) ?? { pnl: 0, basis: 0, label: h.label, tk: h.tk, t: h.t, note: h.note }
    e.pnl += h.pnl ?? 0
    e.basis = Math.max(e.basis, h.basis ?? 0)
    by.set(h.gid, e)
  }
  const tr = [...by.values()]
  const wins = tr.filter((x) => x.pnl > 0)
  const loss = tr.filter((x) => x.pnl <= 0)
  const sum = (x: typeof tr) => x.reduce((s, y) => s + y.pnl, 0)
  const gw = sum(wins)
  const gl = -sum(loss)
  return {
    trades: tr,
    n: tr.length,
    wins: wins.length,
    winRate: tr.length ? wins.length / tr.length : null,
    realized: sum(tr),
    avgWin: wins.length ? gw / wins.length : null,
    avgLoss: loss.length ? -gl / loss.length : null,
    pf: gl > 0 ? gw / gl : gw > 0 ? Infinity : null,
    comm: a.history.reduce((s, h) => s + (h.comm ?? 0), 0),
  }
}
