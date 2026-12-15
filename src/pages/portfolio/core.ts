/**
 * Portfolio maths, following the client's pf-core.js: valuation, P&L, Greeks, scenario stress
 * (every contract re-priced), an explainable 0–100 risk score, and the index hedge finder.
 */
import { bs, intrinsic, isAmerican, price, type OptType } from '../../lib/engine'
import { EXPIRIES, RATE, TODAY, getTicker, ivAt, quote, strikes } from '../../lib/market'
import { ITEMS as EARNINGS } from '../earnings/data'
import { labelFor, riskProfile, type OLeg } from '../demo/core'

const DAY = 864e5
const r = RATE / 100
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0)
const lin = (x: number, a: number, b: number) => Math.min(100, Math.max(0, ((x - a) / (b - a)) * 100))
export const todayStr = TODAY.toISOString().slice(0, 10)
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / DAY)

export type PLeg = { type: OptType; side: 1 | -1; qty: number; K: number; exp: string; price: number; exit?: number }
export type Position = { id: string; tk: string; opened: string; closed?: string; legs: PLeg[]; comm: number; note: string; source: 'sample' | 'calculator' | 'manual' }
/** cash / realized: when the portfolio comes from the demo account, its own numbers are used as they are */
export type Portfolio = { v: 1; name: string; start: number; positions: Position[]; snapshots: { d: string; v: number }[]; cash?: number; realized?: number }
/** Optional market: the demo account's live prices, so both views show the same numbers */
export type Mkt = { spot: (tk: string) => number; mid: (tk: string, l: PLeg) => number | null }

export const BETA: Record<string, number> = { AAPL: 1.1, SPY: 1, QQQ: 1.15, TSLA: 2.1, NVDA: 1.8, MSFT: 1.0, AMZN: 1.25, META: 1.3, AMD: 1.7, KO: 0.55, SPX: 1, COST: 0.8, ORCL: 1.05, ADBE: 1.2, LEN: 1.4, MU: 1.6, GIS: 0.35, FDX: 1.15, NKE: 1.05, PAYX: 0.9 }
export const SECTOR: Record<string, string> = { AAPL: 'tech', MSFT: 'tech', NVDA: 'tech', AMD: 'tech', ORCL: 'tech', ADBE: 'tech', MU: 'tech', META: 'comm', AMZN: 'consumer', TSLA: 'consumer', NKE: 'consumer', COST: 'staples', KO: 'staples', GIS: 'staples', LEN: 'consumer', FDX: 'industrial', PAYX: 'industrial', SPY: 'index', QQQ: 'index', SPX: 'index' }

const mult = (l: PLeg) => (l.type === 'S' ? 1 : 100)
export const units = (l: PLeg) => l.side * l.qty * mult(l)
export const toO = (l: PLeg): OLeg => ({ type: l.type, K: l.K, exp: l.exp, qty: l.side * l.qty })
export const strategyOf = (p: Position) => labelFor(p.legs.map(toO))
const dteOf = (exp: string, from = todayStr) => Math.max(0, daysBetween(from, exp))

/* ── valuation ── */
type Mark = { mark: number; iv: number; d: number; g: number; t: number; v: number; spread: number | null }
function markLeg(tk: string, l: PLeg, S: number, dte: number, live?: number | null): Mark {
  if (l.type === 'S') return { mark: S, iv: 0, d: 1, g: 0, t: 0, v: 0, spread: null }
  const t0 = getTicker(tk)!
  const q = live == null && S === t0.S ? quote(t0, l.type, l.K, dte) : null
  const iv = ivAt({ ...t0, S }, l.K, Math.max(dte, 1)) / 100
  const T = Math.max(dte, 0.25) / 365
  const g = bs(l.type, S, l.K, T, iv, r)
  const mark = live != null ? live : q ? q.mid : dte <= 0 ? intrinsic(l.type, S, l.K) : price(l.type, S, l.K, T, iv, r, isAmerican(tk))
  return { mark, iv, d: g.d, g: g.g, t: g.t, v: g.v, spread: q && q.mid > 0 ? (q.ask - q.bid) / q.mid : null }
}

