/* Risk page, mock: seeded five-year daily closes for every stock, built from one shared market path so
   betas and correlations come out realistic. Earnings jumps are written into the prices on the reaction
   day, so the earnings table, scatter and histogram all agree. The maths follows the client's
   risk/risk-core.js (beta, volatility, Sharpe, drawdown episodes, BMO/AMC earnings moves, ATM straddle).
   Replace history() with the Worker's /api/risk/{T} series when the backend is wired. */
import { EXPIRIES, RATE, TICKERS, TODAY, getTicker, quote, roundK, strikeStep } from '../../lib/market'
import { ITEMS } from '../earnings/data'
import { COMPANIES, nextReport } from '../financials/data'

export const TD = 252
export const PERIODS = { '1Y': 252, '3Y': 756, '5Y': 1260 } as const
export type Period = keyof typeof PERIODS
export const PERIOD_KEYS = Object.keys(PERIODS) as Period[]
export const BENCHES = ['SPY', 'QQQ'] as const
export type Bench = (typeof BENCHES)[number]
export const STOCKS = TICKERS.filter((t) => t.tk !== 'SPX').map((t) => t.tk)
const FUNDS = new Set(['SPY', 'QQQ', 'SPX'])
export const isFund = (tk: string) => FUNDS.has(tk)
export const ROLL = 60
/** risk-free rate used in Sharpe: what cash pays today */
export const RF = RATE / 100

const DAY = 86400000
const iso = (t: number) => new Date(t).toISOString().slice(0, 10)
export const addDays = (d: string, n: number) => iso(Date.parse(d + 'T00:00:00Z') + n * DAY)
export const diffDays = (a: string, b: string) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / DAY)
export const TODAY_STR = iso(TODAY.getTime())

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
const gauss = (r: () => number) => Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r())

/* ── trading days: weekdays back from today (no holiday calendar in the mock) ── */
const N = PERIODS['5Y'] + ROLL + 1
const DATES: string[] = (() => {
  const out: string[] = []
  for (let d = TODAY_STR; out.length < N; d = addDays(d, -1)) {
    const w = new Date(d + 'T00:00:00Z').getUTCDay()
    if (w > 0 && w < 6) out.push(d)
  }
  return out.reverse()
})()
const IDX = new Map(DATES.map((d, i) => [d, i]))

/* ── market path: calm drift with three stress spells (a bear market, a correction, a dip) ── */
const MKT: number[] = (() => {
  const r = rng(hash('market-v3'))
  const out = [0]
  const spells = [
    { a: 300, b: 372, drift: -0.0042, vol: 2.1 }, // bear market, ~ -25%
    { a: 372, b: 470, drift: 0.0019, vol: 1.4 }, // choppy rebound
    { a: 905, b: 935, drift: -0.0034, vol: 1.8 }, // correction, ~ -10%
    { a: 1205, b: 1222, drift: -0.003, vol: 1.6 }, // dip, ~ -6%
  ]
  for (let i = 1; i < N; i++) {
    const s = spells.find((x) => i >= x.a && i < x.b)
    const tail = r() < 0.035 ? 2.6 : 1
    out.push((s ? s.drift : 0.0004) + 0.0078 * (s ? s.vol : 1) * gauss(r) * tail)
  }
  // pin the path to sensible totals: about +80% over five years, +14% over the last one
  const fit = (a: number, b: number, target: number) => {
    let L = 0
    for (let i = a; i < b; i++) L += Math.log(1 + out[i])
    const k = (Math.log(1 + target) - L) / (b - a)
    for (let i = a; i < b; i++) out[i] = (1 + out[i]) * Math.exp(k) - 1
  }
  fit(N - PERIODS['5Y'], N - TD, 1.8 / 1.14 - 1)
  fit(N - TD, N, 0.14)
  return out
})()
const MVAR = (() => {
  const m = MKT.slice(1).reduce((a, b) => a + b, 0) / (N - 1)
  return MKT.slice(1).reduce((a, b) => a + (b - m) ** 2, 0) / (N - 2)
})()

