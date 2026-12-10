/* What-if simulator, after the client's simulator/sim-core.js: a campaign is an opening position plus a
   chain of market steps (days forward, stock price, IV level) with optional trades at each step.
   Every price comes from the same engine as the calculator; each contract keeps its opening skew offset
   to the IV level. Realised P/L uses the average-price method. Pure functions, no DOM. */
import { bs, intrinsic, isAmerican, price, type OptType } from '../../lib/engine'
import { RATE, TODAY, dteOf, getTicker, ivAt, quote } from '../../lib/market'

export type Contract = { type: OptType; K: number; exp: string }
export type Trade = Contract & { qty: number /* + buy, − sell */; fill: number /* per share */ }
export type Step = { days: number; S: number; iv: number; trades: Trade[] }
export type Campaign = { tk: string; start: string; S0: number; iv0: number; off: Record<string, number>; steps: Step[] }

const DAY = 864e5
const iso = (t: number) => new Date(t).toISOString().slice(0, 10)
export const addDays = (d: string, n: number) => iso(Date.parse(d + 'T00:00:00Z') + n * DAY)
export const diffDays = (a: string, b: string) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / DAY)
export const TODAY_STR = iso(TODAY.getTime())

export const keyOf = (c: Contract) => (c.type === 'S' ? 'S' : `${c.type}|${c.K}|${c.exp}`)
export const mult = (c: Contract) => (c.type === 'S' ? 1 : 100)

/** model value of one share-unit of a contract on day d (after expiry: intrinsic value) */
export function value(camp: Campaign, c: Contract, S: number, d: string, iv: number) {
  if (c.type === 'S') return S
  const T = diffDays(d, c.exp) / 365
  if (T <= 0) return intrinsic(c.type, S, c.K)
  const v = Math.max(1, iv + (camp.off[keyOf(c)] ?? 0)) / 100
  return price(c.type, S, c.K, T, v, RATE / 100, isAmerican(camp.tk))
}
/** skew offset of a contract from today's IV level, so a step's IV change moves every strike together */
export function offsetFor(tk: string, c: Contract) {
  const t = getTicker(tk)!
  return c.type === 'S' ? 0 : ivAt(t, c.K, Math.max(1, dteOf(c.exp) || diffDays(TODAY_STR, c.exp))) - t.iv
}
/** today's mid price (opening fills) */
export function midNow(tk: string, c: Contract) {
  const t = getTicker(tk)!
  if (c.type === 'S') return t.S
  return quote(t, c.type, c.K, Math.max(1, diffDays(TODAY_STR, c.exp)))?.mid ?? 0
}

export type Pos = Contract & { qty: number; avg: number }
export type State = {
  i: number
  date: string
  S: number
  iv: number
  pos: Pos[]
  cash: number // money in (+) and out (−) from all trades
  realized: number
  value: number // open positions at this step's prices
  pnl: number // value + cash
  greeks: { d: number; g: number; t: number; v: number }
  expired: Pos[] // contracts that expired since the previous step (settled at intrinsic)
}

function applyTrade(pos: Map<string, Pos>, t: Trade) {
  const k = keyOf(t)
  const m = mult(t)
  let p = pos.get(k)
  if (!p) pos.set(k, (p = { type: t.type, K: t.K, exp: t.exp, qty: 0, avg: 0 }))
  let realized = 0
  if (p.qty && Math.sign(p.qty) !== Math.sign(t.qty)) {
    const close = Math.min(Math.abs(p.qty), Math.abs(t.qty))
    realized += close * (t.fill - p.avg) * Math.sign(p.qty) * m
    const left = p.qty + t.qty
    if (Math.sign(left) === Math.sign(p.qty) || left === 0) p.qty = left
    else (p.qty = left), (p.avg = t.fill) // flipped side
  } else {
    p.avg = (p.avg * Math.abs(p.qty) + t.fill * Math.abs(t.qty)) / (Math.abs(p.qty) + Math.abs(t.qty))
    p.qty += t.qty
  }
  if (Math.abs(p.qty) < 1e-9) pos.delete(k)
  return { cash: -t.qty * t.fill * m, realized }
}

