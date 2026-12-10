/* Institutions (13F), mock: fictional funds and their quarter-end positions, shaped like the client's
   inst-core.js rows (units, change, share of the company, share of the fund's portfolio, average price,
   eight quarters of history). Rules kept from the client: 13F shows the position at quarter end and is
   filed up to 45 days later; "new" only when the earlier quarter was a confirmed zero; "sold out" only
   when the current report shows zero; a fund that has not filed yet is "not reported", never "sold out".
   Fund names are invented. Prices come from the same seeded history as the Risk page. */
import { TICKERS, TODAY } from '../../lib/market'
import { periods, COMPANIES } from '../financials/data'
import { riskData } from '../risk/data'

export type Kind = 'hedge' | 'advisor' | 'broker' | 'private' | 'pension'
export const KINDS: Kind[] = ['hedge', 'advisor', 'broker', 'private', 'pension']
export type Status = 'new' | 'added' | 'reduced' | 'unchanged' | 'closed' | 'unknown'
export const STATUSES: Status[] = ['new', 'added', 'reduced', 'unchanged', 'closed', 'unknown']
export const STOCKS = TICKERS.filter((t) => t.tk !== 'SPX').map((t) => t.tk)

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
const iso = (t: number) => new Date(t).toISOString().slice(0, 10)
const addDays = (d: string, n: number) => iso(Date.parse(d + 'T00:00:00Z') + n * 864e5)
const TODAY_STR = iso(TODAY.getTime())

/* ── quarters ── */
const qEnd = (y: number, q: number) => `${y}-${['03-31', '06-30', '09-30', '12-31'][q - 1]}`
const prevQ = (d: string) => {
  const y = +d.slice(0, 4)
  const q = Math.ceil(+d.slice(5, 7) / 3)
  return q === 1 ? qEnd(y - 1, 4) : qEnd(y, q - 1)
}
/** the newest quarter whose 45-day filing deadline has passed */
export const LATEST = (() => {
  let q = qEnd(TODAY.getUTCFullYear(), 4)
  while (q >= TODAY_STR || addDays(q, 45) > TODAY_STR) q = prevQ(q)
  return q
})()
const NQ = 12
/** oldest → newest */
export const QUARTERS: string[] = (() => {
  const out = [LATEST]
  while (out.length < NQ) out.unshift(prevQ(out[0]))
  return out
})()
export const SHOWN = QUARTERS.slice(-8)
export const qLabel = (d: string) => `Q${Math.ceil(+d.slice(5, 7) / 3)} ${d.slice(0, 4)}`
export const deadline = (q: string) => addDays(q, 45)

/* ── invented funds ── */
const A = ['Northgate', 'Silver Pine', 'Harbor Lane', 'Blue Ridge', 'Old Mill', 'Cedar Point', 'Ironwood', 'Westbrook', 'Granite Bay', 'Lakeshore', 'Redstone', 'Summit Arc', 'Clearwater', 'Maple Row', 'Stonebridge', 'Falcon Crest', 'Brightwater', 'High Meadow', 'Copper Hill', 'Eastfield', 'Kingsway', 'Larkspur', 'Morningside', 'Oakhaven', 'Pinecrest', 'Quarry Lane', 'Riverbend', 'Sandpiper', 'Tidewater', 'Upland', 'Vantage Peak', 'Wildflower', 'Yellowstone', 'Ashford', 'Birchwood', 'Coral Gate', 'Driftwood', 'Elm Street', 'Foxglove', 'Glenmore', 'Hawthorne', 'Juniper', 'Keystone', 'Lighthouse', 'Moonstone', 'Nightingale', 'Orchard', 'Pebble Creek', 'Ravenwood', 'Seabright', 'Thornbury', 'Union Square', 'Valley Forge', 'Windmill', 'Aspen Grove', 'Bramble', 'Canyon', 'Dovetail', 'Evergreen', 'Fairhaven']
const SUF: Record<Kind, string[]> = {
  hedge: ['Capital', 'Partners', 'Capital Management', 'Opportunity Fund', 'Global Macro'],
  advisor: ['Wealth Advisors', 'Asset Management', 'Financial Group', 'Investment Counsel', 'Advisors'],
  broker: ['Securities', 'Brokerage', 'Markets'],
  private: ['Family Office', 'Holdings', 'Private Capital'],
  pension: ['Retirement Fund', 'Pension Trust', 'Endowment'],
}
const GIANTS = ['Meridian Index Partners', 'Atlas Street Advisors', 'Fidelis Global Investors', 'Crown State Trust', 'Polaris Capital Group']
export type Fund = { id: string; name: string; kind: Kind; known: boolean; size: number /* equity portfolio, $ */; giant: boolean }
export const FUNDS: Fund[] = (() => {
  const r = rng(hash('funds-v2'))
  const out: Fund[] = GIANTS.map((n, i) => ({ id: 'g' + i, name: n, kind: 'advisor' as Kind, known: true, size: (4.5 - i * 0.7) * 1e12, giant: true }))
  const used = new Set<string>()
  for (let i = 0; out.length < 320; i++) {
    const roll = r()
    const kind: Kind = roll < 0.3 ? 'hedge' : roll < 0.72 ? 'advisor' : roll < 0.8 ? 'broker' : roll < 0.93 ? 'private' : 'pension'
    const name = `${A[Math.floor(r() * A.length)]} ${SUF[kind][Math.floor(r() * SUF[kind].length)]}`
    if (used.has(name)) continue
    used.add(name)
    out.push({ id: 'f' + i, name, kind, known: kind === 'hedge' && r() < 0.12, size: Math.exp(19 + r() * 7.5), giant: false })
  }
  return out
})()