const BETA: Record<string, number> = {
  SPY: 1, SPX: 1, QQQ: 1.18, AAPL: 1.15, TSLA: 2.05, NVDA: 1.85, MSFT: 1.05, AMZN: 1.25, META: 1.3, AMD: 1.75, KO: 0.5,
  COST: 0.75, ORCL: 1.1, ADBE: 1.2, LEN: 1.3, MU: 1.65, GIS: 0.35, FDX: 1.05, NKE: 0.95, PAYX: 0.85,
}

/* ── earnings calendar ── */
export type When = 'bmo' | 'amc'
export type EarnDate = { date: string; when: When }
const weekday = (d: string) => {
  const w = new Date(d + 'T00:00:00Z').getUTCDay()
  return w === 6 ? addDays(d, 2) : w === 0 ? addDays(d, 1) : d
}
const AFTER_CLOSE = new Set(['AAPL', 'NVDA', 'MSFT', 'AMZN', 'META', 'AMD', 'TSLA'])
function calendar(tk: string): { next: EarnDate; past: EarnDate[] } | null {
  if (isFund(tk)) return null
  const it = ITEMS.find((x) => x.tk === tk)
  const r = rng(hash(tk + ':earn'))
  const when: When = it && it.when !== 'unknown' ? it.when : AFTER_CLOSE.has(tk) ? 'amc' : r() < 0.3 ? 'bmo' : 'amc'
  const next = it ? it.date : COMPANIES.includes(tk) ? weekday(nextReport(tk)) : weekday(addDays(TODAY_STR, 18 + Math.floor(r() * 60)))
  const past: EarnDate[] = []
  for (let k = 1; k <= 20; k++) {
    const d = weekday(addDays(next, -91 * k + Math.floor(r() * 7) - 3))
    if (d < TODAY_STR && d > DATES[1]) past.push({ date: d, when })
  }
  return { next: { date: next, when }, past }
}

/* ── one stock's closes ── */
type Hist = { c: number[]; cal: ReturnType<typeof calendar> }
const HIST = new Map<string, Hist>()
function history(tk: string): Hist {
  const hit = HIST.get(tk)
  if (hit) return hit
  const t = getTicker(tk)!
  const r = rng(hash(tk + ':px'))
  const b = BETA[tk] ?? 1
  const dsd = t.iv / 100 / Math.sqrt(TD)
  const idio = tk === 'SPY' || tk === 'SPX' ? 0.0004 : Math.sqrt(Math.max(dsd * dsd * 0.8 - b * b * MVAR, 0.0045 ** 2))
  const drift = tk === 'SPY' || tk === 'SPX' ? 0 : (r() - 0.45) * 0.0005
  const noise = MKT.map(() => idio * gauss(r) * (r() < 0.03 ? 2.4 : 1))
  const nm = noise.reduce((x, y) => x + y, 0) / N
  const ret = MKT.map((m, i) => (i ? b * m + drift + noise[i] - nm : 0))
  const cal = calendar(tk)
  if (cal) {
    const it = ITEMS.find((x) => x.tk === tk)
    cal.past.forEach((e, k) => {
      const i = IDX.get(e.date)
      if (i == null) return
      const j = e.when === 'bmo' ? i : i + 1
      if (j >= N) return
      const known = it?.past[k]
      ret[j] = known != null ? known / 100 : (r() < 0.55 ? 1 : -1) * dsd * (1.6 + Math.abs(gauss(r)) * 2.2)
    })
  }
  const ln = [0]
  for (let i = 1; i < N; i++) ln.push(ln[i - 1] + Math.log(1 + ret[i]))
  const shift = Math.log(t.S) - ln[N - 1]
  const h = { c: ln.map((x) => +Math.exp(x + shift).toFixed(2)), cal }
  HIST.set(tk, h)
  return h
}

/* ── maths (as in risk-core.js) ── */
export const returns = (c: number[]) => c.slice(1).map((v, i) => v / c[i] - 1)
const mean = (x: number[]) => x.reduce((s, v) => s + v, 0) / x.length
const sd = (x: number[]) => {
  const m = mean(x)
  return Math.sqrt(x.reduce((s, v) => s + (v - m) ** 2, 0) / (x.length - 1))
}
const cov = (x: number[], y: number[]) => {
  const mx = mean(x)
  const my = mean(y)
  let s = 0
  for (let i = 0; i < x.length; i++) s += (x[i] - mx) * (y[i] - my)
  return s / (x.length - 1)
}
export const beta = (rx: number[], rb: number[]) => cov(rx, rb) / cov(rb, rb)
export const volAnn = (r: number[]) => sd(r) * Math.sqrt(TD)
export const sharpe = (r: number[]) => ((mean(r) - RF / TD) / sd(r)) * Math.sqrt(TD)
export function ddSeries(c: number[]) {
  let pk = -Infinity
  return c.map((v) => ((pk = Math.max(pk, v)), v / pk - 1))
}
export const maxDD = (c: number[]) => Math.min(0, ...ddSeries(c))
const corr = (x: number[], y: number[]) => cov(x, y) / (sd(x) * sd(y))

