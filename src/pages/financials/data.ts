/* Financials, mock: six fiscal years of quarterly statements per company, shaped like the client's
   normalised /api/fin rows (income, balance, cash flow, earnings vs consensus, revenue breakdown).
   Fiscal years end in each company's real month, so labels read like theirs (NVDA: FY ends in January).
   Values are illustrative and labelled sample data. Replace build() with the Worker response when wired. */
import { TICKERS, TODAY } from '../../lib/market'
import { ITEMS } from '../earnings/data'

export type Mode = 'Q' | 'A'
export type Range = '1' | '3' | '5'
export const RANGES: Range[] = ['1', '3', '5']

type Profile = {
  rev: number // last four quarters, $bn
  g: number // yearly growth
  gm: number // gross margin
  om: number // operating margin
  rd: number // R&D share of revenue
  shares: number // bn
  fe: number // fiscal year end month
  season?: number[] // by fiscal quarter
  div?: number // share of profit paid as dividends
  buy?: number // share of profit spent on buybacks
  cycle?: boolean // memory-chip style boom and bust
  debt: number // share of revenue
  cash: number // share of revenue
  inv?: number // inventory, share of quarterly revenue
}
const P: Record<string, Profile> = {
  AAPL: { rev: 400, g: 0.05, gm: 0.46, om: 0.31, rd: 0.08, shares: 15.0, fe: 9, season: [1.3, 0.97, 0.89, 0.97], div: 0.15, buy: 0.85, debt: 0.25, cash: 0.16, inv: 0.06 },
  NVDA: { rev: 165, g: 0.6, gm: 0.74, om: 0.6, rd: 0.09, shares: 24.4, fe: 1, div: 0.01, buy: 0.4, debt: 0.06, cash: 0.35, inv: 0.3 },
  MSFT: { rev: 280, g: 0.14, gm: 0.69, om: 0.45, rd: 0.12, shares: 7.43, fe: 6, season: [0.96, 1.03, 1.0, 1.04], div: 0.26, buy: 0.18, debt: 0.16, cash: 0.28 },
  AMZN: { rev: 680, g: 0.11, gm: 0.49, om: 0.11, rd: 0.13, shares: 10.6, fe: 12, season: [0.93, 0.96, 0.98, 1.16], buy: 0.02, debt: 0.08, cash: 0.13, inv: 0.2 },
  META: { rev: 190, g: 0.2, gm: 0.82, om: 0.41, rd: 0.27, shares: 2.52, fe: 12, season: [0.9, 0.98, 1.0, 1.12], div: 0.08, buy: 0.45, debt: 0.15, cash: 0.33 },
  TSLA: { rev: 98, g: 0.03, gm: 0.18, om: 0.07, rd: 0.05, shares: 3.22, fe: 12, debt: 0.08, cash: 0.37, inv: 0.45 },
  AMD: { rev: 32, g: 0.22, gm: 0.53, om: 0.12, rd: 0.24, shares: 1.62, fe: 12, buy: 0.6, debt: 0.06, cash: 0.16, inv: 0.75 },
  KO: { rev: 47, g: 0.04, gm: 0.61, om: 0.3, rd: 0, shares: 4.3, fe: 12, season: [0.96, 1.07, 1.02, 0.95], div: 0.75, buy: 0.1, debt: 0.9, cash: 0.25, inv: 0.3 },
  COST: { rev: 270, g: 0.07, gm: 0.13, om: 0.037, rd: 0, shares: 0.443, fe: 8, season: [0.97, 1.06, 0.95, 1.02], div: 0.3, buy: 0.1, debt: 0.022, cash: 0.05, inv: 0.25 },
  ORCL: { rev: 60, g: 0.12, gm: 0.71, om: 0.31, rd: 0.16, shares: 2.8, fe: 5, season: [0.94, 0.98, 1.0, 1.08], div: 0.35, buy: 0.1, debt: 1.5, cash: 0.18 },
  ADBE: { rev: 23.5, g: 0.1, gm: 0.89, om: 0.36, rd: 0.18, shares: 0.425, fe: 11, buy: 1.1, debt: 0.26, cash: 0.33 },
  LEN: { rev: 35, g: 0.0, gm: 0.18, om: 0.11, rd: 0, shares: 0.26, fe: 11, season: [0.85, 1.0, 1.02, 1.13], div: 0.15, buy: 0.6, debt: 0.12, cash: 0.12, inv: 3.5 },
  MU: { rev: 37, g: 0.25, gm: 0.38, om: 0.22, rd: 0.11, shares: 1.12, fe: 8, cycle: true, div: 0.1, buy: 0.1, debt: 0.38, cash: 0.25, inv: 0.85 },
  GIS: { rev: 19.5, g: 0.0, gm: 0.35, om: 0.17, rd: 0.01, shares: 0.55, fe: 5, season: [0.98, 1.06, 0.99, 0.97], div: 0.55, buy: 0.4, debt: 0.7, cash: 0.04, inv: 0.8 },
  FDX: { rev: 88, g: 0.02, gm: 0.24, om: 0.065, rd: 0, shares: 0.24, fe: 5, debt: 0.23, cash: 0.07, inv: 0.03 },
  NKE: { rev: 47, g: -0.04, gm: 0.43, om: 0.09, rd: 0, shares: 1.48, fe: 5, div: 0.6, buy: 0.4, debt: 0.2, cash: 0.2, inv: 1.0 },
  PAYX: { rev: 5.6, g: 0.07, gm: 0.71, om: 0.41, rd: 0, shares: 0.36, fe: 5, season: [0.98, 0.97, 1.07, 0.98], div: 0.85, buy: 0.08, debt: 0.75, cash: 0.3 },
}
export const COMPANIES = TICKERS.filter((t) => P[t.tk]).map((t) => t.tk)

