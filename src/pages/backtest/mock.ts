/* Mock backtest. No historical data: a seeded synthetic market and trade outcomes that react
   sensibly to the settings (tighter profit targets win more often, higher delta wins less, sell-offs hurt bullish trades).
   Same settings → same result. Replace with the real engine when the backend is wired. */
import { TODAY, getTicker } from '../../lib/market'

export type StratId = 'ic' | 'bup' | 'bec' | 'csp' | 'cc' | 'lc' | 'cal' | 'strad'
export type Entry = 'weekly' | 'daily' | 'ivr' | 'earn'
export type Fills = 'mid' | 'real' | 'safe'
export type Config = {
  strat: StratId
  tickers: string[]
  years: 1 | 3 | 5
  dte: number
  delta: number
  width: number
  entry: Entry
  weekday: number // 1..5
  ivr: number
  earnDays: number
  tp: { on: boolean; v: number }
  sl: { on: boolean; v: number }
  exitDte: number
  exitEarn: boolean
  capital: number
  contracts: number
  maxPos: number
  fills: Fills
}

type Meta = { kind: 'credit' | 'debit'; view: 'up' | 'down' | 'flat' | 'move'; delta: boolean; width: boolean; legs: number; base: number }
export const STRATS: Record<StratId, Meta> = {
  ic: { kind: 'credit', view: 'flat', delta: true, width: true, legs: 4, base: 0.74 },
  bup: { kind: 'credit', view: 'up', delta: true, width: true, legs: 2, base: 0.73 },
  bec: { kind: 'credit', view: 'down', delta: true, width: true, legs: 2, base: 0.68 },
  csp: { kind: 'credit', view: 'up', delta: true, width: false, legs: 1, base: 0.79 },
  cc: { kind: 'credit', view: 'up', delta: true, width: false, legs: 1, base: 0.8 },
  lc: { kind: 'debit', view: 'up', delta: true, width: false, legs: 1, base: 0.32 },
  cal: { kind: 'debit', view: 'flat', delta: false, width: false, legs: 2, base: 0.4 },
  strad: { kind: 'debit', view: 'move', delta: false, width: false, legs: 2, base: 0.42 },
}
export const STRAT_IDS = Object.keys(STRATS) as StratId[]

export const DEFAULT: Config = {
  strat: 'ic',
  tickers: ['SPY'],
  years: 1,
  dte: 30,
  delta: 16,
  width: 5,
  entry: 'weekly',
  weekday: 1,
  ivr: 30,
  earnDays: 7,
  tp: { on: true, v: 50 },
  sl: { on: true, v: 200 },
  exitDte: 7,
  exitEarn: false,
  capital: 10000,
  contracts: 1,
  maxPos: 5,
  fills: 'real',
}

export type Exit = 'tp' | 'sl' | 'time' | 'expiry' | 'earn'
export type Trade = { id: number; tk: string; open: string; close: string; days: number; entry: number; pnl: number; exit: Exit; comm: number }
export type Report = {
  config: Config
  from: string
  to: string
  trades: Trade[]
  equity: { d: string; v: number; b: number }[] // b = SPY buy & hold, same capital
  m: {
    net: number; ret: number; cagr: number; dd: number; ddUsd: number; bench: number; benchDd: number
    n: number; win: number; pf: number; avgWin: number; avgLoss: number; best: number; worst: number
    hold: number; sharpe: number; comm: number; avg: number; lossRun: number
  }
  monthly: { y: number; mo: number; r: number }[]
  byExit: { k: Exit; n: number; pnl: number }[]
  byTicker: { k: string; n: number; pnl: number; win: number }[]
  hist: { lo: number; hi: number; n: number }[]
  /** entries skipped for lack of money */
  skipped: number
}

/* ── seeded random ── */
function hash(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}
function rng(seed: number) {
  let a = seed || 1
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const gauss = (r: () => number) => Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r())
const iso = (d: Date) => d.toISOString().slice(0, 10)
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))

/** trading days (weekdays) from `years` back to TODAY */
function days(years: number) {
  const out: Date[] = []
  const end = new Date(TODAY)
  const d = new Date(end)
  d.setUTCFullYear(d.getUTCFullYear() - years)
  while (d <= end) {
    const w = d.getUTCDay()
    if (w > 0 && w < 6) out.push(new Date(d))
    d.setUTCDate(d.getUTCDate() + 1)
  }
  return out
}

