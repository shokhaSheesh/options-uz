/* Sample traders for the Traders' Journal. Seeded: the same people and trades every time.
   The real version builds each profile from the trader's paper account history on the server. */
import { EXPIRIES, TICKERS, roundK, strikeStep } from '../../lib/market'
import { labelFor, type OLeg } from '../demo/core'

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

export const RULES = { minDays: 7, minClosed: 5 }
export const TODAY = '2026-12-10'
const DAY = 864e5
export const addDays = (d: string, n: number) => new Date(Date.parse(d + 'T12:00:00Z') + n * DAY).toISOString().slice(0, 10)
export const diffDays = (a: string, b: string) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / DAY)

export type Style = 'income' | 'earn' | 'swing' | 'wheel' | 'spreads'
export type Trade = {
  id: string
  tk: string
  label: string
  legs: OLeg[]
  /** net money at the open: positive = paid, negative = received */
  cost: number
  spot: number
  opened: string
  time: string
  closed?: string
  closeTime?: string
  how?: 'closed' | 'expired'
  pnl?: number
  note?: string
}
export type Trader = {
  handle: string
  name: string
  style: Style
  hue: number
  followers: number
  start: number
  since: string
  days: number
  curve: { d: string; v: number }[]
  ret: number
  dd: number
  closed: Trade[]
  open: Trade[]
  winRate: number | null
  pf: number | null
  hold: number
  rank: number | null
}

const PEOPLE: [string, string, Style, number][] = [
  ['dilnoza.options', 'Dilnoza R.', 'income', 30],
  ['sardor_iv', 'Sardor T.', 'earn', 52],
  ['aziz.trades', 'Aziz K.', 'swing', 14],
  ['malika_wheel', 'Malika Y.', 'wheel', 26],
  ['jasur.spreads', 'Jasur M.', 'spreads', 36],
  ['nodira', 'Nodira A.', 'income', 22],
  ['bekzod.calls', 'Bekzod S.', 'swing', 40],
  ['timur_theta', 'Timur N.', 'income', 18],
  ['kamola.fx', 'Kamola D.', 'spreads', 33],
  ['rustam.earn', 'Rustam Q.', 'earn', 28],
  ['ulugbek', 'Ulugʻbek H.', 'wheel', 20],
  ['zarina.opt', 'Zarina B.', 'swing', 24],
  ['otabek.new', 'Otabek F.', 'spreads', 4],
  ['shahzoda', 'Shahzoda E.', 'income', 5],
  ['farrux.trade', 'Farrux I.', 'swing', 3],
]
const HUES = [28, 200, 150, 330, 260, 90, 10, 180, 300, 120, 45, 220, 350, 75, 160]

const STRATS: Record<Style, string[]> = {
  income: ['ironCondor', 'bullPut', 'bearCall', 'ironCondor'],
  earn: ['longStraddle', 'ironCondor', 'longStrangle'],
  swing: ['longCall', 'longPut', 'bullCall', 'longCall'],
  wheel: ['shortPut', 'coveredCall', 'shortPut'],
  spreads: ['bullCall', 'bearPut', 'bullPut', 'bearCall'],
}
const WIN: Record<Style, number> = { income: 0.76, earn: 0.52, swing: 0.44, wheel: 0.8, spreads: 0.58 }
const NAMES = ['AAPL', 'SPY', 'QQQ', 'TSLA', 'NVDA', 'MSFT', 'AMZN', 'META', 'AMD', 'KO', 'COST', 'ORCL', 'MU', 'NKE']
const NOTES = ['plan', 'iv', 'earn', 'trend', 'range', 'cut', 'roll', 'target']