/* ── revenue breakdown (latest quarter shares) ── */
type Seg = { name: string; share: number }
export const SEGMENTS: Record<string, { product: Seg[]; region: Seg[] }> = {
  AAPL: {
    product: [{ name: 'iPhone', share: 0.5 }, { name: 'Services', share: 0.25 }, { name: 'Mac', share: 0.08 }, { name: 'iPad', share: 0.07 }, { name: 'Wearables', share: 0.1 }],
    region: [{ name: 'Americas', share: 0.43 }, { name: 'Europe', share: 0.26 }, { name: 'Greater China', share: 0.16 }, { name: 'Japan', share: 0.07 }, { name: 'Rest of Asia', share: 0.08 }],
  },
  NVDA: {
    product: [{ name: 'Data Center', share: 0.88 }, { name: 'Gaming', share: 0.08 }, { name: 'Professional Visualization', share: 0.015 }, { name: 'Automotive', share: 0.015 }, { name: 'OEM & Other', share: 0.01 }],
    region: [{ name: 'United States', share: 0.47 }, { name: 'Singapore', share: 0.18 }, { name: 'Taiwan', share: 0.17 }, { name: 'China', share: 0.12 }, { name: 'Other', share: 0.06 }],
  },
  MSFT: {
    product: [{ name: 'Intelligent Cloud', share: 0.43 }, { name: 'Productivity & Business', share: 0.33 }, { name: 'Personal Computing', share: 0.24 }],
    region: [{ name: 'United States', share: 0.51 }, { name: 'Other countries', share: 0.49 }],
  },
  AMZN: {
    product: [{ name: 'Online stores', share: 0.38 }, { name: 'Third-party sellers', share: 0.24 }, { name: 'Cloud (AWS)', share: 0.18 }, { name: 'Advertising', share: 0.09 }, { name: 'Subscriptions', share: 0.07 }, { name: 'Other', share: 0.04 }],
    region: [{ name: 'United States', share: 0.62 }, { name: 'Germany', share: 0.07 }, { name: 'United Kingdom', share: 0.06 }, { name: 'Japan', share: 0.04 }, { name: 'Rest of world', share: 0.21 }],
  },
  META: {
    product: [{ name: 'Advertising', share: 0.97 }, { name: 'Other apps revenue', share: 0.01 }, { name: 'Reality Labs', share: 0.02 }],
    region: [{ name: 'US & Canada', share: 0.44 }, { name: 'Europe', share: 0.23 }, { name: 'Asia-Pacific', share: 0.19 }, { name: 'Rest of world', share: 0.14 }],
  },
  TSLA: {
    product: [{ name: 'Cars', share: 0.74 }, { name: 'Energy storage', share: 0.12 }, { name: 'Services & other', share: 0.11 }, { name: 'Regulatory credits', share: 0.03 }],
    region: [{ name: 'United States', share: 0.49 }, { name: 'China', share: 0.21 }, { name: 'Other countries', share: 0.3 }],
  },
  AMD: {
    product: [{ name: 'Data Center', share: 0.48 }, { name: 'Client', share: 0.29 }, { name: 'Gaming', share: 0.11 }, { name: 'Embedded', share: 0.12 }],
    region: [{ name: 'United States', share: 0.34 }, { name: 'China', share: 0.24 }, { name: 'Taiwan', share: 0.14 }, { name: 'Other', share: 0.28 }],
  },
  KO: {
    product: [{ name: 'Concentrate', share: 0.58 }, { name: 'Finished drinks', share: 0.42 }],
    region: [{ name: 'North America', share: 0.37 }, { name: 'Europe, Middle East & Africa', share: 0.17 }, { name: 'Latin America', share: 0.14 }, { name: 'Asia-Pacific', share: 0.1 }, { name: 'Bottling & other', share: 0.22 }],
  },
}