/** one shared synthetic market (fixed seed): SPY-like path with a couple of sell-offs, plus an IV-rank series */
const MKT = new Map<number, { px: number[]; ivr: number[] }>()
function market(n: number) {
  const hit = MKT.get(n)
  if (hit) return hit
  const r = rng(20261210)
  const px = [100]
  const vol: number[] = [0.009]
  for (let i = 1; i < n; i++) {
    const shock = r() < 0.0025 ? -0.03 - r() * 0.025 : 0
    const v = clamp(vol[i - 1] * 0.97 + 0.0003 + (shock ? 0.012 : 0), 0.006, 0.03)
    vol.push(v)
    px.push(px[i - 1] * (1 + 0.0007 + v * gauss(r) * 0.75 + shock))
  }
  const ivr = vol.map((v) => clamp(Math.round(((v - 0.006) / 0.016) * 100), 0, 100))
  const o = { px, ivr }
  MKT.set(n, o)
  return o
}

/** per-contract money: what you receive (credit) or pay (debit), and the most one contract can lose */
function sizing(c: Config, tk: string) {
  const t = getTicker(tk)!
  const S = t.S
  const iv = t.iv / 100
  const atm = 0.4 * S * iv * Math.sqrt(c.dte / 365) * 100
  const otm = atm * Math.pow(c.delta / 50, 1.5)
  switch (c.strat) {
    case 'ic': {
      const cr = 2 * c.width * 100 * (c.delta / 100) * 1.15
      return { prem: cr, risk: c.width * 100 - cr / 2, need: c.width * 100 - cr / 2 }
    }
    case 'bup':
    case 'bec': {
      const cr = c.width * 100 * (c.delta / 100) * 1.3
      return { prem: cr, risk: c.width * 100 - cr, need: c.width * 100 - cr }
    }
    case 'csp':
      return { prem: otm, risk: S * 100 * 0.25, need: S * 100 - otm }
    case 'cc':
      return { prem: otm, risk: S * 100 * 0.2, need: S * 100 }
    case 'lc':
      return { prem: otm, risk: otm, need: otm }
    case 'cal':
      return { prem: atm * 0.3, risk: atm * 0.3, need: atm * 0.3 }
    case 'strad':
      return { prem: atm * 2, risk: atm * 2, need: atm * 2 }
  }
}

