/* Sample data for the option scanners. Seeded, so the same list shows every time.
   The real version reads the server feeds (most traded contracts, big option trades, dark pool prints, insider buys). */
import { EXPIRIES, TICKERS, quote, roundK, strikeStep, type Ticker } from '../../lib/market'
import type { OptType } from '../../lib/engine'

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

export type Kind = 'stock' | 'etf' | 'index'
export const kindOf = (tk: string): Kind => (tk === 'SPX' ? 'index' : tk === 'SPY' || tk === 'QQQ' ? 'etf' : 'stock')

/** how busy each name is: busy names trade far more contracts */
const BUZZ: Record<string, number> = { SPY: 10, QQQ: 6, SPX: 3, TSLA: 8, NVDA: 8, AAPL: 6, AMZN: 4, META: 4, AMD: 4, MSFT: 3, MU: 3, ORCL: 2.5, ADBE: 2, COST: 1.5 }
const buzz = (tk: string) => BUZZ[tk] ?? 1

/* ── most traded contracts ── */
export type Contract = {
  id: string
  tk: string
  kind: Kind
  type: OptType
  K: number
  exp: string
  dte: number
  vol: number
  oi: number
  last: number
  avg: number
  iv: number
  /** money traded today: average price × contracts × 100 */
  prem: number
}

let contracts: Contract[] | null = null
export function allContracts(): Contract[] {
  if (contracts) return contracts
  const out: Contract[] = []
  const exps = EXPIRIES.filter((e) => e.dte <= 200)
  for (const t of TICKERS) {
    const r = rng(hash('sc' + t.tk))
    const n = Math.round(14 + buzz(t.tk) * 5)
    const seen = new Set<string>()
    for (let i = 0; i < n * 2 && seen.size < n; i++) {
      // most trading is in near dates and near strikes
      const e = exps[Math.min(exps.length - 1, Math.floor(Math.pow(r(), 2.2) * exps.length))]
      const type: OptType = r() < 0.58 ? 'C' : 'P'
      const step = strikeStep(t.S) * (t.S > 1000 ? 5 : 1)
      const away = (r() - 0.5) * 0.24 + (type === 'C' ? 0.02 : -0.02)
      const K = roundK(t.S * (1 + away), step)
      const id = `${t.tk}-${type}-${K}-${e.date}`
      if (seen.has(id)) continue
      seen.add(id)
      const q = quote(t, type, K, e.dte)
      if (!q || q.mid < 0.05) continue
      const near = Math.exp(-Math.abs(away) * 14) * Math.exp(-e.dte / 70)
      const vol = Math.round((300 + 9000 * near * buzz(t.tk)) * (0.4 + r() * 1.6) * Math.min(1, Math.sqrt(200 / t.S)))
      const oi = Math.round(vol * (0.25 + r() * 3.2) + 200 * r())
      const avg = +(q.mid * (0.94 + r() * 0.1)).toFixed(2)
      out.push({ id, tk: t.tk, kind: kindOf(t.tk), type, K, exp: e.date, dte: e.dte, vol, oi, last: +q.mid.toFixed(2), avg, iv: q.iv, prem: avg * vol * 100 })
    }
  }
  contracts = out
  return out
}

export type ExpBand = 'any' | 'w1' | 'm1' | 'm3' | 'long'
export type ScFilter = { tk: string; type: 'all' | OptType; exp: ExpBand; minVol: number; minPrem: number; stocksOnly: boolean; unusual: boolean }
export const SC_DEFAULT: ScFilter = { tk: '', type: 'all', exp: 'any', minVol: 500, minPrem: 100_000, stocksOnly: false, unusual: false }
export type SortKey = 'prem' | 'vol' | 'oi' | 'ratio' | 'dte' | 'iv' | 'tk'