/* ── seeded random ── */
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

const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10)
const addDays = (d: string, n: number) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10)
const TODAY_STR = TODAY.toISOString().slice(0, 10)

export type Inc = { rev: number; cogs: number; gp: number; rd: number; sga: number; opex: number; oi: number; da: number; ebitda: number; intexp: number; ibt: number; tax: number; ni: number }
export type Bal = { cash: number; sti: number; recv: number; inv: number; tca: number; ta: number; tcl: number; tl: number; eq: number; debt: number; ltd: number; shares: number }
export type Cash = { ocf: number; capex: number; fcf: number; icf: number; fincf: number; div: number; buyback: number; sbc: number }
export type Earn = { eps: number; est: number; sur: number; surPct: number; rdate: string; epsGaap: number }
export type Period = { d: string; fy: number; q: number | null; label: string; inc: Inc; bal: Bal; cash: Cash; earn: Earn | null }

const QN = 24
const CACHE = new Map<string, { Q: Period[]; A: Period[] }>()

/** most recent quarter end whose report is already out (reports come ~4-5 weeks after the quarter) */
function lastReported(fe: number) {
  let y = TODAY.getUTCFullYear()
  let m = fe
  // walk quarter ends backwards from the next one
  const ends: string[] = []
  for (let k = 0; k < 12; k++) {
    ends.push(lastDay(y, m))
    m -= 3
    if (m <= 0) (m += 12), y--
  }
  // the list above starts at this year's fiscal end; make sure we also include later quarter ends this year
  const extra: string[] = []
  for (let mm = fe + 3, yy = TODAY.getUTCFullYear(); extra.length < 4; mm += 3) {
    if (mm > 12) (mm -= 12), yy++
    extra.push(lastDay(yy, mm))
  }
  const all = [...extra, ...ends].sort().reverse()
  return all.find((d) => addDays(d, 33) < TODAY_STR)!
}
const fiscalOf = (d: string, fe: number) => {
  const y = +d.slice(0, 4)
  const m = +d.slice(5, 7)
  const fy = m > fe ? y + 1 : y
  const k = (m - fe - 1 + 12) % 12
  return { fy, q: Math.floor(k / 3) + 1 }
}

