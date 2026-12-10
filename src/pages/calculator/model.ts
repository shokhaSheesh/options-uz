import { bs, expiryProfile, isAmerican, price, type OptType } from '../../lib/engine'
import { RATE, dteOf, getTicker, nearExp, quote, roundK, strikeStep, type Ticker } from '../../lib/market'

/* ── types ── */
export type Side = 1 | -1
export type Leg = { id: string; side: Side; type: OptType; K: number; qty: number; exp: string; manual?: boolean; prem?: number; off?: boolean }
export type PriceBasis = 'mid' | 'fill'
export type State = {
  tk: string
  legs: Leg[]
  active: string // preset id or ''
  el: number // days elapsed (slider)
  ivs: number // IV shift, pts
  range: number | null // chart half-range %, null = auto
  px: PriceBasis
  mult: number
}
export const blank = (): State => ({ tk: '', legs: [], active: '', el: 0, ivs: 0, range: null, px: 'mid', mult: 100 })

let uid = 0
export const newId = () => `l${Date.now().toString(36)}${(uid++).toString(36)}`

/* ── presets: same 17 templates and geometry as the original calculator ── */
export type Dir = 'bull' | 'bear' | 'neut' | 'vol'
export const DIRS: Dir[] = ['bull', 'bear', 'neut', 'vol']
export type Pay = 'debit' | 'credit'
export type Risk = 'def' | 'large' | 'unl'
export const PRESETS: { id: string; name: string; dir: Dir; pay: Pay; risk: Risk }[] = [
  { id: 'lc', name: 'Long Call', dir: 'bull', pay: 'debit', risk: 'def' },
  { id: 'csp', name: 'Cash-Secured Put', dir: 'bull', pay: 'credit', risk: 'large' },
  { id: 'cc', name: 'Covered Call', dir: 'bull', pay: 'debit', risk: 'large' },
  { id: 'bcs', name: 'Bull Call Spread', dir: 'bull', pay: 'debit', risk: 'def' },
  { id: 'bup', name: 'Bull Put Spread', dir: 'bull', pay: 'credit', risk: 'def' },
  { id: 'diag', name: 'Diagonal', dir: 'bull', pay: 'debit', risk: 'def' },
  { id: 'lp', name: 'Long Put', dir: 'bear', pay: 'debit', risk: 'def' },
  { id: 'bps', name: 'Bear Put Spread', dir: 'bear', pay: 'debit', risk: 'def' },
  { id: 'bec', name: 'Bear Call Spread', dir: 'bear', pay: 'credit', risk: 'def' },
  { id: 'ic', name: 'Iron Condor', dir: 'neut', pay: 'credit', risk: 'def' },
  { id: 'fly', name: 'Butterfly', dir: 'neut', pay: 'debit', risk: 'def' },
  { id: 'ifly', name: 'Iron Butterfly', dir: 'neut', pay: 'credit', risk: 'def' },
  { id: 'cal', name: 'Calendar', dir: 'neut', pay: 'debit', risk: 'def' },
  { id: 'dcal', name: 'Double Calendar', dir: 'neut', pay: 'debit', risk: 'def' },
  { id: 'ratio', name: 'Ratio Spread', dir: 'neut', pay: 'credit', risk: 'unl' },
  { id: 'strd', name: 'Straddle', dir: 'vol', pay: 'debit', risk: 'def' },
  { id: 'strg', name: 'Strangle', dir: 'vol', pay: 'debit', risk: 'def' },
]