export type Val = {
  p: Position
  tk: string
  strategy: string
  S: number
  cost: number // + = paid
  mv: number
  pnl: number
  pnlPct: number | null
  today: number
  dte: number | null
  maxLoss: number // positive $, Infinity if unlimited
  maxProfit: number
  atRisk: number
  greeks: { delta: number; gamma: number; theta: number; vega: number; dollarDelta: number }
  marks: Mark[]
}
export function value(p: Position, mkt?: Mkt): Val {
  const t = getTicker(p.tk)!
  const S = mkt ? mkt.spot(p.tk) : t.S
  const prev = t.S / (1 + t.chg / 100)
  const optExp = p.legs.filter((l) => l.type !== 'S').map((l) => l.exp).sort()
  const dte = optExp.length ? dteOf(optExp[0]) : null
  const marks = p.legs.map((l) => markLeg(p.tk, l, S, l.type === 'S' ? 0 : dteOf(l.exp), mkt?.mid(p.tk, l)))
  const cost = sum(p.legs.map((l) => units(l) * l.price))
  const mv = sum(p.legs.map((l, i) => units(l) * marks[i].mark))
  const yday = sum(p.legs.map((l) => units(l) * markLeg(p.tk, l, prev, l.type === 'S' ? 0 : dteOf(l.exp) + 1).mark))
  const prof = riskProfile(p.legs.map((l) => ({ ...toO(l), qty: l.side * l.qty })), cost, S)
  const maxLoss = prof ? (isFinite(prof.maxLoss) ? Math.max(0, -prof.maxLoss) : Infinity) : 0
  const maxProfit = prof ? prof.maxProfit : 0
  const gk = { delta: 0, gamma: 0, theta: 0, vega: 0, dollarDelta: 0 }
  p.legs.forEach((l, i) => {
    const u = units(l)
    gk.delta += u * marks[i].d
    gk.gamma += u * marks[i].g
    gk.theta += u * marks[i].t
    gk.vega += u * marks[i].v
  })
  gk.dollarDelta = gk.delta * S
  const pnl = mv - cost - p.comm
  const basis = Math.abs(cost) || (isFinite(maxLoss) ? maxLoss : 0)
  return { p, tk: p.tk, strategy: strategyOf(p), S, cost, mv, pnl, pnlPct: basis ? pnl / basis : null, today: mv - yday, dte, maxLoss, maxProfit, atRisk: isFinite(maxLoss) ? Math.max(maxLoss, 0) : Math.abs(mv), greeks: gk, marks }
}
export const realized = (p: Position) => sum(p.legs.map((l) => units(l) * ((l.exit ?? 0) - l.price))) - p.comm

export function summarize(pf: Portfolio, mkt?: Mkt) {
  const open = pf.positions.filter((p) => !p.closed)
  const closed = pf.positions.filter((p) => p.closed)
  const vals = open.map((p) => value(p, mkt))
  const done = pf.realized ?? sum(closed.map(realized))
  const cash = pf.cash ?? pf.start - sum(open.map((p) => sum(p.legs.map((l) => units(l) * l.price)) + p.comm)) + done
  const mv = sum(vals.map((v) => v.mv))
  const nlv = cash + mv
  const g = { delta: 0, gamma: 0, theta: 0, vega: 0, dollarDelta: 0, bwd: 0 }
  for (const v of vals) {
    g.theta += v.greeks.theta
    g.vega += v.greeks.vega
    g.dollarDelta += v.greeks.dollarDelta
    g.bwd += v.greeks.dollarDelta * (BETA[v.tk] ?? 1)
  }
  const spy = getTicker('SPY')!.S
  const group = (key: (v: Val) => string) => {
    const m = new Map<string, { key: string; v: number; ids: string[] }>()
    for (const v of vals) {
      const k = key(v)
      const o = m.get(k) ?? { key: k, v: 0, ids: [] }
      o.v += v.atRisk
      o.ids.push(v.p.id)
      m.set(k, o)
    }
    return [...m.values()].sort((a, b) => b.v - a.v)
  }
  return {
    pf,
    vals,
    open,
    closed,
    cash,
    mv,
    nlv,
    unrealized: sum(vals.map((v) => v.pnl)),
    realized: done,
    today: sum(vals.map((v) => v.today)),
    greeks: { ...g, spyShares: g.bwd / spy },
    byTicker: group((v) => v.tk),
    byStrategy: group((v) => v.strategy),
    bySector: group((v) => SECTOR[v.tk] ?? 'other'),
  }
}
export type Summary = ReturnType<typeof summarize>

