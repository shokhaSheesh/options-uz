/**
 * Earnings butterfly analysis for the prototype.
 * Follows the client's bf-core rules in simplified form:
 *  - direction is the user's choice (UP → corridor [S0, U], DOWN → [L, S0])
 *  - hard rules: finite risk > 0, profit across the whole corridor at expiry
 *  - ranking: reward/risk ↓, then a protected outer tail, then lower outlay
 *  - preferred = best broken-wing butterfly with a positive outer tail; otherwise an alternative; NO TRADE is normal
 *  - post-report scenarios are conditional curves, never probabilities
 * All option prices come from the shared engine (price()).
 */
import { price, type OptType } from '../../lib/engine'
import { RATE, strikeStep } from '../../lib/market'
import { band, type Item } from './data'

export type Dir = 'up' | 'down'
export type Basis = 'fill' | 'mid'
export type Family = 'bwb' | 'fly' | 'condor' | 'vertical' | 'long'
export type BLeg = { type: 'C' | 'P'; K: number; q: number; px: number; bid: number; ask: number }
export type Cand = {
  family: Family
  legs: BLeg[]
  cost: number // $ per set, + = debit (includes commission)
  maxLoss: number // $ positive
  peak: number
  peakAt: number
  leftTail: number
  rightTail: number
  be: number[]
  rr: number
  corridorMin: number
  reverseWorst: number
  limit: number // highest debit (or lowest credit, negative) that still keeps the corridor profitable
  pass: boolean
  fails: string[]
}

const FEE = 0.65
const r = RATE / 100

/** T1 chain: event IV with a gentle skew; bid/ask around the engine price */
export function chainQuote(x: Item, type: 'C' | 'P', K: number, tau: number) {
  const base = (x.ivE ?? x.iv30) / 100
  const m = Math.log(K / x.S) / Math.sqrt(tau)
  const iv = base * (1 - 0.12 * m + 0.2 * m * m)
  const mid = price(type, x.S, K, tau, iv, r, true)
  const half = Math.max(0.02, Math.min(mid * 0.03 + 0.02, 0.8))
  const bid = Math.max(0, Math.round((mid - half) * 100) / 100)
  const ask = Math.round(Math.max(mid + half, bid + 0.01) * 100) / 100
  return { bid, ask, mid: (bid + ask) / 2, iv }
}

const intr = (l: { type: OptType; K: number }, S: number) => (l.type === 'C' ? Math.max(S - l.K, 0) : Math.max(l.K - S, 0))
export const payoff = (c: Pick<Cand, 'legs' | 'cost'>, S: number) => c.legs.reduce((a, l) => a + 100 * l.q * intr(l, S), 0) - c.cost

function evaluate(x: Item, family: Family, spec: [('C' | 'P'), number, number][], tau: number, basis: Basis, lo: number, hi: number, dir: Dir): Cand {
  const legs: BLeg[] = spec.map(([type, K, q]) => {
    const c = chainQuote(x, type, K, tau)
    const px = basis === 'mid' ? c.mid : q > 0 ? c.ask : c.bid
    return { type, K, q, px, bid: c.bid, ask: c.ask }
  })
  const contracts = legs.reduce((a, l) => a + Math.abs(l.q), 0)
  const cost = legs.reduce((a, l) => a + 100 * l.q * l.px, 0) + FEE * contracts
  const c = { legs, cost }
  const ks = [...new Set(legs.map((l) => l.K))].sort((a, b) => a - b)
  const leftTail = payoff(c, 0)
  const slopeR = legs.reduce((a, l) => a + (l.type === 'C' ? l.q : 0), 0)
  const rightTail = slopeR === 0 ? payoff(c, ks[ks.length - 1] * 3) : slopeR > 0 ? Infinity : -Infinity
  const pts = [0, ...ks]
  const vals = pts.map((s) => payoff(c, s))
  let peak = Math.max(...vals, isFinite(rightTail) ? rightTail : -Infinity)
  let peakAt = pts[vals.indexOf(Math.max(...vals))]
  if (rightTail === Infinity) (peak = Infinity), (peakAt = NaN)
  const worst = Math.min(...vals, isFinite(rightTail) ? rightTail : rightTail === -Infinity ? -Infinity : 0)
  const maxLoss = worst < 0 ? -worst : 0
  // breakevens on the piecewise-linear payoff
  const be: number[] = []
  const grid = [0, ...ks, ks[ks.length - 1] * 2]
  for (let i = 1; i < grid.length; i++) {
    const a = payoff(c, grid[i - 1]), b = payoff(c, grid[i])
    if ((a < 0 && b > 0) || (a > 0 && b < 0)) be.push(grid[i - 1] + ((grid[i] - grid[i - 1]) * -a) / (b - a))
  }
  // corridor: payoff is linear between knots, so check the endpoints and knots inside
  const inside = [lo, hi, ...ks.filter((k) => k > lo && k < hi)]
  const corridorMin = Math.min(...inside.map((s) => payoff(c, s)))
  const rev = dir === 'up' ? [0, ...ks.filter((k) => k < x.S), x.S] : [x.S, ...ks.filter((k) => k > x.S), ks[ks.length - 1] * 3]
  const reverseWorst = Math.min(...rev.map((s) => payoff(c, s)))
  const fails: string[] = []
  if (!isFinite(maxLoss) || maxLoss <= 0) fails.push('risk')
  if (!(corridorMin > 0)) fails.push('corridor')
  const rr = isFinite(peak) && maxLoss > 0 ? peak / maxLoss : Infinity
  return { family, legs, cost, maxLoss, peak, peakAt, leftTail, rightTail, be, rr, corridorMin, reverseWorst, limit: cost + corridorMin, pass: fails.length === 0, fails }
}