const DEF_DTE = 35
export function legsFor(id: string, t: Ticker): Leg[] {
  const S = t.S
  const s = strikeStep(S)
  const e0 = nearExp(DEF_DTE)
  const e1 = nearExp(dteOf(e0) + 28)
  const m = ((S * t.iv) / 100) * Math.sqrt(dteOf(e0) / 365)
  const a = roundK(S, s)
  const w = Math.max(roundK(m, s), s)
  const k = (x: number) => roundK(x, s)
  const L = (side: Side, type: OptType, K: number, qty = 1, exp = e0): Leg => ({ id: newId(), side, type, K, qty, exp })
  const map: Record<string, Leg[]> = {
    lc: [L(1, 'C', a)],
    lp: [L(1, 'P', a)],
    cc: [L(1, 'S', 0, 100), L(-1, 'C', k(S + w))],
    csp: [L(-1, 'P', k(S - w))],
    bcs: [L(1, 'C', a), L(-1, 'C', k(S + w))],
    bps: [L(1, 'P', a), L(-1, 'P', k(S - w))],
    bup: [L(-1, 'P', k(S - w * 0.6)), L(1, 'P', k(S - w * 1.4))],
    bec: [L(-1, 'C', k(S + w * 0.6)), L(1, 'C', k(S + w * 1.4))],
    ic: [L(1, 'P', k(S - w * 1.6)), L(-1, 'P', k(S - w)), L(-1, 'C', k(S + w)), L(1, 'C', k(S + w * 1.6))],
    fly: [L(1, 'C', k(S - w)), L(-1, 'C', a, 2), L(1, 'C', k(S + w))],
    strd: [L(1, 'C', a), L(1, 'P', a)],
    strg: [L(1, 'C', k(S + w)), L(1, 'P', k(S - w))],
    cal: [L(-1, 'C', a, 1, e0), L(1, 'C', a, 1, e1)],
    ifly: [L(1, 'P', k(S - w)), L(-1, 'P', a), L(-1, 'C', a), L(1, 'C', k(S + w))],
    dcal: [L(-1, 'P', k(S - w * 0.6), 1, e0), L(1, 'P', k(S - w * 0.6), 1, e1), L(-1, 'C', k(S + w * 0.6), 1, e0), L(1, 'C', k(S + w * 0.6), 1, e1)],
    diag: [L(1, 'C', k(S - w * 0.5), 1, e1), L(-1, 'C', k(S + w * 0.5), 1, e0)],
    ratio: [L(1, 'C', a), L(-1, 'C', k(S + w), 2)],
  }
  return map[id] ?? []
}

/* ── pricing helpers ── */
export type Ctx = { t: Ticker; st: State }
export const units = (l: Leg, mult: number) => (l.type === 'S' ? l.qty : l.qty * mult)
export const legQuote = (c: Ctx, l: Leg) => quote(c.t, l.type, l.K, dteOf(l.exp))
export const fillPx = (l: Leg, c: Ctx) => {
  const q = legQuote(c, l)
  return q ? (l.side > 0 ? q.ask : q.bid) : null
}
export function autoPrem(c: Ctx, l: Leg) {
  if (l.type === 'S') return c.t.S
  const q = legQuote(c, l)
  if (!q) return 0
  return c.st.px === 'fill' ? (l.side > 0 ? q.ask : q.bid) : q.mid
}
export const prem = (c: Ctx, l: Leg) => (l.manual && l.prem != null ? l.prem : autoPrem(c, l))
const legIv = (c: Ctx, l: Leg, ivs: number) => Math.max(0.01, ((legQuote(c, l)?.iv ?? c.t.iv) + ivs) / 100)

export const optLegs = (legs: Leg[]) => legs.filter((l) => !l.off && l.type !== 'S')
export const eMin = (legs: Leg[]) => {
  const o = optLegs(legs).map((l) => dteOf(l.exp))
  return o.length ? Math.min(...o) : DEF_DTE
}

/** P/L of the whole position at underlying S after e days, with IV shift */
export function pl(c: Ctx, S: number, e: number, ivs = c.st.ivs) {
  const am = isAmerican(c.t.tk)
  let s = 0
  for (const l of c.st.legs) {
    if (l.off) continue
    const T = Math.max(0, (dteOf(l.exp) - e) / 365)
    const v = l.type === 'S' ? S : price(l.type, S, l.K, T, legIv(c, l, ivs), RATE / 100, am)
    s += l.side * units(l, c.st.mult) * (v - prem(c, l))
  }
  return s
}