/* ── stress: every contract re-priced at new price / IV / time ── */
export type Scenario = { mkt: number; ivPts?: number; days?: number; corr?: 'beta' | 'one'; perTicker?: Record<string, number> }
export function stress(s: Summary, sc: Scenario) {
  const rows: { id: string; tk: string; strategy: string; move: number; pnl: number }[] = []
  let tot = 0
  for (const v of s.vals) {
    const b = BETA[v.tk] ?? 1
    const mv = sc.perTicker?.[v.tk] ?? (sc.corr === 'one' ? sc.mkt : sc.mkt * b)
    const S0 = v.S
    const S1 = Math.max(0.01, S0 * (1 + mv))
    let now = 0
    let then = 0
    v.p.legs.forEach((l, i) => {
      const u = units(l)
      if (l.type === 'S') {
        now += u * S0
        then += u * S1
        return
      }
      const iv0 = v.marks[i].iv || 0.3
      const iv1 = Math.max(0.01, iv0 + (sc.ivPts ?? 0) / 100)
      const d0 = dteOf(l.exp)
      const T0 = Math.max(d0, 0) / 365
      const T1 = Math.max(d0 - (sc.days ?? 0), 0) / 365
      now += u * price(l.type, S0, l.K, T0, iv0, r, isAmerican(v.tk))
      then += u * price(l.type, S1, l.K, T1, iv1, r, isAmerican(v.tk))
    })
    const pnl = then - now
    tot += pnl
    rows.push({ id: v.p.id, tk: v.tk, strategy: v.strategy, move: mv, pnl })
  }
  rows.sort((a, b) => a.pnl - b.pnl)
  return { pnl: tot, equity: s.nlv + tot, pct: s.nlv > 0 ? tot / s.nlv : 0, rows }
}
export const PRESETS: { id: string; sc: Scenario }[] = [
  { id: 'c10', sc: { mkt: -0.1, ivPts: 8 } },
  { id: 'c20', sc: { mkt: -0.2, ivPts: 15 } },
  { id: 'c30', sc: { mkt: -0.3, ivPts: 25 } },
  { id: 'r10', sc: { mkt: 0.1, ivPts: -3 } },
  { id: 'r20', sc: { mkt: 0.2, ivPts: -5 } },
  { id: 'ivUp', sc: { mkt: 0, ivPts: 15 } },
  { id: 'ivDown', sc: { mkt: 0, ivPts: -15 } },
  { id: 'd7', sc: { mkt: 0, days: 7 } },
  { id: 'd30', sc: { mkt: 0, days: 30 } },
]
export const MOVES = [-0.3, -0.25, -0.2, -0.15, -0.1, -0.05, 0, 0.05, 0.1, 0.15, 0.2]
export const stressCurve = (s: Summary, base: Scenario = { mkt: 0 }) => MOVES.map((m) => ({ m, pnl: stress(s, { ...base, mkt: m }).pnl }))

