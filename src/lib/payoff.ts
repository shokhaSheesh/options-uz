/**
 * Expiration payoff for the landing-page example (AAPL, spot 230, 15 Jan 2027 expiry).
 * Illustrative only — the calculator will use the real chain + pricing engine.
 */
export type Leg = { s: number; t: 'C' | 'P'; K: number; p: number; d: number }
export type StratKey = 'ic' | 'bp' | 'lc' | 'fly'

export const SPOT = 230
export const EXPIRY = '15 Jan 2027'
export const DTE = 36

export const STRATS: Record<StratKey, Leg[]> = {
  ic: [
    { s: 1, t: 'P', K: 205, p: 1.05, d: -0.08 },
    { s: -1, t: 'P', K: 215, p: 2.4, d: -0.19 },
    { s: -1, t: 'C', K: 245, p: 2.3, d: 0.21 },
    { s: 1, t: 'C', K: 255, p: 0.95, d: 0.09 },
  ],
  bp: [
    { s: -1, t: 'P', K: 225, p: 3.9, d: -0.36 },
    { s: 1, t: 'P', K: 215, p: 1.5, d: -0.19 },
  ],
  lc: [{ s: 1, t: 'C', K: 230, p: 7.4, d: 0.53 }],
  fly: [
    { s: 1, t: 'C', K: 220, p: 13.6, d: 0.71 },
    { s: -2, t: 'C', K: 230, p: 7.4, d: 0.53 },
    { s: 1, t: 'C', K: 240, p: 3.1, d: 0.33 },
  ],
}
/** Illustrative model probability of profit for the example. */
export const POP: Record<StratKey, number> = { ic: 64, bp: 72, lc: 41, fly: 22 }

export const X0 = SPOT * 0.8, X1 = SPOT * 1.2, N = 185

export const pnlAt = (legs: Leg[], S: number) =>
  legs.reduce((a, l) => a + l.s * ((l.t === 'C' ? Math.max(0, S - l.K) : Math.max(0, l.K - S)) - l.p) * 100, 0)

export const priceAt = (i: number) => X0 + ((X1 - X0) * i) / (N - 1)
export const indexAt = (price: number) => ((price - X0) / (X1 - X0)) * (N - 1)

export function curve(legs: Leg[]) {
  return Array.from({ length: N }, (_, i) => pnlAt(legs, priceAt(i)))
}

export function stats(legs: Leg[]) {
  const ys = curve(legs)
  const mx = Math.max(...ys), mn = Math.min(...ys)
  const unbounded = ys[N - 1] - ys[N - 2] > 1e-9
  const be: number[] = []
  for (let i = 1; i < N; i++) {
    if (ys[i - 1] < 0 !== ys[i] < 0) {
      const a = priceAt(i - 1), b = priceAt(i)
      be.push(a + ((b - a) * -ys[i - 1]) / (ys[i] - ys[i - 1]))
    }
  }
  const net = -legs.reduce((a, l) => a + l.s * l.p * 100, 0) // + = credit received
  const delta = legs.reduce((a, l) => a + l.s * l.d, 0)
  return { maxProfit: unbounded ? Infinity : mx, maxLoss: mn, breakevens: be, net, delta }
}

export const money = (v: number, sign = true) =>
  (sign ? (v >= 0 ? '+' : '−') : v < 0 ? '−' : '') + '$' + Math.abs(Math.round(v)).toLocaleString('en-US')