function build(tk: string) {
  const hit = CACHE.get(tk)
  if (hit) return hit
  const p = P[tk]
  const r = rng(hash(tk + ':fin'))
  const n = () => 1 + (r() - 0.5) * 0.04
  const last = lastReported(p.fe)
  const ends: string[] = []
  let y = +last.slice(0, 4)
  let m = +last.slice(5, 7)
  for (let k = 0; k < QN; k++) {
    ends.unshift(lastDay(y, m))
    m -= 3
    if (m <= 0) (m += 12), y--
  }
  const season = p.season ?? [1, 1, 1, 1]
  const sAvg = season.reduce((a, b) => a + b, 0) / 4
  const qBase = p.rev / 4
  const out: Period[] = []
  let shares = p.shares * Math.pow(1 + (p.buy ? 0.012 : -0.004), QN / 4) // buybacks shrink the count over time
  let cashBal = p.rev * p.cash * 0.8
  let eq = p.rev * 0.35
  const debt0 = p.rev * p.debt
  ends.forEach((d, i) => {
    const t = (i - (QN - 1)) / 4 // years from the latest quarter
    const f = fiscalOf(d, p.fe)
    // growth: NVDA-style booms slow down as they get big; cycles swing margins
    const g = tk === 'NVDA' ? (t < -2 ? 0.05 : t < -1 ? 1.1 : p.g) : p.g
    const lvl = tk === 'NVDA' ? Math.exp(t < -2 ? Math.log(1.05) * t - Math.log(2.1) - Math.log(1.6) : t < -1 ? Math.log(2.1) * (t + 1) - Math.log(1.6) : Math.log(1.6) * t) : Math.pow(1 + g, t)
    const cyc = p.cycle ? Math.sin((t + 1.0) * 1.55) : 0
    const rev = qBase * lvl * (season[f.q - 1] / sAvg) * n() * (p.cycle ? 1 + 0.35 * cyc : 1)
    const gm = Math.min(0.92, p.gm + (p.cycle ? 0.22 * cyc - 0.05 : 0) + (tk === 'NVDA' && t < -2 ? -0.12 : 0) + (r() - 0.5) * 0.012)
    const cogs = rev * (1 - gm)
    const gp = rev - cogs
    const rd = rev * p.rd * n()
    const opTarget = p.om + (p.cycle ? 0.3 * cyc - 0.08 : 0) + (tk === 'NVDA' && t < -2 ? -0.3 : 0)
    const sga = Math.max(rev * 0.02, gp - rd - rev * opTarget * n())
    const opex = rd + sga
    const oi = gp - opex
    const da = rev * 0.04
    const intexp = (debt0 * 0.045) / 4
    const ibt = oi - intexp + cashBal * 0.01
    const tax = ibt > 0 ? ibt * 0.16 : ibt * 0.05
    const ni = ibt - tax
    shares *= 1 - (p.buy ? 0.003 : -0.001) * (1 + (r() - 0.5) * 0.3)
    const epsGaap = ni / shares
    const adjAdd = (rev * 0.012) / shares + Math.abs(epsGaap) * 0.04
    const eps = epsGaap + adjAdd
    const beat = r() < 0.78 ? 1 : -1
    const est = eps - beat * Math.abs(eps) * (0.015 + r() * 0.06) - (r() < 0.1 ? Math.abs(eps) * 0.1 * beat : 0)
    const rdate = addDays(d, 25 + Math.floor(r() * 12))
    // cash flow
    const sbc = rev * (p.rd > 0.1 ? 0.06 : 0.015)
    const ocf = ni + da + sbc + rev * (r() - 0.5) * 0.05
    const capex = -rev * (tk === 'AMZN' || tk === 'META' ? 0.18 : tk === 'MSFT' ? 0.15 : p.cycle ? 0.3 : 0.04) * n()
    const div = -Math.max(0, ni) * (p.div ?? 0)
    const buyback = -Math.max(0, ni) * (p.buy ?? 0) * n()
    const fincf = div + buyback + (r() - 0.5) * rev * 0.02
    const icf = capex - rev * 0.02 * r()
    cashBal = Math.max(rev * 0.1, cashBal + ocf + icf + fincf)
    eq = Math.max(rev * 0.1, eq + ni + div + buyback + sbc)
    const debt = debt0 * (1 + (r() - 0.5) * 0.04)
    const recv = rev * 0.33
    const inv = rev * (p.inv ?? 0.05)
    const sti = cashBal * 0.55
    const tca = cashBal + recv + inv
    const ta = tca + rev * (1.4 + (tk === 'ORCL' ? 2 : 0)) + debt
    const tl = Math.max(ta - eq, debt * 1.1)
    out.push({
      d, fy: f.fy, q: f.q, label: `FY${f.fy} Q${f.q}`,
      inc: { rev, cogs, gp, rd, sga, opex, oi, da, ebitda: oi + da, intexp, ibt, tax, ni },
      bal: { cash: cashBal - sti, sti, recv, inv, tca, ta, tcl: tl * 0.38, tl, eq: ta - tl, debt, ltd: debt * 0.88, shares },
      cash: { ocf, capex, fcf: ocf + capex, icf, fincf, div, buyback, sbc },
      earn: rdate < TODAY_STR ? { eps, est, sur: eps - est, surPct: (eps - est) / Math.abs(est), rdate, epsGaap } : null,
    })
  })
  // scale money to dollars (inputs are $bn)
  const B = 1e9
  for (const x of out) {
    for (const k of Object.keys(x.inc) as (keyof Inc)[]) x.inc[k] *= B
    for (const k of Object.keys(x.bal) as (keyof Bal)[]) x.bal[k] *= B
    for (const k of Object.keys(x.cash) as (keyof Cash)[]) x.cash[k] *= B
  }
  // annual: complete fiscal years only; flows add up, balance is the year-end one
  const A: Period[] = []
  const byFy = new Map<number, Period[]>()
  for (const x of out) (byFy.get(x.fy) ?? byFy.set(x.fy, []).get(x.fy)!).push(x)
  for (const [fy, qs] of byFy) {
    if (qs.length !== 4) continue
    const sum = <T extends object>(get: (p: Period) => T) =>
      Object.fromEntries(Object.keys(get(qs[0])).map((k) => [k, qs.reduce((s, p) => s + (get(p) as Record<string, number>)[k], 0)])) as T
    const end = qs[3]
    const e = qs.every((q) => q.earn) ? qs.map((q) => q.earn!) : null
    A.push({
      d: end.d, fy, q: null, label: `FY${fy}`,
      inc: sum((p) => p.inc), bal: end.bal, cash: sum((p) => p.cash),
      earn: e ? { eps: e.reduce((s, x) => s + x.eps, 0), est: e.reduce((s, x) => s + x.est, 0), sur: e.reduce((s, x) => s + x.sur, 0), surPct: e.reduce((s, x) => s + x.sur, 0) / Math.abs(e.reduce((s, x) => s + x.est, 0)), rdate: e[3].rdate, epsGaap: e.reduce((s, x) => s + x.epsGaap, 0) } : null,
    })
  }
  const res = { Q: out, A }
  CACHE.set(tk, res)
  return res
}