/* ── attention list: what needs a look today ── */
export type Flag = { k: 'expiring' | 'profit' | 'loss' | 'earnings' | 'assign'; id: string; tk: string; strategy: string; p: Record<string, string | number> }
export function attention(s: Summary): Flag[] {
  const out: Flag[] = []
  for (const v of s.vals) {
    const base = { id: v.p.id, tk: v.tk, strategy: v.strategy }
    if (v.dte != null && v.dte <= 7) out.push({ ...base, k: 'expiring', p: { d: v.dte } })
    if (isFinite(v.maxProfit) && v.maxProfit > 0 && v.pnl >= v.maxProfit * 0.5) out.push({ ...base, k: 'profit', p: { p: Math.round((v.pnl / v.maxProfit) * 100) } })
    if (isFinite(v.maxLoss) && v.maxLoss > 0 && -v.pnl >= v.maxLoss * 0.5) out.push({ ...base, k: 'loss', p: { p: Math.round((-v.pnl / v.maxLoss) * 100) } })
    const e = EARNINGS.find((x) => x.tk === v.tk)
    const last = v.p.legs.filter((l) => l.type !== 'S').map((l) => l.exp).sort().pop()
    if (e && e.date >= todayStr && (!last || e.date <= last) && daysBetween(todayStr, e.date) <= 30) out.push({ ...base, k: 'earnings', p: { d: e.date } })
    const itm = v.p.legs.filter((l) => l.type !== 'S' && l.side < 0 && (l.type === 'C' ? v.S > l.K : v.S < l.K))
    if (itm.length) out.push({ ...base, k: 'assign', p: { n: itm.length } })
  }
  const order = { expiring: 0, assign: 1, loss: 2, earnings: 3, profit: 4 }
  return out.sort((a, b) => order[a.k] - order[b.k])
}

/* ── risk score: explainable, 0–100 ── */
export type RiskItem = { id: string; score: number | null; p: Record<string, string | number>; ids: string[]; impact: number | null }
const W: Record<string, number> = { conc: 12, sector: 8, theta: 8, gamma: 10, vol: 10, exp: 10, earn: 8, assign: 6, margin: 8, liq: 8 }
export const level = (x: number) => (x < 25 ? 'low' : x < 50 ? 'medium' : x < 75 ? 'high' : 'veryHigh')
export function risk(s: Summary) {
  const items: RiskItem[] = []
  const vals = s.vals
  const nlv = s.nlv
  if (!vals.length) return { score: 0, items }
  const gross = sum(vals.map((v) => v.atRisk)) || 1
  const top = s.byTicker[0]
  items.push({ id: 'conc', score: lin(top.v / gross, 0.2, 0.6), p: { tk: top.key, p: Math.round((top.v / gross) * 100) }, ids: top.ids, impact: stress(s, { mkt: 0, perTicker: { [top.key]: -0.1 } }).pnl })
  const sec = s.bySector.filter((x) => x.key !== 'index')
  const sv = sum(s.bySector.map((x) => x.v)) || 1
  if (sec.length) items.push({ id: 'sector', score: lin(sec[0].v / sv, 0.35, 0.8), p: { s: sec[0].key, p: Math.round((sec[0].v / sv) * 100) }, ids: sec[0].ids, impact: null })
  const th = s.greeks.theta
  items.push({ id: 'theta', score: th < 0 && nlv > 0 ? lin(-th / nlv, 0.001, 0.005) : 0, p: { v: Math.round(Math.abs(th)), sign: th < 0 ? 'neg' : 'pos' }, ids: vals.filter((v) => v.greeks.theta < 0).map((v) => v.p.id), impact: th * 7 })
  const gm = stress(s, { mkt: -0.05, corr: 'one' }).pnl
  const gp = stress(s, { mkt: 0.05, corr: 'one' }).pnl
  const dd5 = s.greeks.dollarDelta * 0.05
  const gammaHit = Math.max(0, -Math.min(gm + dd5, gp - dd5))
  items.push({ id: 'gamma', score: nlv > 0 ? lin(gammaHit / nlv, 0.01, 0.05) : 0, p: { v: Math.round(Math.min(gm, gp)) }, ids: vals.filter((v) => v.greeks.gamma < 0).map((v) => v.p.id), impact: Math.min(gm, gp) })
  const vw = Math.min(stress(s, { mkt: 0, ivPts: 10 }).pnl, stress(s, { mkt: 0, ivPts: -10 }).pnl)
  items.push({ id: 'vol', score: nlv > 0 ? lin(-vw / nlv, 0.02, 0.1) : 0, p: { v: Math.round(vw) }, ids: vals.filter((v) => Math.abs(v.greeks.vega) > 1).map((v) => v.p.id), impact: vw })
  const near = vals.filter((v) => v.dte != null && v.dte <= 7)
  const live = (v: Val) => Math.abs(v.greeks.dollarDelta) + Math.abs(v.mv)
  const liveTot = sum(vals.map(live)) || 1
  items.push({ id: 'exp', score: lin(sum(near.map((v) => live(v) * (v.dte! <= 2 ? 2 : 1))) / liveTot, 0, 0.5), p: { n: near.length }, ids: near.map((v) => v.p.id), impact: null })
  const flags = attention(s)
  const ev = flags.filter((f) => f.k === 'earnings')
  items.push({ id: 'earn', score: lin(sum(ev.map((f) => vals.find((v) => v.p.id === f.id)!.atRisk)) / gross, 0, 0.5), p: { n: ev.length, list: ev.map((f) => f.tk).join(', ') }, ids: ev.map((f) => f.id), impact: null })
  const as = flags.filter((f) => f.k === 'assign')
  items.push({ id: 'assign', score: as.length ? Math.min(100, 30 * as.length + (as.some((f) => (vals.find((v) => v.p.id === f.id)!.dte ?? 99) <= 5) ? 40 : 0)) : 0, p: { n: as.length }, ids: as.map((f) => f.id), impact: null })
  const unl = vals.filter((v) => !isFinite(v.maxLoss))
  const nakedPuts = vals.filter((v) => v.p.legs.some((l) => l.type === 'P' && l.side < 0) && !v.p.legs.some((l) => l.type === 'P' && l.side > 0))
  items.push({ id: 'margin', score: Math.min(100, (unl.length ? 40 + 20 * unl.length : 0) + nakedPuts.length * 15), p: { u: unl.length, n: nakedPuts.length }, ids: [...unl, ...nakedPuts].map((v) => v.p.id), impact: null })
  const sp = vals.flatMap((v) => v.marks.filter((m) => m.spread != null).map((m) => m.spread!))
  if (sp.length) items.push({ id: 'liq', score: lin(sum(sp) / sp.length, 0.05, 0.25), p: { p: ((sum(sp) / sp.length) * 100).toFixed(1) }, ids: [], impact: null })
  const known = items.filter((i) => i.score != null)
  const tw = sum(known.map((i) => W[i.id]))
  const wavg = tw ? sum(known.map((i) => i.score! * W[i.id])) / tw : 0
  const topScore = Math.max(0, ...known.map((i) => i.score!))
  items.forEach((i) => (i.score = i.score == null ? null : Math.round(i.score)))
  return { score: Math.round(0.6 * wavg + 0.4 * topScore), items: items.sort((a, b) => (b.score ?? -1) - (a.score ?? -1)) }
}