/* ── prices at quarter end (from the Risk page's history) ── */
function priceAt(tk: string, q: string) {
  const d = riskData(tk, tk === 'SPY' ? 'QQQ' : 'SPY')
  let best = d.a[0]
  for (let i = 0; i < d.dates.length && d.dates[i] <= q; i++) best = d.a[i]
  return best
}
function sharesOut(tk: string) {
  if (COMPANIES.includes(tk)) {
    const q = periods(tk, 'Q')
    return q[q.length - 1].bal.shares
  }
  return tk === 'SPY' ? 9.2e8 : 6.4e8
}

/* ── holdings per stock ── */
export type Holder = { fund: Fund; units: number[] /* per QUARTERS */; filed: (string | null)[]; avg: number[] }
const HOLD = new Map<string, Holder[]>()
function holders(tk: string): Holder[] {
  const hit = HOLD.get(tk)
  if (hit) return hit
  const r = rng(hash(tk + ':13f'))
  const so = sharesOut(tk)
  const pop = tk === 'AAPL' || tk === 'MSFT' || tk === 'NVDA' || tk === 'AMZN' ? 1 : tk === 'META' || tk === 'SPY' || tk === 'QQQ' || tk === 'TSLA' ? 0.8 : 0.55
  const px = QUARTERS.map((q) => priceAt(tk, q))
  const out: Holder[] = []
  for (const f of FUNDS) {
    if (!f.giant && r() > pop * 0.8) continue
    // starting stake: giants hold index-sized slices, others a few millionths to a few tenths of a percent
    const stake = f.giant ? [0.085, 0.066, 0.041, 0.032, 0.022][+f.id.slice(1)] * (0.9 + r() * 0.2) : Math.exp(-11.3 + r() * 6.3) * (f.kind === 'hedge' ? 2.5 : 1)
    let u = Math.round(so * stake)
    const units: number[] = []
    // some funds arrive during the window, a few leave
    const enter = !f.giant && r() < 0.22 ? Math.floor(r() * NQ) : 0
    const leave = !f.giant && r() < 0.07 ? enter + 1 + Math.floor(r() * (NQ - enter)) : NQ + 1
    for (let i = 0; i < NQ; i++) {
      if (i < enter || i >= leave) {
        units.push(0)
        continue
      }
      if (i > enter) {
        const roll = r()
        const step = f.giant ? 0.015 : f.kind === 'hedge' ? 0.45 : 0.18
        if (roll < 0.28) u = Math.round(u * (1 + r() * step))
        else if (roll < 0.52) u = Math.round(u * (1 - r() * step * 0.8))
        else if (roll < 0.6 && !f.giant) u = u // explicitly unchanged
        else u = Math.round(u * (1 + (r() - 0.45) * step * 0.2))
      }
      units.push(Math.max(1, u))
    }
    if (units.every((x) => x === 0)) continue
    // filing dates: most within the window, a few late filers have not reported the newest quarter yet
    const late = !f.giant && r() < 0.03
    const filed = QUARTERS.map((q, i) => (late && i === NQ - 1 ? null : addDays(q, 18 + Math.floor(r() * 27))))
    // average cost: running weighted average of quarter-end prices while adding
    const avg: number[] = []
    let cost = 0
    let held = 0
    units.forEach((x, i) => {
      const d = x - held
      if (d > 0) cost += d * px[i] * (0.97 + r() * 0.06)
      else if (held > 0) cost *= x / held
      held = x
      avg.push(x > 0 ? cost / x : 0)
    })
    out.push({ fund: f, units, filed, avg })
  }
  HOLD.set(tk, out)
  return out
}