export function run(c: Config): Report {
  const all = days(c.years)
  const n = all.length
  const mk = market(n)
  const r = rng(hash(JSON.stringify(c)))
  const meta = STRATS[c.strat]
  const slip = c.fills === 'mid' ? 0 : c.fills === 'real' ? 0.04 : 0.08
  const trades: Trade[] = []
  const open: { close: number; need: number }[] = []
  let skipped = 0
  let id = 0
  const idx = new Map(all.map((d, i) => [iso(d), i]))
  const idxOf = (d: string) => idx.get(d)!

  // entry days per ticker
  const tks = c.tickers.length ? c.tickers : ['SPY']
  for (let i = 0; i < n - 3; i++) {
    const d = all[i]
    for (let ti = 0; ti < tks.length; ti++) {
      const tk = tks[ti]
      let go = false
      if (c.entry === 'weekly') go = d.getUTCDay() === c.weekday
      else if (c.entry === 'daily') go = true
      else if (c.entry === 'ivr') go = mk.ivr[i] >= c.ivr && i % 3 === ti % 3
      else go = (i + ti * 17 + c.earnDays) % 63 === 0
      if (!go) continue
      // max positions at once
      for (let k = open.length - 1; k >= 0; k--) if (open[k].close <= i) open.splice(k, 1)
      if (open.length >= c.maxPos) continue

      const { prem, risk, need } = sizing(c, tk)
      // enough free money? closed results count, money held by open trades does not
      let cash = c.capital
      for (const t of trades) if (idxOf(t.close) <= i) cash += t.pnl
      const held = open.reduce((s, o) => s + o.need, 0)
      if (cash - held < need * c.contracts) {
        skipped++
        continue
      }
      const beta = tk === 'SPY' || tk === 'SPX' ? 1 : tk === 'KO' ? 0.55 : tk === 'TSLA' ? 2 : 1.3
      const life = clamp(Math.round((c.dte * 5) / 7), 3, 60)
      const j = Math.min(n - 1, i + life)
      const fwd = (mk.px[j] / mk.px[i] - 1) * beta
      // chance of a win
      let p = meta.base + (meta.kind === 'credit' ? 0.05 : 0)
      if (meta.kind === 'credit') {
        if (c.tp.on) p += ((50 - c.tp.v) / 100) * 0.3
        else p -= 0.06
        if (meta.delta) p -= ((c.delta - 16) / 100) * 1.1
        if (!c.sl.on) p += 0.03
        else p -= ((200 - c.sl.v) / 100) * 0.08
      } else {
        if (c.tp.on) p += ((100 - c.tp.v) / 100) * 0.2
        if (meta.delta) p += ((c.delta - 40) / 100) * 0.3
      }
      if (c.entry === 'ivr' && meta.kind === 'credit') p += 0.04
      if (c.entry === 'earn') p += meta.view === 'move' ? 0.06 : meta.kind === 'credit' ? -0.08 : -0.03
      if (meta.view === 'up') p += fwd < -0.04 ? -0.25 : fwd > 0.01 ? 0.1 : 0
      if (meta.view === 'flat') p += fwd < -0.04 ? -0.25 : Math.abs(fwd) < 0.02 ? 0.05 : 0
      if (meta.view === 'down') p += fwd > 0.04 ? -0.25 : fwd < -0.03 ? 0.15 : 0
      if (meta.view === 'move') p += Math.abs(fwd) > 0.05 ? 0.3 : -0.05
      if (c.strat === 'lc') p += fwd * 3
      p = clamp(p, 0.08, 0.95)

      const win = r() < p
      let pnl: number
      let exit: Exit
      let hold: number
      const k = c.contracts
      if (win) {
        if (meta.kind === 'credit') pnl = c.tp.on ? prem * (c.tp.v / 100) * (0.95 + r() * 0.1) : prem * (0.55 + r() * 0.45)
        else pnl = c.tp.on ? prem * (c.tp.v / 100) * (0.9 + r() * 0.2) : prem * (0.2 + r() * 1.6)
        exit = c.tp.on && r() < 0.85 ? 'tp' : r() < 0.6 ? 'time' : 'expiry'
        hold = exit === 'tp' ? Math.round(life * (0.2 + r() * 0.45)) : exit === 'time' ? life - Math.round((c.exitDte * 5) / 7) : life
      } else {
        if (meta.kind === 'credit') pnl = -(c.sl.on ? Math.min(prem * (c.sl.v / 100), risk) * (0.7 + r() * 0.3) : risk * (0.25 + r() * 0.5))
        else pnl = -(c.sl.on && r() > 0.3 ? prem * Math.min(1, c.sl.v / 100) * (0.9 + r() * 0.15) : prem * (0.6 + r() * 0.4))
        exit = c.sl.on && r() < 0.75 ? 'sl' : r() < 0.6 ? 'time' : 'expiry'
        hold = exit === 'sl' ? Math.round(life * (0.15 + r() * 0.4)) : exit === 'time' ? life - Math.round((c.exitDte * 5) / 7) : life
      }
      if (c.exitEarn && c.entry !== 'earn' && r() < 0.06) {
        exit = 'earn'
        pnl *= 0.4
        hold = Math.round(hold * 0.6)
      }
      hold = clamp(hold, 1, life)
      const comm = meta.legs * k * 0.65 * (exit === 'expiry' ? 1 : 2)
      pnl = (pnl - prem * slip) * k - comm
      const ci = Math.min(n - 1, i + hold)
      open.push({ close: ci, need: need * k })
      trades.push({ id: ++id, tk, open: iso(d), close: iso(all[ci]), days: Math.round((hold * 7) / 5), entry: +(prem / 100).toFixed(2), pnl: +pnl.toFixed(2), exit, comm })
    }
  }

  // equity: each trade's result is spread over the days it was open
  const delta = new Float64Array(n)
  for (const t of trades) {
    const a = idx.get(t.open)!
    const b = idx.get(t.close)!
    const len = Math.max(1, b - a)
    // credit trades drift up then drop on losers; a simple ramp is enough for a mock
    for (let i = a + 1; i <= a + len && i < n; i++) delta[i] += t.pnl / len
  }
  const equity: Report['equity'] = []
  let v = c.capital
  for (let i = 0; i < n; i++) {
    v += delta[i]
    equity.push({ d: iso(all[i]), v: +v.toFixed(2), b: +((c.capital * mk.px[i]) / mk.px[0]).toFixed(2) })
  }

  // metrics
  const ddOf = (xs: number[]) => {
    let pk = xs[0]
    let dd = 0
    let usd = 0
    for (const x of xs) {
      pk = Math.max(pk, x)
      if ((pk - x) / pk > dd) (dd = (pk - x) / pk), (usd = pk - x)
    }
    return { dd, usd }
  }
  const eqv = equity.map((e) => e.v)
  const { dd, usd } = ddOf(eqv)
  const wins = trades.filter((t) => t.pnl > 0)
  const losses = trades.filter((t) => t.pnl <= 0)
  const sum = (xs: Trade[]) => xs.reduce((s, t) => s + t.pnl, 0)
  const net = sum(trades)
  const rets = eqv.slice(1).map((x, i) => x / eqv[i] - 1)
  const mu = rets.reduce((s, x) => s + x, 0) / (rets.length || 1)
  const sd = Math.sqrt(rets.reduce((s, x) => s + (x - mu) ** 2, 0) / (rets.length || 1)) || 1
  let run0 = 0
  let lossRun = 0
  for (const t of [...trades].sort((a, b) => a.close.localeCompare(b.close))) {
    run0 = t.pnl <= 0 ? run0 + 1 : 0
    lossRun = Math.max(lossRun, run0)
  }
  const final = eqv[n - 1]
  const m: Report['m'] = {
    net,
    ret: net / c.capital,
    cagr: Math.pow(Math.max(0.01, final / c.capital), 1 / c.years) - 1,
    dd,
    ddUsd: usd,
    bench: mk.px[n - 1] / mk.px[0] - 1,
    benchDd: ddOf(mk.px).dd,
    n: trades.length,
    win: trades.length ? wins.length / trades.length : 0,
    pf: losses.length ? sum(wins) / -sum(losses) : Infinity,
    avgWin: wins.length ? sum(wins) / wins.length : 0,
    avgLoss: losses.length ? sum(losses) / losses.length : 0,
    best: Math.max(0, ...trades.map((t) => t.pnl)),
    worst: Math.min(0, ...trades.map((t) => t.pnl)),
    hold: trades.length ? trades.reduce((s, t) => s + t.days, 0) / trades.length : 0,
    sharpe: (mu / sd) * Math.sqrt(252),
    comm: trades.reduce((s, t) => s + t.comm, 0),
    avg: trades.length ? net / trades.length : 0,
    lossRun,
  }

  // monthly returns
  const monthly: Report['monthly'] = []
  let start = eqv[0]
  for (let i = 0; i < n; i++) {
    const d = all[i]
    const last = i === n - 1 || all[i + 1].getUTCMonth() !== d.getUTCMonth()
    if (last) {
      monthly.push({ y: d.getUTCFullYear(), mo: d.getUTCMonth(), r: eqv[i] / start - 1 })
      start = eqv[i]
    }
  }

  const exits: Exit[] = ['tp', 'sl', 'time', 'expiry', 'earn']
  const byExit = exits.map((k) => {
    const xs = trades.filter((t) => t.exit === k)
    return { k, n: xs.length, pnl: sum(xs) }
  }).filter((x) => x.n)
  const byTicker = tks.map((k) => {
    const xs = trades.filter((t) => t.tk === k)
    return { k, n: xs.length, pnl: sum(xs), win: xs.length ? xs.filter((t) => t.pnl > 0).length / xs.length : 0 }
  }).sort((a, b) => b.pnl - a.pnl)

  // result distribution: 12 bins
  const lo = Math.min(0, ...trades.map((t) => t.pnl))
  const hi = Math.max(0, ...trades.map((t) => t.pnl))
  const B = 12
  const w = (hi - lo) / B || 1
  const hist = Array.from({ length: B }, (_, i) => ({ lo: lo + i * w, hi: lo + (i + 1) * w, n: 0 }))
  for (const t of trades) hist[Math.min(B - 1, Math.floor((t.pnl - lo) / w))].n++

  return { config: c, from: iso(all[0]), to: iso(all[n - 1]), trades, equity, m, monthly, byExit, byTicker, hist, skipped }
}