/* ── hedge finder: SPY puts, put spreads, collars ── */
export type Hedge = { kind: 'put' | 'spread' | 'collar'; exp: string; n: number; legs: { type: 'C' | 'P'; side: 1 | -1; K: number; px: number; iv: number }[]; cost: number; protection: number; meets: boolean; remaining: number }
export function hedge(s: Summary, decline: number, target: number, days: number) {
  const spy = getTicker('SPY')!
  const S = spy.S
  const exp = (EXPIRIES.find((e) => e.dte >= days + 14) ?? EXPIRIES[EXPIRIES.length - 1]).date
  const T = Math.max(1, dteOf(exp)) / 365
  const h = Math.min(days, T * 365 - 1) / 365
  const base = stress(s, { mkt: -decline, ivPts: 10, days: Math.round(h * 365) }).pnl
  const need = Math.max(0, -base * target)
  const ks = strikes(S)
  const q = (type: 'C' | 'P', K: number) => quote(spy, type, K, dteOf(exp))!
  const S1 = S * (1 - decline)
  const val = (type: 'C' | 'P', K: number, iv: number) => price(type, S1, K, Math.max(0, T - h), Math.max(0.05, iv + 0.1), r, false)
  const out: Hedge[] = []
  const mk = (kind: Hedge['kind'], legs: Hedge['legs']) => {
    const per = sum(legs.map((l) => 100 * l.side * (val(l.type, l.K, l.iv) - l.px)))
    if (per <= 0) return
    const n = Math.max(1, Math.ceil(need / per))
    const cost = n * 100 * sum(legs.map((l) => l.side * l.px))
    out.push({ kind, exp, n, legs, cost, protection: n * per, meets: n * per >= need * 0.98, remaining: base + n * per })
  }
  const puts = ks.filter((k) => k < S * 1.02 && k >= S * (1 - decline * 0.6)).sort((a, b) => b - a)
  for (const K of puts) {
    const p = q('P', K)
    if (!(p.ask >= 0.05)) continue
    const P = { type: 'P' as const, side: 1 as const, K, px: p.ask, iv: p.iv / 100 }
    mk('put', [P])
    const lowK = puts.find((k) => k <= K - S * 0.05)
    if (lowK) {
      const lq = q('P', lowK)
      if (lq.bid > 0) mk('spread', [P, { type: 'P', side: -1, K: lowK, px: lq.bid, iv: lq.iv / 100 }])
    }
    const cK = ks.find((k) => k >= S * 1.03)
    if (cK) {
      const cq = q('C', cK)
      if (cq.bid > 0) mk('collar', [P, { type: 'C', side: -1, K: cK, px: cq.bid, iv: cq.iv / 100 }])
    }
  }
  const best: Partial<Record<Hedge['kind'], Hedge>> = {}
  const better = (x: Hedge, y: Hedge) => (x.meets !== y.meets ? x.meets : x.meets ? x.cost < y.cost : x.protection > y.protection)
  for (const x of out) if (!best[x.kind] || better(x, best[x.kind]!)) best[x.kind] = x
  // fixed teaching order (simplest first), never ranked by price: ranking would read as a recommendation
  const ORDER = { put: 0, spread: 1, collar: 2 } as const
  const list = Object.values(best).sort((a, b) => ORDER[a.kind] - ORDER[b.kind])
  return { base, need, exp, S, list }
}
export function hedgeCurve(hd: Hedge, S: number, days: number) {
  const T = Math.max(0, dteOf(hd.exp) - days) / 365
  return MOVES.map((m) => ({ m, pnl: sum(hd.legs.map((l) => l.side * hd.n * 100 * (bs(l.type, S * (1 + m), l.K, T, Math.max(0.05, l.iv + (m < 0 ? -m * 0.5 : 0)), r).p - l.px))) }))
}