export function greeks(c: Ctx) {
  const o = { d: 0, g: 0, t: 0, v: 0 }
  for (const l of c.st.legs) {
    if (l.off) continue
    const u = l.side * units(l, c.st.mult)
    if (l.type === 'S') {
      o.d += u
      continue
    }
    const T = Math.max(0.25 / 365, (dteOf(l.exp) - c.st.el) / 365)
    const b = bs(l.type, c.t.S, l.K, T, legIv(c, l, c.st.ivs), RATE / 100)
    o.d += u * b.d
    o.g += u * b.g
    o.t += u * b.t
    o.v += u * b.v
  }
  return o
}

export type Analysis = { E: number; mx: number; mn: number; be: number[]; pop: number; net: number; em: number }

export function analyze(c: Ctx): Analysis {
  const legs = c.st.legs.filter((l) => !l.off && l.qty > 0)
  const E = eMin(legs)
  const S = c.t.S
  const K = 1200
  const lo = S * 0.01
  const hi = S * 4
  const xs: number[] = []
  const ys: number[] = []
  for (let i = 0; i <= K; i++) {
    const x = lo + ((hi - lo) * i) / K
    xs.push(x)
    ys.push(pl(c, x, E, 0))
  }
  const v = c.t.iv / 100
  const T = Math.max(E, 0.5) / 365
  const mu = Math.log(S) + (RATE / 100 - (v * v) / 2) * T
  const sd = v * Math.sqrt(T)
  let pop = 0
  let tot = 0
  for (let i = 1; i <= K; i++) {
    const x = xs[i]
    const f = (Math.exp(-((Math.log(x) - mu) ** 2) / (2 * sd * sd)) / (x * sd * Math.sqrt(2 * Math.PI))) * (xs[i] - xs[i - 1])
    tot += f
    if (ys[i] > 0) pop += f
  }
  const net = legs.reduce((a, l) => a - l.side * units(l, c.st.mult) * prem(c, l), 0)
  const ds = new Set(optLegs(legs).map((l) => dteOf(l.exp)))
  if (legs.length && ds.size <= 1) {
    const pr = expiryProfile(legs.map((l) => ({ type: l.type, side: l.side, qty: l.qty, K: +l.K || 0, price: prem(c, l), mult: c.st.mult })))
    return { E, mx: pr.maxProfit, mn: pr.maxLoss, be: pr.breakevens.filter((b) => b > 0), pop: tot ? pop / tot : 0, net: -pr.cost, em: S * sd }
  }
  // multi-expiry (calendar/diagonal): numeric grid
  const near = ys[K]
  const far = pl(c, S * 8, E, 0)
  const upUnl = far - near > Math.abs(near) * 0.05 + 1
  const dnUnl = near - far > Math.abs(near) * 0.05 + 1
  const be: number[] = []
  for (let i = 1; i <= K; i++) if (ys[i - 1] < 0 !== ys[i] < 0) be.push(xs[i - 1] + ((xs[i] - xs[i - 1]) * -ys[i - 1]) / (ys[i] - ys[i - 1]))
  return { E, mx: upUnl ? Infinity : Math.max(...ys), mn: dnUnl ? -Infinity : Math.min(...ys), be, pop: tot ? pop / tot : 0, net, em: S * sd }
}

/** where the position makes money at the first expiration, in words */
export type Zone = { k: 'above' | 'below' | 'in' | 'out' | 'all' | 'none' | 'multi'; a?: number; b?: number }
export function profitZone(c: Ctx, A: Analysis): Zone {
  const be = A.be
  const at = (x: number) => pl(c, x, A.E, 0)
  if (be.length === 0) return { k: at(c.t.S) > 0 ? 'all' : 'none' }
  if (be.length === 1) return { k: at(be[0] * 1.01 + 0.01) > 0 ? 'above' : 'below', a: be[0] }
  if (be.length === 2) return { k: at((be[0] + be[1]) / 2) > 0 ? 'in' : 'out', a: be[0], b: be[1] }
  return { k: 'multi' }
}