export type Row = {
  id: string; name: string; kind: Kind; known: boolean
  units: number | null; prev: number | null; chg: number | null; pct: number | null; status: Status
  outPct: number | null; pfPct: number | null; avg: number | null; value: number | null; filed: string | null
  hist: (number | null)[] // SHOWN quarters
}
export function rows(tk: string, q: string): Row[] {
  const i = QUARTERS.indexOf(q)
  const so = sharesOut(tk)
  const p = priceAt(tk, q)
  const out: Row[] = []
  for (const h of holders(tk)) {
    const prev = i > 0 ? h.units[i - 1] : null
    const filedNow = h.filed[i]
    const cur = h.units[i]
    if (!cur && !prev) continue
    if (filedNow == null) {
      out.push({ id: h.fund.id, name: h.fund.name, kind: h.fund.kind, known: h.fund.known, units: null, prev, chg: null, pct: null, status: 'unknown', outPct: null, pfPct: null, avg: null, value: null, filed: null, hist: histOf(h, i) })
      continue
    }
    const chg = prev == null ? null : cur - prev
    const status: Status = cur === 0 ? 'closed' : prev === 0 ? 'new' : chg == null ? 'unknown' : chg > 0 ? 'added' : chg < 0 ? 'reduced' : 'unchanged'
    const value = cur * p
    out.push({
      id: h.fund.id, name: h.fund.name, kind: h.fund.kind, known: h.fund.known,
      units: cur, prev, chg, pct: prev ? (chg ?? 0) / prev : null, status,
      outPct: cur / so, pfPct: value / h.fund.size, avg: cur ? h.avg[i] : null, value, filed: filedNow, hist: histOf(h, i),
    })
  }
  return out
}
const histOf = (h: Holder, i: number) => QUARTERS.slice(0, i + 1).slice(-8).map((_, k, arr) => {
  const j = i - (arr.length - 1 - k)
  return h.filed[j] == null ? null : h.units[j]
})

export type Sort = 'units' | 'pct' | 'outPct' | 'pfPct' | 'avg' | 'name'
export type Query = { kind: Kind | 'all' | 'known'; status: Status | 'all'; q: string; sort: Sort; dir: 'asc' | 'desc' }
export const Q_DEFAULT: Query = { kind: 'all', status: 'all', q: '', sort: 'units', dir: 'desc' }
export function query(all: Row[], f: Query) {
  const s = f.q.trim().toLowerCase()
  const base = all.filter((r) => (f.kind === 'all' || (f.kind === 'known' ? r.known : r.kind === f.kind)) && (!s || r.name.toLowerCase().includes(s)))
  const counts = Object.fromEntries(['all', ...STATUSES].map((k) => [k, k === 'all' ? base.length : base.filter((r) => r.status === k).length])) as Record<Status | 'all', number>
  const list = f.status === 'all' ? base : base.filter((r) => r.status === f.status)
  const sg = f.dir === 'asc' ? 1 : -1
  list.sort((a, b) => {
    const x = a[f.sort]
    const y = b[f.sort]
    if (x == null && y == null) return a.name.localeCompare(b.name)
    if (x == null) return 1
    if (y == null) return -1
    const c = typeof x === 'string' ? x.localeCompare(y as string) : (x as number) - (y as number)
    return c ? c * sg : a.name.localeCompare(b.name)
  })
  return { list, counts }
}

/* ── summary across all funds ── */
export type Summary = {
  q: string; holders: number; holdersPrev: number; instPct: number; top: { name: string; pct: number }[]; otherPct: number
  byQ: { q: string; holders: number; hfBuy: number; hfSell: number; price: number }[]
  filedFrom: string; filedTo: string; notYet: number
}
export function summary(tk: string, q: string): Summary {
  const i = QUARTERS.indexOf(q)
  const H = holders(tk)
  const so = sharesOut(tk)
  const at = (j: number) => H.filter((h) => h.units[j] > 0)
  const byQ = QUARTERS.map((qq, j) => {
    let hfBuy = 0
    let hfSell = 0
    if (j > 0)
      for (const h of H) {
        if (h.fund.kind !== 'hedge') continue
        const d = h.units[j] - h.units[j - 1]
        if (d > 0) hfBuy += d
        else hfSell -= d
      }
    return { q: qq, holders: at(j).length, hfBuy, hfSell, price: priceAt(tk, qq) }
  }).slice(0, i + 1).slice(-8)
  const now = at(i)
  const total = now.reduce((s, h) => s + h.units[i], 0)
  const top = [...now].sort((a, b) => b.units[i] - a.units[i]).slice(0, 5).map((h) => ({ name: h.fund.name, pct: h.units[i] / so }))
  const instPct = Math.min(0.92, total / so)
  const dates = H.map((h) => h.filed[i]).filter((x): x is string => !!x).sort()
  return {
    q, holders: now.length, holdersPrev: i > 0 ? at(i - 1).length : now.length, instPct, top,
    otherPct: Math.max(0, instPct - top.reduce((s, x) => s + x.pct, 0)), byQ,
    filedFrom: dates[0], filedTo: dates[dates.length - 1], notYet: H.filter((h) => h.filed[i] == null).length,
  }
}

export function compactN(v: number) {
  const a = Math.abs(v)
  const s = v < 0 ? '−' : ''
  return a >= 1e9 ? `${s}${(a / 1e9).toFixed(2)}B` : a >= 1e6 ? `${s}${(a / 1e6).toFixed(1)}M` : a >= 1e3 ? `${s}${(a / 1e3).toFixed(0)}K` : `${s}${Math.round(a)}`
}
export const fullN = (v: number) => Math.round(v).toLocaleString('en-US')