export type Analysis = {
  b: NonNullable<ReturnType<typeof band>>
  lo: number
  hi: number
  tau: number
  decision: 'preferred' | 'alternative' | 'none'
  best: Cand | null
  byFamily: Partial<Record<Family, Cand>>
  bwbs: Cand[]
}

export function analyse(x: Item, dir: Dir, basis: Basis): Analysis | null {
  const b = band(x)
  if (!b) return null
  const tau = b.tau1
  const S = x.S
  const step = strikeStep(S) * (S > 400 ? 2 : 1)
  const ks: number[] = []
  for (let k = Math.ceil((S * 0.82) / step) * step; k <= S * 1.2; k += step) ks.push(+k.toFixed(2))
  const lo = dir === 'up' ? S : b.L
  const hi = dir === 'up' ? b.U : S
  const T: 'C' | 'P' = dir === 'up' ? 'C' : 'P'
  const all: Cand[] = []
  const inCorr = (k: number) => k >= lo && k <= hi
  const sgn = dir === 'up' ? 1 : -1 // walk outward from spot
  for (const K2 of ks.filter(inCorr)) {
    for (let a = 1; a <= 10; a++) {
      const K1 = +(K2 - sgn * a * step).toFixed(2)
      if (!ks.includes(K1)) continue
      for (let w = 1; w <= a; w++) {
        const K3 = +(K2 + sgn * w * step).toFixed(2)
        if (!ks.includes(K3)) continue
        all.push(evaluate(x, w < a ? 'bwb' : 'fly', [[T, K1, 1], [T, K2, -2], [T, K3, 1]], tau, basis, lo, hi, dir))
      }
      // condor with a plateau from K2 to K2b inside the corridor
      const K2b = +(K2 + sgn * step).toFixed(2)
      const K4 = +(K2b + sgn * a * step).toFixed(2)
      if (inCorr(K2b) && ks.includes(K4)) all.push(evaluate(x, 'condor', [[T, K1, 1], [T, K2, -1], [T, K2b, -1], [T, K4, 1]], tau, basis, lo, hi, dir))
    }
  }
  for (const K1 of ks.filter((k) => (dir === 'up' ? k <= S + step && k >= S * 0.9 : k >= S - step && k <= S * 1.1))) {
    for (let w = 2; w <= 10; w++) {
      const K2 = +(K1 + sgn * w * step).toFixed(2)
      if (ks.includes(K2)) all.push(evaluate(x, 'vertical', [[T, K1, 1], [T, K2, -1]], tau, basis, lo, hi, dir))
    }
    all.push(evaluate(x, 'long', [[T, K1, 1]], tau, basis, lo, hi, dir))
  }
  const outer = (c: Cand) => (dir === 'up' ? c.rightTail : c.leftTail)
  const rank = (a: Cand, z: Cand) => (isFinite(z.rr) ? z.rr : 1e9) - (isFinite(a.rr) ? a.rr : 1e9) || (outer(z) > 0 ? 1 : 0) - (outer(a) > 0 ? 1 : 0) || a.cost / a.maxLoss - z.cost / z.maxLoss
  const ok = all.filter((c) => c.pass).sort(rank)
  const byFamily: Partial<Record<Family, Cand>> = {}
  for (const f of ['bwb', 'fly', 'condor', 'vertical', 'long'] as Family[]) byFamily[f] = ok.find((c) => c.family === f) ?? all.filter((c) => c.family === f).sort(rank)[0]
  const bwbs = ok.filter((c) => c.family === 'bwb' && outer(c) > 0).slice(0, 6)
  const best = bwbs[0] ?? ok.find((c) => c.family === 'bwb') ?? null
  const alt = best ? null : ok[0] ?? null
  return { b, lo, hi, tau, decision: best ? 'preferred' : alt ? 'alternative' : 'none', best: best ?? alt, byFamily, bwbs }
}

/* ── after the report: value at the first open, under conditional IV scenarios ── */
export type ScenId = 'crushFull' | 'crushHalf' | 'crushNone' | 'bgLow' | 'bgHigh' | 'skewDown' | 'skewUp'
export const SCENS: ScenId[] = ['crushFull', 'bgLow', 'bgHigh', 'crushHalf', 'crushNone', 'skewDown', 'skewUp']
export const SCEN_DEFAULT: ScenId[] = ['crushFull', 'bgLow', 'bgHigh']

export function scenarioValue(x: Item, a: Analysis, c: Cand, sc: ScenId, S: number) {
  const tauLeft = Math.max(a.tau - a.b.dH / 365, 1 / 365)
  const bg = (x.iv30 / 100) ** 2
  const varT = (k: number) => {
    const m = Math.log(k / S) / Math.sqrt(tauLeft)
    const tilt = sc === 'skewDown' ? 1 - 0.18 * m : sc === 'skewUp' ? 1 + 0.18 * m : 1
    const base = sc === 'bgLow' ? bg * 0.5 : sc === 'bgHigh' ? bg * 2 : bg
    const jump = sc === 'crushHalf' ? a.b.J * 0.5 : sc === 'crushNone' ? a.b.J : 0
    return Math.sqrt(Math.max(1e-6, (base * tauLeft + jump) / tauLeft)) * tilt
  }
  return c.legs.reduce((s, l) => s + 100 * l.q * price(l.type, S, l.K, tauLeft, varT(l.K), r, false), 0) - c.cost
}

/** IV sigma levels (ACT/365), not the event band */
export function sigmaLevels(x: Item, days: number) {
  const s = ((x.ivE ?? x.iv30) / 100) * Math.sqrt(days / 365)
  return [1, 2, 3].map((k) => ({ k, lo: x.S * Math.exp(-k * s), hi: x.S * Math.exp(k * s) }))
}
