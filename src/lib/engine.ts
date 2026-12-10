/**
 * Pricing core: a 1:1 TypeScript port of the client's engine.js
 * (Black-Scholes, American put via Barone-Adesi–Whaley, greeks, IV, exact expiry profile, PoP).
 * Rule from the original project: every price in the app goes through this module, no parallel formulas.
 */
export type OptType = 'C' | 'P' | 'S'

export const erf = (x: number) => {
  const s = Math.sign(x)
  x = Math.abs(x)
  const t = 1 / (1 + 0.3275911 * x)
  return s * (1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x))
}
export const N = (x: number) => 0.5 * (1 + erf(x / Math.SQRT2))
export const n = (x: number) => Math.exp((-x * x) / 2) / Math.sqrt(2 * Math.PI)

export type Greeks = { p: number; d: number; g: number; t: number; v: number }

/** Black-Scholes (European). T in years, v = IV (0.25 = 25%), r = rate (0.043). Per share. theta $/day, vega $/1 IV pt. */
export function bs(ty: OptType, S: number, K: number, T: number, v: number, r: number): Greeks {
  if (ty === 'S') return { p: S, d: 1, g: 0, t: 0, v: 0 }
  if (T <= 1e-6 || v <= 0) {
    const iv = ty === 'C' ? Math.max(S - K, 0) : Math.max(K - S, 0)
    return { p: iv, d: ty === 'C' ? (S > K ? 1 : 0) : S < K ? -1 : 0, g: 0, t: 0, v: 0 }
  }
  const sq = Math.sqrt(T)
  const d1 = (Math.log(S / K) + (r + (v * v) / 2) * T) / (v * sq)
  const d2 = d1 - v * sq
  const df = Math.exp(-r * T)
  const g = n(d1) / (S * v * sq)
  const vg = (S * n(d1) * sq) / 100
  const a = (-S * n(d1) * v) / (2 * sq)
  return ty === 'C'
    ? { p: S * N(d1) - K * df * N(d2), d: N(d1), g, v: vg, t: (a - r * K * df * N(d2)) / 365 }
    : { p: K * df * N(-d2) - S * N(-d1), d: N(d1) - 1, g, v: vg, t: (a + r * K * df * N(-d2)) / 365 }
}

const bawC = new Map<string, { Ss: number; q1: number; A1: number }>()
/** American put, Barone-Adesi–Whaley (no dividends). Calls equal European without dividends. */
export function bawPut(S: number, K: number, T: number, v: number, r: number) {
  if (T <= 1e-6 || v <= 0 || r <= 0) return bs('P', S, K, T, v, r).p
  const key = K + '|' + T.toFixed(7) + '|' + v.toFixed(6) + '|' + r
  let c = bawC.get(key)
  if (!c) {
    const v2 = v * v
    const nn = (2 * r) / v2
    const k = (2 * r) / (v2 * (1 - Math.exp(-r * T)))
    const q1 = (-(nn - 1) - Math.sqrt((nn - 1) ** 2 + 4 * k)) / 2
    const sq = Math.sqrt(T)
    const d1 = (x: number) => (Math.log(x / K) + (r + v2 / 2) * T) / (v * sq)
    const f = (x: number) => K - x - bs('P', x, K, T, v, r).p + ((1 - N(-d1(x))) * x) / q1
    let lo = 1e-6 * K
    let hi = K
    for (let i = 0; i < 70; i++) {
      const m = (lo + hi) / 2
      if (f(m) > 0) lo = m
      else hi = m
    }
    const Ss = (lo + hi) / 2
    c = { Ss, q1, A1: -(Ss / q1) * (1 - N(-d1(Ss))) }
    if (bawC.size > 4000) bawC.clear()
    bawC.set(key, c)
  }
  return S <= c.Ss ? K - S : bs('P', S, K, T, v, r).p + c.A1 * Math.pow(S / c.Ss, c.q1)
}

/** European-style index options (no early exercise) */
export const EURO = /^(SPX|SPXW|XSP|NDX|NDXP|RUT|RUTW|MRUT|VIX|DJX|OEX|XEO)$/
export const isAmerican = (tk: string, sty?: 'A' | 'E' | '') => (sty ? sty === 'A' : !EURO.test(tk || ''))

/** Single price function: American put → BAW, everything else → BS */
export const price = (ty: OptType, S: number, K: number, T: number, v: number, r: number, american: boolean) =>
  ty === 'P' && american ? bawPut(S, K, T, v, r) : bs(ty, S, K, T, v, r).p

export const intrinsic = (ty: OptType, S: number, K: number) => (ty === 'S' ? S : ty === 'C' ? Math.max(S - K, 0) : Math.max(K - S, 0))

export type ProfileLeg = { type: OptType; side: number; qty: number; K: number; price: number; mult?: number }

/** Exact (piecewise-linear) payoff analysis for a single-expiry position. */
export function expiryProfile(legs: ProfileLeg[], extraCost = 0) {
  const u = (l: ProfileLeg) => (l.type === 'S' ? l.qty : l.qty * (l.mult || 100))
  const cost = legs.reduce((a, l) => a + l.side * u(l) * l.price, 0) + extraCost
  const payoff = (S: number) => legs.reduce((a, l) => a + l.side * u(l) * intrinsic(l.type, S, l.K), 0) - cost
  const ks = [...new Set([0, ...legs.filter((l) => l.type !== 'S').map((l) => +l.K)])].sort((a, b) => a - b)
  const top = (ks[ks.length - 1] || 0) * 2 + 100
  const slopeUp = legs.reduce((a, l) => a + (l.type === 'C' || l.type === 'S' ? l.side * u(l) : 0), 0)
  const pts = ks.concat(top).map((S) => [S, payoff(S)] as const)
  let mx = Math.max(...pts.map((p) => p[1]))
  let mn = Math.min(...pts.map((p) => p[1]))
  if (slopeUp > 1e-9) mx = Infinity
  if (slopeUp < -1e-9) mn = -Infinity
  const be: number[] = []
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1]
    const [x1, y1] = pts[i]
    if (y0 === 0 && i === 1 && x0 > 0) be.push(x0)
    if ((y0 < 0 && y1 > 0) || (y0 > 0 && y1 < 0)) be.push(x0 + ((x1 - x0) * -y0) / (y1 - y0))
    else if (y1 === 0 && i < pts.length - 1) be.push(x1)
  }
  const [xl, yl] = pts[pts.length - 1]
  if (slopeUp && yl !== 0 && Math.sign(yl) !== Math.sign(slopeUp)) be.push(xl - yl / slopeUp)
  return {
    maxProfit: mx,
    maxLoss: mn,
    breakevens: [...new Set(be.map((x) => +x.toFixed(4)))].sort((a, b) => a - b),
    cost,
    payoff,
    slopeUp,
  }
}

/** Probability of profit under a lognormal distribution; f(S) = P/L at expiry */
export function probProfit(f: (S: number) => number, S: number, iv: number, T: number, r = 0) {
  if (!(T > 0) || !(iv > 0)) return f(S) > 0 ? 1 : 0
  const mu = Math.log(S) + (r - (iv * iv) / 2) * T
  const sd = iv * Math.sqrt(T)
  const K = 800
  let p = 0
  let tot = 0
  for (let i = 0; i < K; i++) {
    const z = -5 + (10 * (i + 0.5)) / K
    const x = Math.exp(mu + sd * z)
    const w = n(z)
    tot += w
    if (f(x) > 0) p += w
  }
  return p / tot
}