export const periods = (tk: string, mode: Mode) => build(tk)[mode]
export function inRange(ps: Period[], mode: Mode, r: Range) {
  const n = mode === 'Q' ? +r * 4 : Math.max(3, +r)
  return ps.slice(-n)
}
/** same quarter last year (or last year), and the quarter before */
export function prevOf(ps: Period[], i: number, kind: 'yoy' | 'qoq') {
  const p = ps[i]
  if (p.q == null || kind === 'yoy') return ps.find((x) => x.fy === p.fy - 1 && x.q === p.q) ?? null
  const pq = p.q === 1 ? { fy: p.fy - 1, q: 4 } : { fy: p.fy, q: p.q - 1 }
  return ps.find((x) => x.fy === pq.fy && x.q === pq.q) ?? null
}
/** % change only when the earlier value is positive; otherwise the change misleads */
export const change = (cur: number, prev: number | null | undefined) => (prev == null ? null : { abs: cur - prev, pct: prev > 0 ? (cur - prev) / prev : null })
/** next report date: the Earnings Scanner's date when it has one, else about a month after the coming quarter end */
export const nextReport = (tk: string) => {
  const it = ITEMS.find((x) => x.tk === tk)
  if (it) return it.date
  const q = periods(tk, 'Q')
  const last = q[q.length - 1]
  const lastY = +last.d.slice(0, 4)
  let m = +last.d.slice(5, 7) + 3
  let y = lastY
  if (m > 12) (m -= 12), y++
  return addDays(lastDay(y, m), 30)
}

/** money in short form: $1.23T, $45.6B, $789M */
export function big(v: number, sign = false) {
  const a = Math.abs(v)
  const s = v < 0 ? '−' : sign && v > 0 ? '+' : ''
  if (a >= 1e12) return `${s}$${(a / 1e12).toFixed(2)}T`
  if (a >= 1e9) return `${s}$${(a / 1e9).toFixed(a >= 1e11 ? 0 : a >= 1e10 ? 1 : 2)}B`
  if (a >= 1e6) return `${s}$${(a / 1e6).toFixed(0)}M`
  return `${s}$${Math.round(a).toLocaleString('en-US')}`
}
export const eps = (v: number, sign = false) => `${v < 0 ? '−' : sign && v > 0 ? '+' : ''}$${Math.abs(v).toFixed(2)}`