export const dirOf = (id: string): Dir | null => PRESETS.find((p) => p.id === id)?.dir ?? null

/* ── strategy name detection (port of the original detect()) ── */
export type Detected = { name: string } | { key: string; n?: number; t?: string }
export function detect(legs: Leg[]): Detected {
  const on = legs.filter((l) => !l.off && l.qty > 0)
  const stk = on.filter((l) => l.type === 'S').reduce((a, l) => a + l.side * l.qty, 0)
  const m = new Map<string, number>()
  for (const l of on) {
    if (l.type === 'S') continue
    const k = l.type + '|' + l.K + '|' + l.exp
    m.set(k, (m.get(k) || 0) + l.side * l.qty)
  }
  const o = [...m]
    .map(([k, n]) => {
      const [t, K, d] = k.split('|')
      return { t, K: +K, d, n }
    })
    .filter((x) => x.n)
    .sort((a, b) => a.K - b.K || a.t.localeCompare(b.t))
  const C = o.filter((x) => x.t === 'C')
  const P = o.filter((x) => x.t === 'P')
  const one = new Set(o.map((x) => x.d)).size <= 1
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a)
  const norm = (a: number[]) => {
    const x = Math.abs(a.reduce((p, c) => gcd(p, Math.abs(c)), 0)) || 1
    return a.map((v) => v / x)
  }
  const eq = (a: number[], b: number[]) => a.length === b.length && a.every((v, i) => v === b[i])
  const T = (x: { t: string }) => (x.t === 'C' ? 'Call' : 'Put')

  if (stk) {
    if (!o.length) return { key: stk > 0 ? 'stockLong' : 'stockShort' }
    if (stk > 0 && one) {
      if (o.length === 1 && C.length === 1 && C[0].n < 0) return { name: 'Covered Call' }
      if (o.length === 1 && P.length === 1 && P[0].n > 0) return { name: 'Protective Put' }
      if (o.length === 2 && C.length === 1 && P.length === 1 && C[0].n < 0 && P[0].n > 0) return { name: 'Collar' }
    }
    return { key: 'stockOpts' }
  }
  if (!o.length) return { key: 'none' }
  if (!one) {
    if (o.length === 2 && o[0].t === o[1].t && o[0].n === -o[1].n) {
      const far = o[0].d > o[1].d ? o[0] : o[1]
      return { name: `${far.n > 0 ? 'Long' : 'Short'} ${T(o[0])} ${o[0].K === o[1].K ? 'Calendar' : 'Diagonal'}` }
    }
    if (o.length === 4 && C.length === 2 && P.length === 2) return { name: 'Double Calendar' }
    return { key: 'multiExp' }
  }
  if (o.length === 1) {
    const x = o[0]
    return { name: `${x.n > 0 ? 'Long' : 'Short'} ${T(x)}${Math.abs(x.n) > 1 ? ' ×' + Math.abs(x.n) : ''}` }
  }
  if (o.length === 2 && o[0].t === o[1].t) {
    const [a, b] = o
    if (a.n === -b.n) return { name: a.t === 'C' ? (a.n > 0 ? 'Bull Call Spread' : 'Bear Call Spread') : a.n > 0 ? 'Bear Put Spread' : 'Bull Put Spread' }
    if (a.n * b.n < 0) {
      const lng = o.filter((x) => x.n > 0).reduce((p, c) => p + c.n, 0)
      const sh = -o.filter((x) => x.n < 0).reduce((p, c) => p + c.n, 0)
      const g = gcd(lng, sh)
      const r = `${Math.min(lng, sh) / g}×${Math.max(lng, sh) / g}`
      return { name: lng > sh ? `${T(a)} Backspread (${r})` : `${T(a)} Ratio Spread (${r})` }
    }
  }
  if (o.length === 2 && C.length === 1 && P.length === 1) {
    const c = C[0]
    const p = P[0]
    if (c.n > 0 && p.n > 0 && c.n === p.n) return { name: c.K === p.K ? 'Long Straddle' : p.K < c.K ? 'Long Strangle' : 'Long Guts' }
    if (c.n < 0 && p.n < 0 && c.n === p.n) return { name: c.K === p.K ? 'Short Straddle' : p.K < c.K ? 'Short Strangle' : 'Short Guts' }
    if (c.K === p.K && c.n === -p.n) return { name: c.n > 0 ? 'Synthetic Long' : 'Synthetic Short' }
    if (c.n === -p.n) return { name: c.n > 0 ? 'Risk Reversal' : 'Reverse Risk Reversal' }
  }
  if (o.length === 3 && (C.length === 3 || P.length === 3)) {
    const s = norm(o.map((x) => x.n))
    const w1 = o[1].K - o[0].K
    const w2 = o[2].K - o[1].K
    if (eq(s, [1, -2, 1])) return { name: w1 === w2 ? `Long ${T(o[0])} Butterfly` : `Broken Wing ${T(o[0])} Butterfly` }
    if (eq(s, [-1, 2, -1])) return { name: `Short ${T(o[0])} Butterfly` }
  }
  if (o.length === 3 && P.length === 1 && C.length === 2 && P[0].n < 0 && C[0].n < 0 && C[1].n > 0) return { name: 'Jade Lizard' }
  if (o.length === 4 && P.length === 2 && C.length === 2) {
    const [p1, p2] = P
    const [c1, c2] = C
    if (p1.n > 0 && p2.n < 0 && c1.n < 0 && c2.n > 0 && p1.n === -p2.n && c1.n === -c2.n) return { name: p2.K === c1.K ? 'Iron Butterfly' : 'Iron Condor' }
    if (p1.n < 0 && p2.n > 0 && c1.n > 0 && c2.n < 0 && p1.n === -p2.n && c1.n === -c2.n) return { name: p2.K === c1.K ? 'Reverse Iron Butterfly' : 'Reverse Iron Condor' }
  }
  if (o.length === 4 && (C.length === 4 || P.length === 4)) {
    const s = norm(o.map((x) => x.n))
    if (eq(s, [1, -1, -1, 1])) return { name: `Long ${T(o[0])} Condor` }
    if (eq(s, [-1, 1, 1, -1])) return { name: `Short ${T(o[0])} Condor` }
  }
  return { key: 'custom', n: o.length }
}