/** replay every step; returns one state per step */
export function replay(camp: Campaign): State[] {
  const pos = new Map<string, Pos>()
  let cash = 0
  let realized = 0
  let date = camp.start
  const out: State[] = []
  camp.steps.forEach((s, i) => {
    date = addDays(date, s.days)
    // settle anything that expired on or before this step at its intrinsic value
    const expired: Pos[] = []
    for (const [k, p] of pos) {
      if (p.type !== 'S' && p.exp <= date && i > 0) {
        const r = applyTrade(pos, { ...p, qty: -p.qty, fill: intrinsic(p.type, s.S, p.K) })
        cash += r.cash
        realized += r.realized
        expired.push(p)
        pos.delete(k)
      }
    }
    for (const t of s.trades) {
      const r = applyTrade(pos, t)
      cash += r.cash
      realized += r.realized
    }
    const list = [...pos.values()].map((p) => ({ ...p }))
    const val = list.reduce((a, p) => a + p.qty * mult(p) * value(camp, p, s.S, date, s.iv), 0)
    const greeks = { d: 0, g: 0, t: 0, v: 0 }
    for (const p of list) {
      const T = p.type === 'S' ? 0 : diffDays(date, p.exp) / 365
      const g = bs(p.type, s.S, p.K, T, Math.max(1, s.iv + (camp.off[keyOf(p)] ?? 0)) / 100, RATE / 100)
      const u = p.qty * mult(p)
      greeks.d += g.d * u
      greeks.g += g.g * u
      greeks.t += g.t * u
      greeks.v += g.v * u
    }
    out.push({ i, date, S: s.S, iv: s.iv, pos: list, cash, realized, value: val, pnl: val + cash, greeks, expired })
  })
  return out
}

/** P/L across stock prices at a step's date, and at the first expiry still open */
export function curve(camp: Campaign, st: State, xs: number[]) {
  const firstExp = st.pos.filter((p) => p.type !== 'S').map((p) => p.exp).sort()[0] ?? st.date
  const at = (S: number, d: string, iv: number) => st.pos.reduce((a, p) => a + p.qty * mult(p) * value(camp, p, S, d, iv), 0) + st.cash
  return { now: xs.map((S) => at(S, st.date, st.iv)), exp: xs.map((S) => at(S, firstExp > st.date ? firstExp : st.date, st.iv)), firstExp }
}
/** P/L if the stock moves by m% and IV by v points from this step, on the same day */
export function stress(camp: Campaign, st: State, moves: number[], shifts: number[]) {
  return shifts.map((v) => moves.map((m) => st.pos.reduce((a, p) => a + p.qty * mult(p) * value(camp, p, st.S * (1 + m / 100), st.date, st.iv + v), 0) + st.cash))
}

/** a new campaign from opening legs at today's mid prices */
export function open(tk: string, legs: { side: 1 | -1; type: OptType; K: number; qty: number; exp: string }[]): Campaign {
  const t = getTicker(tk)!
  const off: Record<string, number> = {}
  const trades: Trade[] = legs.map((l) => {
    const c = { type: l.type, K: l.type === 'S' ? 0 : l.K, exp: l.type === 'S' ? '' : l.exp }
    off[keyOf(c)] = offsetFor(tk, c)
    return { ...c, qty: l.side * l.qty, fill: midNow(tk, c) }
  })
  return { tk, start: TODAY_STR, S0: t.S, iv0: t.iv, off, steps: [{ days: 0, S: t.S, iv: t.iv, trades }] }
}
/** a trade priced at a step's market (used for adjustments) */
export function tradeAt(camp: Campaign, st: State, c: Contract, qty: number): Trade {
  if (camp.off[keyOf(c)] == null) camp.off[keyOf(c)] = offsetFor(camp.tk, c)
  return { ...c, qty, fill: value(camp, c, st.S, st.date, st.iv) }
}

/* ── quick scenarios: days forward, price move %, IV change in points ── */
export type Preset = { id: string; days: number; move: number; iv: number }
export const SCENARIOS: Preset[] = [
  { id: 'flat', days: 7, move: 0, iv: 0 },
  { id: 'rally', days: 14, move: 6, iv: -3 },
  { id: 'drop', days: 3, move: -10, iv: 12 },
  { id: 'earnUp', days: 1, move: 8, iv: -15 },
  { id: 'earnDown', days: 1, move: -8, iv: -12 },
  { id: 'crush', days: 1, move: 0, iv: -15 },
]