const inBand = (dte: number, b: ExpBand) => (b === 'w1' ? dte <= 7 : b === 'm1' ? dte <= 30 : b === 'm3' ? dte > 30 && dte <= 90 : b === 'long' ? dte > 90 : true)
/** more contracts traded today than were open before: likely new positions */
export const isUnusual = (c: Contract) => c.vol > c.oi

export function scan(f: ScFilter, sort: SortKey, dir: 'asc' | 'desc'): Contract[] {
  const rows = allContracts().filter(
    (c) =>
      (!f.tk || c.tk === f.tk) &&
      (f.type === 'all' || c.type === f.type) &&
      inBand(c.dte, f.exp) &&
      c.vol >= f.minVol &&
      c.prem >= f.minPrem &&
      (!f.stocksOnly || c.kind === 'stock') &&
      (!f.unusual || isUnusual(c)),
  )
  const val = (c: Contract) => (sort === 'ratio' ? c.vol / Math.max(1, c.oi) : sort === 'tk' ? 0 : c[sort])
  const k = dir === 'asc' ? 1 : -1
  return rows.sort((a, b) => (sort === 'tk' ? a.tk.localeCompare(b.tk) || a.K - b.K : val(a) - val(b)) * k || b.prem - a.prem)
}

/* ── big money: option trades, dark pool prints, insider buys ── */
export type Source = 'flow' | 'dp' | 'ins'
export const SOURCES: Source[] = ['flow', 'dp', 'ins']
export type FlowEv = { type: OptType; K: number; exp: string; dte: number; size: number; price: number; prem: number; side: 'ask' | 'bid' | 'mid'; sweep: boolean; multi: boolean; t: string }
export type DpEv = { size: number; price: number; value: number; t: string }
export type InsEv = { role: 'ceo' | 'cfo' | 'dir' | 'own'; shares: number; price: number; value: number; tx: string; filed: string }
export type Events = { flow: FlowEv[]; dp: DpEv[]; ins: InsEv[] }

const time = (r: () => number) => {
  const m = 9 * 60 + 31 + Math.floor(r() * 389) // 09:31 – 16:00 New York
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}
const dayBack = (n: number) => {
  const d = new Date('2026-12-10T12:00:00Z')
  d.setUTCDate(d.getUTCDate() - n)
  if (d.getUTCDay() === 0) d.setUTCDate(d.getUTCDate() - 2)
  if (d.getUTCDay() === 6) d.setUTCDate(d.getUTCDate() - 1)
  return d.toISOString().slice(0, 10)
}