/** legs for a strategy around a spot price; qty in contracts */
function legsFor(id: string, S: number, exp: string, n: number): OLeg[] {
  const st = strikeStep(S)
  const k = (f: number) => roundK(S * f, st)
  const w = Math.max(st, roundK(S * 0.025, st))
  switch (id) {
    case 'ironCondor': return [{ type: 'P', K: k(0.95) - w, exp, qty: n }, { type: 'P', K: k(0.95), exp, qty: -n }, { type: 'C', K: k(1.05), exp, qty: -n }, { type: 'C', K: k(1.05) + w, exp, qty: n }]
    case 'bullPut': return [{ type: 'P', K: k(0.96) - w, exp, qty: n }, { type: 'P', K: k(0.96), exp, qty: -n }]
    case 'bearCall': return [{ type: 'C', K: k(1.04), exp, qty: -n }, { type: 'C', K: k(1.04) + w, exp, qty: n }]
    case 'bullCall': return [{ type: 'C', K: k(1), exp, qty: n }, { type: 'C', K: k(1) + w, exp, qty: -n }]
    case 'bearPut': return [{ type: 'P', K: k(1), exp, qty: n }, { type: 'P', K: k(1) - w, exp, qty: -n }]
    case 'longCall': return [{ type: 'C', K: k(1.02), exp, qty: n }]
    case 'longPut': return [{ type: 'P', K: k(0.98), exp, qty: n }]
    case 'shortPut': return [{ type: 'P', K: k(0.95), exp, qty: -n }]
    case 'coveredCall': return [{ type: 'S', K: 0, exp, qty: 100 * n }, { type: 'C', K: k(1.05), exp, qty: -n }]
    case 'longStraddle': return [{ type: 'C', K: k(1), exp, qty: n }, { type: 'P', K: k(1), exp, qty: n }]
    default: return [{ type: 'C', K: k(1.05), exp, qty: n }, { type: 'P', K: k(0.95), exp, qty: n }]
  }
}
/** rough price paid (+) or received (−) and the most the trade can lose */
function money(id: string, S: number, legs: OLeg[], r: () => number) {
  const n = Math.abs(legs.find((l) => l.type !== 'S')!.qty)
  const opts = legs.filter((l) => l.type !== 'S')
  const w = opts.length > 1 && id !== 'longStraddle' && id !== 'longStrangle' ? Math.abs(opts[0].K - opts[1].K) : 0
  const f = 0.8 + r() * 0.4
  switch (id) {
    case 'ironCondor': return { cost: -w * 0.32 * 100 * n * f, risk: w * 0.68 * 100 * n }
    case 'bullPut': case 'bearCall': return { cost: -w * 0.3 * 100 * n * f, risk: w * 0.7 * 100 * n }
    case 'bullCall': case 'bearPut': return { cost: w * 0.45 * 100 * n * f, risk: w * 0.45 * 100 * n * f }
    case 'longCall': case 'longPut': return { cost: S * 0.028 * 100 * n * f, risk: S * 0.028 * 100 * n * f }
    case 'shortPut': return { cost: -S * 0.012 * 100 * n * f, risk: S * 0.2 * 100 * n }
    case 'coveredCall': return { cost: S * 100 * n - S * 0.012 * 100 * n * f, risk: S * 0.15 * 100 * n }
    default: return { cost: S * 0.055 * 100 * n * f, risk: S * 0.055 * 100 * n * f }
  }
}

function hm(r: () => number) {
  const m = 9 * 60 + 35 + Math.floor(r() * 380)
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}
const weekday = (d: string) => {
  const w = new Date(d + 'T12:00:00Z').getUTCDay()
  return w === 0 ? addDays(d, 1) : w === 6 ? addDays(d, 2) : d
}