export type Stats = { days: number; from: string; beta: number; corr: number; vol: number; volB: number; sharpe: number; sharpeB: number; maxDD: number; maxDDB: number; ret: number; retB: number }
function periodStats(a: number[], b: number[], n: number): Stats {
  const A = a.slice(-n - 1)
  const B = b.slice(-n - 1)
  const ra = returns(A)
  const rb = returns(B)
  return {
    days: n, from: DATES[N - 1 - n], beta: beta(ra, rb), corr: corr(ra, rb), vol: volAnn(ra), volB: volAnn(rb), sharpe: sharpe(ra), sharpeB: sharpe(rb),
    maxDD: maxDD(A), maxDDB: maxDD(B), ret: A[A.length - 1] / A[0] - 1, retB: B[B.length - 1] / B[0] - 1,
  }
}

export type Hist1 = { lo: number; w: number; counts: number[]; normal: number[]; mean: number; sd: number; n: number; worst: number; best: number; tailReal: number; tailModel: number }
function histogram(r: number[], bins = 31): Hist1 {
  const s = sd(r)
  const m = mean(r)
  const lim = Math.max(Math.abs(Math.min(...r)), Math.abs(Math.max(...r)), 4 * s)
  const w = (2 * lim) / bins
  const counts = new Array(bins).fill(0)
  for (const v of r) counts[Math.min(bins - 1, Math.max(0, Math.floor((v + lim) / w)))]++
  const normal = counts.map((_, i) => {
    const x = -lim + w * (i + 0.5)
    return (r.length * w * Math.exp(-((x - m) ** 2) / (2 * s * s))) / (s * Math.sqrt(2 * Math.PI))
  })
  // days that fell more than 3 standard deviations, versus what a bell curve expects (0.135% of days)
  const tailReal = r.filter((v) => v < m - 3 * s).length
  return { lo: -lim, w, counts, normal, mean: m, sd: s, n: r.length, worst: Math.min(...r), best: Math.max(...r), tailReal, tailModel: r.length * 0.00135 }
}

export type Episode = { start: string; trough: string; end: string | null; depth: number; days: number; toTrough: number }
function episodes(c: number[], from: number, minDepth = 0.05): Episode[] {
  const out: { s: number; t: number; d: number; e: number | null }[] = []
  let pk = from
  let cur: (typeof out)[number] | null = null
  for (let i = from + 1; i < c.length; i++) {
    if (c[i] >= c[pk]) {
      if (cur) (cur.e = i), out.push(cur), (cur = null)
      pk = i
      continue
    }
    const d = c[i] / c[pk] - 1
    if (!cur) cur = { s: pk, t: i, d, e: null }
    else if (d < cur.d) (cur.t = i), (cur.d = d)
  }
  if (cur) out.push(cur)
  return out
    .filter((e) => e.d <= -minDepth)
    .map((e) => ({ start: DATES[e.s], trough: DATES[e.t], end: e.e != null ? DATES[e.e] : null, depth: e.d, days: (e.e ?? c.length - 1) - e.s, toTrough: e.t - e.s }))
}

export type Move = { date: string; when: When; from: string; to: string; move: number }
function earningsMoves(c: number[], cal: NonNullable<Hist['cal']>, n = 8): Move[] {
  return cal.past.slice(0, n).flatMap((e) => {
    const i = IDX.get(e.date)
    if (i == null) return []
    const [p, q] = e.when === 'bmo' ? [i - 1, i] : [i, i + 1]
    if (p < 0 || q >= N) return []
    return [{ date: e.date, when: e.when, from: DATES[p], to: DATES[q], move: c[q] / c[p] - 1 }]
  })
}

