/* Historical calculator, mock: a seeded two-year daily price history per stock that ends at today's
   sample price, and option prices from the same pricing engine as the calculator. Replace with real
   end-of-day option prices when the backend is wired. */
import { isAmerican, intrinsic, price } from '../../lib/engine'
import { RATE, TODAY, getTicker, strikeStep, roundK } from '../../lib/market'

export type HType = 'C' | 'P' | 'S'
/** dte: calendar days from the opening date to expiration */
export type HLeg = { id: string; side: 1 | -1; type: HType; K: number; dte: number; qty: number }
export type Fills = 'mid' | 'fill'

const DAY = 86400000
const iso = (t: number) => new Date(t).toISOString().slice(0, 10)
export const addDays = (d: string, n: number) => iso(Date.parse(d + 'T00:00:00Z') + n * DAY)
export const diffDays = (a: string, b: string) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / DAY)

function rng(seed: number) {
  let a = seed || 1
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const hash = (s: string) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0

export const TODAY_STR = iso(TODAY.getTime())
export const FIRST = addDays(TODAY_STR, -730)

type Hist = { dates: string[]; idx: Map<string, number>; S: number[]; iv: number[] }
const CACHE = new Map<string, Hist>()

/** trading-day history for the last two years, ending at today's sample price */
export function history(tk: string): Hist {
  const hit = CACHE.get(tk)
  if (hit) return hit
  const t = getTicker(tk)!
  const r = rng(hash(tk))
  const dates: string[] = []
  for (let d = FIRST; d <= TODAY_STR; d = addDays(d, 1)) {
    const w = new Date(d + 'T00:00:00Z').getUTCDay()
    if (w > 0 && w < 6) dates.push(d)
  }
  const n = dates.length
  const base = t.iv / 100
  const g = () => Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r())
  const lnS = [0]
  const iv = [base]
  for (let i = 1; i < n; i++) {
    const v = Math.min(base * 2.2, Math.max(base * 0.6, iv[i - 1] + (base - iv[i - 1]) * 0.05 + base * 0.04 * g()))
    const jump = r() < 0.006 ? (r() < 0.5 ? -1 : 1) * (0.03 + r() * 0.05) : 0
    iv.push(jump < 0 ? Math.min(base * 2.2, v * 1.3) : v)
    lnS.push(lnS[i - 1] + 0.0004 + (v / Math.sqrt(252)) * g() * 0.9 + jump)
  }
  const shift = Math.log(t.S) - lnS[n - 1]
  const S = lnS.map((x) => +Math.exp(x + shift).toFixed(2))
  const h = { dates, idx: new Map(dates.map((d, i) => [d, i])), S, iv }
  CACHE.set(tk, h)
  return h
}

/** nearest trading day on or after d (or the last one) */
export function tradingDay(tk: string, d: string) {
  const h = history(tk)
  for (let x = d, k = 0; k < 7; k++, x = addDays(x, 1)) if (h.idx.has(x)) return x
  return h.dates[h.dates.length - 1]
}
export const spotOn = (tk: string, d: string) => history(tk).S[history(tk).idx.get(tradingDay(tk, d))!]
/** model mid of a contract with a fixed expiry date, as of a past day (used by Demo for trades entered after the fact) */
export function midOn(tk: string, l: { type: HType; K: number; exp: string }, day: string) {
  const h = history(tk)
  const d = tradingDay(tk, day)
  const i = h.idx.get(d)!
  const S = h.S[i]
  if (l.type === 'S') return S
  const T = diffDays(d, l.exp) / 365
  if (T <= 0) return intrinsic(l.type, S, l.K)
  const m = Math.log(l.K / S)
  const skew = l.type === 'P' ? Math.max(0, -m) * 0.6 : Math.max(0, m) * 0.15
  return Math.max(0.01, price(l.type, S, l.K, T, h.iv[i] + skew, RATE / 100, isAmerican(tk)))
}
/** the Friday on or after opening + dte */
export function expiryOf(open: string, dte: number) {
  let d = addDays(open, dte)
  while (new Date(d + 'T00:00:00Z').getUTCDay() !== 5) d = addDays(d, 1)
  return d
}

/** option mid on a given day; after expiration it is worth its intrinsic value */
function mark(tk: string, l: HLeg, open: string, day: string, S: number, iv: number) {
  if (l.type === 'S') return S
  const T = diffDays(day, expiryOf(open, l.dte)) / 365
  if (T <= 0) return intrinsic(l.type, S, l.K)
  const m = Math.log(l.K / S)
  const skew = l.type === 'P' ? Math.max(0, -m) * 0.6 : Math.max(0, m) * 0.15
  return Math.max(0.01, price(l.type, S, l.K, T, iv + skew, RATE / 100, isAmerican(tk)))
}
const half = (px: number) => Math.max(0.025, px * 0.025)