/* ── share link: compact state in the URL hash ── */
export function encodeState(st: State) {
  const s = { t: st.tk, l: st.legs.map((l) => [l.side, l.type, l.K, l.qty, l.exp, l.manual ? l.prem : null, l.off ? 1 : 0]), p: st.px }
  return btoa(unescape(encodeURIComponent(JSON.stringify(s))))
}
export function decodeState(h: string): State | null {
  try {
    const s = JSON.parse(decodeURIComponent(escape(atob(h))))
    if (!getTicker(s.t)) return null
    const legs: Leg[] = s.l.map((a: [Side, OptType, number, number, string, number | null, number]) => ({
      id: newId(), side: a[0], type: a[1], K: a[2], qty: a[3], exp: a[4], manual: a[5] != null, prem: a[5] ?? undefined, off: !!a[6],
    }))
    return { ...blank(), tk: s.t, legs, px: s.p === 'fill' ? 'fill' : 'mid' }
  } catch {
    return null
  }
}

/* ── formatting ── */
export const money = (x: number, sign = false) => {
  if (!isFinite(x)) return '∞'
  const a = Math.round(Math.abs(x) * 100) / 100
  const c = a < 100 || (a < 10000 && Math.abs(a - Math.round(a)) >= 0.005)
  const t = '$' + a.toLocaleString('en-US', { maximumFractionDigits: c ? 2 : 0, minimumFractionDigits: c ? 2 : 0 })
  return (x < 0 && a > 0 ? '−' : sign && x > 0 ? '+' : '') + t
}
export const px = (x: number) => '$' + x.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const sgn = (x: number) => (x > 0.005 ? 'text-pos' : x < -0.005 ? 'text-neg' : '')