export type RiskData = {
  tk: string
  bench: Bench
  dates: string[]
  a: number[]
  b: number[]
  rollBeta: (number | null)[]
  periods: Record<Period, Stats>
  hist: Hist1
  scatter: { x: number[]; y: number[]; dates: string[] }
  episodes: { tk: Episode[]; bench: Episode[] }
  cover: { from: string; to: string; years: number }
  earnings: { next: EarnDate; moves: Move[]; avg: number } | null
}

const DATA = new Map<string, RiskData>()
export function riskData(tk: string, bench: Bench): RiskData {
  const key = tk + '|' + bench
  const hit = DATA.get(key)
  if (hit) return hit
  const A = history(tk)
  const a = A.c
  const b = history(bench).c
  const ra = returns(a)
  const rb = returns(b)
  const rollBeta = a.map((_, i) => (i < ROLL ? null : beta(ra.slice(i - ROLL, i), rb.slice(i - ROLL, i))))
  const periods = Object.fromEntries(PERIOD_KEYS.map((k) => [k, periodStats(a, b, PERIODS[k])])) as Record<Period, Stats>
  const y1 = TD
  const from = N - 1 - PERIODS['5Y']
  const moves = A.cal ? earningsMoves(a, A.cal) : []
  const d: RiskData = {
    tk, bench, dates: DATES, a, b, rollBeta, periods,
    hist: histogram(ra.slice(-y1)),
    scatter: { x: rb.slice(-y1), y: ra.slice(-y1), dates: DATES.slice(-y1) },
    episodes: { tk: episodes(a, from), bench: episodes(b, from) },
    cover: { from: DATES[from], to: DATES[N - 1], years: PERIODS['5Y'] / TD },
    earnings: A.cal ? { next: A.cal.next, moves, avg: moves.length ? mean(moves.map((m) => Math.abs(m.move))) : 0 } : null,
  }
  DATA.set(key, d)
  return d
}

/** how jumpy the stock is next to the market: its yearly swing divided by SPY's */
export type Level = 'low' | 'mid' | 'high' | 'vhigh'
export const LEVELS: Level[] = ['low', 'mid', 'high', 'vhigh']
export function levelOf(volRatio: number): Level {
  return volRatio < 1.05 ? 'low' : volRatio < 1.65 ? 'mid' : volRatio < 2.5 ? 'high' : 'vhigh'
}
export const spyVol1Y = () => volAnn(returns(history('SPY').c.slice(-TD - 1)))

/** the deepest fall inside a window of closes: from which high, to which low, and when (if) it got back */
export function worstFall(dates: string[], c: number[]) {
  const dd = ddSeries(c)
  let t = 0
  dd.forEach((v, i) => v < dd[t] && (t = i))
  let p = t
  while (p > 0 && dd[p] < 0) p--
  let e: number | null = t
  while (e != null && e < c.length && dd[e] < 0) e++
  if (e != null && e >= c.length) e = null
  return { depth: dd[t], peak: dates[p], trough: dates[t], back: e != null ? dates[e] : null }
}

/* ── options: ATM straddle as the market's expected move ── */
export type Straddle = { K: number; call: { bid: number; ask: number; mid: number }; put: { bid: number; ask: number; mid: number }; prem: number; pct: number; spot: number }
export function straddle(tk: string, dte: number): Straddle | null {
  const t = getTicker(tk)
  if (!t) return null
  const K = roundK(t.S, strikeStep(t.S))
  const c = quote(t, 'C', K, dte)
  const p = quote(t, 'P', K, dte)
  if (!c || !p) return null
  const prem = c.mid + p.mid
  return { K, call: { bid: c.bid, ask: c.ask, mid: c.mid }, put: { bid: p.bid, ask: p.ask, mid: p.mid }, prem, pct: prem / t.S, spot: t.S }
}
/** does this expiry still include the report? after close needs a later expiry, before open can be the same day */
export const covers = (exp: string, next: EarnDate) => (next.when === 'amc' ? exp > next.date : exp >= next.date)
/** default expiry: the first one that includes the next report, else the nearest */
export function pickExp(next: EarnDate | null) {
  const e = next ? EXPIRIES.find((x) => covers(x.date, next)) : null
  return (e ?? EXPIRIES[1]).date
}