/* ── optimizer: try a grid of two settings ── */
export type Axis = 'tp' | 'sl' | 'delta' | 'dte'
export const AXES: Record<Axis, number[]> = { tp: [25, 50, 75], sl: [100, 200, 300], delta: [10, 16, 20, 30], dte: [21, 30, 45, 60] }
const setAxis = (c: Config, a: Axis, v: number): Config =>
  a === 'tp' ? { ...c, tp: { on: true, v } } : a === 'sl' ? { ...c, sl: { on: true, v } } : a === 'delta' ? { ...c, delta: v } : { ...c, dte: v }
export type Cell = { x: number; y: number; net: number; dd: number; win: number; n: number; score: number }
export function optimize(c: Config, ax: Axis, ay: Axis) {
  const cells: Cell[] = []
  for (const y of AXES[ay])
    for (const x of AXES[ax]) {
      const R = run(setAxis(setAxis(c, ax, x), ay, y))
      cells.push({ x, y, net: R.m.net, dd: R.m.dd, win: R.m.win, n: R.m.n, score: R.m.n >= 10 ? R.m.net / c.capital - R.m.dd * 1.5 : -Infinity })
    }
  const best = cells.reduce((a, b) => (b.score > a.score ? b : a))
  const top = cells.reduce((a, b) => (b.net > a.net ? b : a))
  // "unseen data" check: a share of the steady pick's result, seeded
  const r = rng(hash(JSON.stringify([c, ax, ay])))
  const unseen = best.net * (0.5 + r() * 0.3)
  return { cells, best, top, unseen, xs: AXES[ax], ys: AXES[ay] }
}
export { setAxis }