/* ── ready-made trades, strikes set from the opening price ── */
export const PRESETS = ['lc', 'lp', 'bcs', 'bps', 'ic', 'strad', 'csp', 'cc'] as const
export type Preset = (typeof PRESETS)[number]
let uid = 0
const L = (side: 1 | -1, type: HType, K: number, dte: number, qty = 1): HLeg => ({ id: 'h' + ++uid, side, type, K, dte, qty })
export function presetLegs(p: Preset, tk: string, open: string, dte = 30): HLeg[] {
  const S = spotOn(tk, open)
  const s = strikeStep(S)
  const k = (f: number) => roundK(S * f, s)
  const w = Math.max(s, roundK(S * 0.04, s))
  switch (p) {
    case 'lc': return [L(1, 'C', k(1), dte)]
    case 'lp': return [L(1, 'P', k(1), dte)]
    case 'bcs': return [L(1, 'C', k(1), dte), L(-1, 'C', k(1) + w, dte)]
    case 'bps': return [L(1, 'P', k(1), dte), L(-1, 'P', k(1) - w, dte)]
    case 'ic': return [L(1, 'P', k(0.93) - w / 2, dte), L(-1, 'P', k(0.95), dte), L(-1, 'C', k(1.05), dte), L(1, 'C', k(1.07) + w / 2, dte)]
    case 'strad': return [L(1, 'C', k(1), dte), L(1, 'P', k(1), dte)]
    case 'csp': return [L(-1, 'P', k(0.95), dte)]
    case 'cc': return [L(1, 'S', 0, 0, 100), L(-1, 'C', k(1.05), dte)]
  }
}
export const newLeg = (tk: string, open: string, type: HType, side: 1 | -1, dte = 30): HLeg => {
  const S = spotOn(tk, open)
  return L(side, type, type === 'S' ? 0 : roundK(S, strikeStep(S)), type === 'S' ? 0 : dte, type === 'S' ? 100 : 1)
}

export type Result = ReturnType<typeof simulate>
export function simulate(tk: string, legs: HLeg[], open: string, close: string, fills: Fills, mult = 1) {
  const h = history(tk)
  const a = h.idx.get(tradingDay(tk, open))!
  let b = h.idx.get(tradingDay(tk, close)) ?? h.dates.length - 1
  if (close < open) b = a
  const dates = h.dates.slice(a, b + 1)
  const units = (l: HLeg) => l.side * l.qty * (l.type === 'S' ? 1 : 100) * mult
  const S0 = h.S[a]
  const per = legs.map((l) => dates.map((d, i) => mark(tk, l, h.dates[a], d, h.S[a + i], h.iv[a + i])))
  const entry = legs.map((l, j) => (l.type === 'S' || fills === 'mid' ? per[j][0] : per[j][0] + l.side * half(per[j][0])))
  const last = dates.length - 1
  const expired = legs.map((l) => l.type !== 'S' && diffDays(dates[last], expiryOf(h.dates[a], l.dte)) <= 0)
  const exit = legs.map((l, j) => (l.type === 'S' || fills === 'mid' || expired[j] ? per[j][last] : per[j][last] - l.side * half(per[j][last])))
  const cost = legs.reduce((s, l, j) => s + units(l) * entry[j], 0)
  const pl = dates.map((_, i) => legs.reduce((s, l, j) => s + units(l) * ((i === last ? exit[j] : per[j][i]) - entry[j]), 0))
  // money tied up: what you paid, or the worst loss at expiration for credit trades
  let worst = 0
  for (let k = 0; k <= 240; k++) {
    const S = S0 * (0.02 + k * 0.0125)
    worst = Math.min(worst, legs.reduce((s, l, j) => s + units(l) * ((l.type === 'S' ? S : intrinsic(l.type, S, l.K)) - entry[j]), 0))
  }
  const capKind: 'paid' | 'risk' | 'shares' = cost > 0 ? 'paid' : -worst > 0 ? 'risk' : 'shares'
  const cap = cost > 0 ? cost : -worst > 0 ? -worst : S0 * 100 * mult
  const stock = dates.map((_, i) => cap * (h.S[a + i] / S0 - 1))
  let pk = 0
  let dd = 0
  let best = -Infinity
  let bestD = dates[0]
  pl.forEach((v, i) => {
    if (v > best) (best = v), (bestD = dates[i])
    pk = Math.max(pk, v)
    dd = Math.min(dd, v - pk)
  })
  const fin = pl[last]
  return {
    dates,
    close: dates.map((_, i) => h.S[a + i]),
    S0,
    SN: h.S[b],
    legs: legs.map((l, j) => ({ l, entry: entry[j], exit: exit[j], expired: expired[j], exp: l.type === 'S' ? null : expiryOf(h.dates[a], l.dte), pnl: units(l) * (exit[j] - entry[j]) })),
    cost,
    cap,
    capKind,
    pl,
    stock,
    fin,
    ret: fin / cap,
    stockFin: stock[last],
    stockRet: h.S[b] / S0 - 1,
    best,
    bestD,
    dd,
    days: diffDays(dates[0], dates[last]),
    open: dates[0],
    closeD: dates[last],
  }
}