let events: Map<string, Events> | null = null
export function allEvents(): Map<string, Events> {
  if (events) return events
  const m = new Map<string, Events>()
  for (const t of TICKERS) m.set(t.tk, make(t))
  events = m
  return m
}
function make(t: Ticker): Events {
  const r = rng(hash('mf' + t.tk))
  const b = buzz(t.tk)
  const exps = EXPIRIES.filter((e) => e.dte <= 120)
  const flow: FlowEv[] = []
  const nf = Math.floor(r() * (2 + b * 1.2))
  for (let i = 0; i < nf; i++) {
    const e = exps[Math.floor(Math.pow(r(), 1.8) * exps.length)]
    const type: OptType = r() < 0.6 ? 'C' : 'P'
    const K = roundK(t.S * (1 + (r() - 0.45) * 0.18 * (type === 'C' ? 1 : -1)), strikeStep(t.S) * (t.S > 1000 ? 5 : 1))
    const q = quote(t, type, K, e.dte)
    if (!q || q.mid < 0.1) continue
    const prem = Math.round((120_000 + Math.pow(r(), 2.4) * 4_800_000) / 1000) * 1000
    const price = +(q.mid * (0.98 + r() * 0.05)).toFixed(2)
    const size = Math.max(10, Math.round(prem / (price * 100)))
    const rs = r()
    flow.push({ type, K, exp: e.date, dte: e.dte, size, price, prem: size * price * 100, side: rs < 0.55 ? 'ask' : rs < 0.85 ? 'bid' : 'mid', sweep: r() < 0.35, multi: r() < 0.18, t: time(r) })
  }
  const dp: DpEv[] = []
  const nd = kindOf(t.tk) === 'index' ? 0 : Math.floor(r() * (1.5 + b * 0.8))
  for (let i = 0; i < nd; i++) {
    const value = Math.round((600_000 + Math.pow(r(), 2.2) * 60_000_000) / 10_000) * 10_000
    const price = +(t.S * (1 + (r() - 0.5) * 0.008)).toFixed(2)
    dp.push({ size: Math.round(value / price), price, value, t: time(r) })
  }
  const ins: InsEv[] = []
  if (kindOf(t.tk) === 'stock' && r() < 0.45) {
    const ni = 1 + Math.floor(r() * 2.2)
    for (let i = 0; i < ni; i++) {
      const ago = 2 + Math.floor(r() * 26)
      const value = Math.round((40_000 + Math.pow(r(), 2) * 2_600_000) / 1000) * 1000
      const price = +(t.S * (0.94 + r() * 0.06)).toFixed(2)
      const roles: InsEv['role'][] = ['dir', 'dir', 'ceo', 'cfo', 'own']
      ins.push({ role: roles[Math.floor(r() * roles.length)], shares: Math.round(value / price), price, value, tx: dayBack(ago + 2), filed: dayBack(ago) })
    }
  }
  return { flow: flow.sort((x, y) => y.prem - x.prem), dp: dp.sort((x, y) => y.value - x.value), ins: ins.sort((x, y) => y.value - x.value) }
}

export type MfFilter = { on: Record<Source, boolean>; flowMin: number; dpMin: number; insMin: number; insDays: number }
export const MF_DEFAULT: MfFilter = { on: { flow: true, dp: true, ins: true }, flowMin: 250_000, dpMin: 1_000_000, insMin: 100_000, insDays: 30 }

export type MfRow = { tk: string; name: string; matches: number; of: number; hit: Source[]; total: number; ev: Events; last: string }

/** each chosen source counts once per stock if it has at least one event over its limit */
export function findMoney(f: MfFilter): MfRow[] {
  const chosen = SOURCES.filter((s) => f.on[s])
  const since = dayBack(f.insDays)
  const out: MfRow[] = []
  for (const t of TICKERS) {
    const all = allEvents().get(t.tk)!
    const ev: Events = {
      flow: f.on.flow ? all.flow.filter((e) => e.prem >= f.flowMin) : [],
      dp: f.on.dp ? all.dp.filter((e) => e.value >= f.dpMin) : [],
      ins: f.on.ins ? all.ins.filter((e) => e.value >= f.insMin && e.filed >= since) : [],
    }
    const hit = chosen.filter((s) => ev[s].length > 0)
    if (!hit.length) continue
    const total = ev.flow.reduce((a, e) => a + e.prem, 0) + ev.dp.reduce((a, e) => a + e.value, 0) + ev.ins.reduce((a, e) => a + e.value, 0)
    const last = [...ev.flow.map((e) => e.t), ...ev.dp.map((e) => e.t)].sort().pop() ?? ''
    out.push({ tk: t.tk, name: t.short ?? t.name, matches: hit.length, of: chosen.length, hit, total, ev, last })
  }
  return out.sort((a, b) => b.matches - a.matches || b.total - a.total)
}

/** $1.2M, $450K, $8,200 */
export function compact(v: number) {
  const a = Math.abs(v)
  const s = a >= 1e9 ? `${(a / 1e9).toFixed(1)}B` : a >= 1e6 ? `${(a / 1e6).toFixed(a >= 1e7 ? 0 : 1)}M` : a >= 1e4 ? `${Math.round(a / 1e3)}K` : Math.round(a).toLocaleString('en-US')
  return `${v < 0 ? '−' : ''}$${s}`
}
export const n0 = (v: number) => Math.round(v).toLocaleString('en-US')