function build(p: (typeof PEOPLE)[number], i: number): Trader {
  const [handle, name, style, days] = p
  const r = rng(hash('jr' + handle))
  const start = [5000, 10000, 10000, 25000][Math.floor(r() * 4)]
  const since = addDays(TODAY, -days)
  const per = style === 'swing' ? 0.5 : style === 'earn' ? 0.4 : 0.75 // trades per day
  const count = Math.max(1, Math.round(days * per * (0.7 + r() * 0.6)))
  const skill = (r() - 0.3) * 0.14
  const trades: Trade[] = []
  for (let j = 0; j < count; j++) {
    const tk = NAMES[Math.floor(r() * NAMES.length)]
    const t = TICKERS.find((x) => x.tk === tk)!
    const S = +(t.S * (0.92 + r() * 0.14)).toFixed(2)
    let id = STRATS[style][Math.floor(r() * STRATS[style].length)]
    if (id === 'coveredCall' && S * 100 > start * 0.8) id = 'shortPut'
    const opened = weekday(addDays(since, Math.floor((j / count) * days * 0.95)))
    const dte = style === 'swing' ? 21 + Math.floor(r() * 30) : 14 + Math.floor(r() * 30)
    if (id === 'shortPut' && S * 100 > start) id = 'bullPut' // a put must be covered by cash
    let one = money(id, S, legsFor(id, S, addDays(opened, dte), 1), r)
    // too big for the account: use the spread with a capped loss instead
    const SPREAD: Record<string, string> = { longCall: 'bullCall', longPut: 'bearPut', longStraddle: 'ironCondor', longStrangle: 'ironCondor' }
    if (one.risk > start * 0.15 && SPREAD[id]) {
      id = SPREAD[id]
      one = money(id, S, legsFor(id, S, addDays(opened, dte), 1), r)
    }
    // size: each trade risks about 2–7% of the account
    const n = id === 'coveredCall' ? 1 : Math.min(20, Math.max(1, Math.round((start * (0.02 + r() * 0.05)) / one.risk)))
    const legs = legsFor(id, S, addDays(opened, dte), n)
    const cost = one.cost * n
    const risk = one.risk * n
    const base = id === 'coveredCall' ? Math.abs(cost - S * 100) : Math.abs(cost)
    const win = r() < Math.min(0.92, WIN[style] + skill)
    const credit = cost < 0 || id === 'coveredCall'
    const pnl = win
      ? credit ? base * (0.4 + r() * 0.5) : base * (0.3 + r() * 1.4)
      : credit ? -Math.min(risk, base * (0.8 + r() * 1.2)) : -base * (0.35 + r() * 0.65)
    const held = Math.max(1, Math.round(dte * (win && credit ? 0.2 + r() * 0.35 : 0.15 + r() * 0.55)))
    const expired = credit && win && r() < 0.35
    const end = expired ? weekday(addDays(opened, dte)) : weekday(addDays(opened, held))
    const late = j >= count - Math.min(4, Math.ceil(count / 3))
    const isOpen = late && (end > TODAY || r() < 0.4)
    const endD = !isOpen && end > TODAY ? weekday(addDays(opened, 1 + Math.floor(r() * Math.max(1, diffDays(opened, TODAY) - 1)))) : end
    trades.push({
      id: `${handle}-${j}`,
      tk,
      label: labelFor(legs),
      legs,
      cost: Math.round(cost),
      spot: S,
      opened,
      time: hm(r),
      ...(isOpen ? {} : { closed: endD > TODAY ? TODAY : endD, closeTime: hm(r), how: expired && end <= TODAY ? ('expired' as const) : ('closed' as const), pnl: Math.round(expired && end <= TODAY ? base : pnl) }),
      note: r() < 0.45 ? NOTES[Math.floor(r() * NOTES.length)] : undefined,
    })
  }
  // open trades get live dates so their payoff and expiry make sense today
  const open = trades.filter((x) => x.closed == null).map((x) => {
    const e = EXPIRIES[Math.min(EXPIRIES.length - 1, 1 + Math.floor(r() * 6))].date
    const tk = TICKERS.find((y) => y.tk === x.tk)!
    const legs = x.legs.map((l) => ({ ...l, exp: e }))
    const opened = weekday(addDays(TODAY, -Math.floor(r() * Math.min(10, days))))
    return { ...x, legs, spot: tk.S, opened: opened > TODAY ? TODAY : opened }
  })
  const closed = trades.filter((x) => x.closed != null && x.closed <= TODAY).sort((a, b) => (b.closed! + b.closeTime!).localeCompare(a.closed! + a.closeTime!))

  // daily account value from closed results
  const curve: { d: string; v: number }[] = []
  let v = start
  for (let d = 0; d <= days; d++) {
    const day = addDays(since, d)
    for (const x of closed) if (x.closed === day) v += x.pnl!
    curve.push({ d: day, v: +v.toFixed(2) })
  }
  let peak = start
  let dd = 0
  for (const c of curve) {
    peak = Math.max(peak, c.v)
    dd = Math.max(dd, (peak - c.v) / peak)
  }
  const wins = closed.filter((x) => x.pnl! > 0)
  const gw = wins.reduce((a, x) => a + x.pnl!, 0)
  const gl = -closed.filter((x) => x.pnl! <= 0).reduce((a, x) => a + x.pnl!, 0)
  return {
    handle,
    name,
    style,
    hue: HUES[i % HUES.length],
    followers: Math.round(4 + r() * 180 + (days > 30 ? 60 : 0)),
    start,
    since,
    days,
    curve,
    ret: curve[curve.length - 1].v / start - 1,
    dd,
    closed,
    open,
    winRate: closed.length ? wins.length / closed.length : null,
    pf: gl > 0 ? gw / gl : null,
    hold: closed.length ? closed.reduce((a, x) => a + diffDays(x.opened, x.closed!), 0) / closed.length : 0,
    rank: null,
  }
}