/* ── journal ── */
export function journal(pf: Portfolio) {
  const done = pf.positions.filter((p) => p.closed).map((p) => ({ p, pnl: realized(p), strategy: strategyOf(p), hold: daysBetween(p.opened, p.closed!) })).sort((a, b) => a.p.closed!.localeCompare(b.p.closed!))
  const W2 = done.filter((x) => x.pnl > 0)
  const L = done.filter((x) => x.pnl <= 0)
  const gw = sum(W2.map((x) => x.pnl))
  const gl = -sum(L.map((x) => x.pnl))
  const monthly: Record<string, number> = {}
  const bys = new Map<string, { strategy: string; n: number; wins: number; pnl: number }>()
  for (const x of done) {
    const m = x.p.closed!.slice(0, 7)
    monthly[m] = (monthly[m] ?? 0) + x.pnl
    const o = bys.get(x.strategy) ?? { strategy: x.strategy, n: 0, wins: 0, pnl: 0 }
    o.n++
    o.pnl += x.pnl
    if (x.pnl > 0) o.wins++
    bys.set(x.strategy, o)
  }
  return {
    done: done.slice().reverse(),
    n: done.length,
    winRate: done.length ? W2.length / done.length : null,
    pf: gl > 0 ? gw / gl : gw > 0 ? Infinity : null,
    avgWin: W2.length ? gw / W2.length : null,
    avgLoss: L.length ? -gl / L.length : null,
    avgHold: done.length ? sum(done.map((x) => x.hold)) / done.length : null,
    net: gw - gl,
    monthly: Object.entries(monthly).sort(([a], [b]) => a.localeCompare(b)),
    byStrategy: [...bys.values()].sort((a, b) => b.pnl - a.pnl),
  }
}