let cache: Trader[] | null = null
export function traders(): Trader[] {
  if (cache) return cache
  const all = PEOPLE.map(build)
  const ranked = all.filter(qualifies).sort((a, b) => b.ret - a.ret)
  ranked.forEach((x, i) => (x.rank = i + 1))
  cache = all
  return all
}
export const qualifies = (x: Pick<Trader, 'days' | 'closed'>) => x.days >= RULES.minDays && x.closed.length >= RULES.minClosed
export const getTrader = (h: string) => traders().find((x) => x.handle === h)

export type Sort = 'ret' | 'steady' | 'trades'
export function ranking(sort: Sort, q: string) {
  const s = q.trim().toLowerCase().replace(/^@/, '')
  const ok = (x: Trader) => !s || x.handle.includes(s) || x.name.toLowerCase().includes(s)
  const list = traders().filter((x) => x.rank != null && ok(x))
  const score = (x: Trader) => (sort === 'ret' ? x.ret : sort === 'trades' ? x.closed.length : x.ret / Math.max(0.02, x.dd))
  return {
    rows: list.sort((a, b) => score(b) - score(a) || a.rank! - b.rank!),
    newcomers: traders().filter((x) => x.rank == null && ok(x)),
  }
}

export type FeedItem = { id: string; trader: Trader; trade: Trade; kind: 'open' | 'close' | 'expire'; d: string; t: string }
export function feed(handles: string[]): FeedItem[] {
  const out: FeedItem[] = []
  for (const h of handles) {
    const x = getTrader(h)
    if (!x) continue
    for (const tr of x.open) out.push({ id: tr.id + 'o', trader: x, trade: tr, kind: 'open', d: tr.opened, t: tr.time })
    for (const tr of x.closed.slice(0, 6)) out.push({ id: tr.id + 'c', trader: x, trade: tr, kind: tr.how === 'expired' ? 'expire' : 'close', d: tr.closed!, t: tr.closeTime! })
  }
  return out.sort((a, b) => (b.d + b.t).localeCompare(a.d + a.t)).slice(0, 30)
}

/** results by strategy, best first */
export function byStrategy(x: Trader) {
  const m = new Map<string, { n: number; w: number; pnl: number }>()
  for (const tr of x.closed) {
    const e = m.get(tr.label) ?? { n: 0, w: 0, pnl: 0 }
    e.n++
    if (tr.pnl! > 0) e.w++
    e.pnl += tr.pnl!
    m.set(tr.label, e)
  }
  return [...m.entries()].map(([label, e]) => ({ label, ...e })).sort((a, b) => b.pnl - a.pnl)
}
