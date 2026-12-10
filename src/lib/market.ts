/**
 * Sample market data for the prototype. The real app reads quotes from the client's
 * Cloudflare Worker (Unusual Whales); here the option chain is generated through the same
 * engine with an IV skew and a bid/ask spread, so every number on screen is internally consistent.
 */
import { bs, isAmerican, price, type OptType } from './engine'

export const TODAY = new Date('2026-12-10T16:00:00Z')
export const RATE = 4.3 // %

export type Ticker = { tk: string; name: string; short?: string; S: number; chg: number; iv: number; alias?: string[] }

export const TICKERS: Ticker[] = [
  { tk: 'AAPL', short: 'Apple', name: 'Apple Inc.', S: 230.0, chg: 1.24, iv: 24, alias: ['apple'] },
  { tk: 'SPY', short: 'S&P 500', name: 'SPDR S&P 500 ETF', S: 602.4, chg: 0.38, iv: 13, alias: ['s&p', 'sp500'] },
  { tk: 'QQQ', short: 'Nasdaq 100', name: 'Invesco QQQ Trust', S: 528.1, chg: 0.61, iv: 17, alias: ['nasdaq'] },
  { tk: 'TSLA', short: 'Tesla', name: 'Tesla, Inc.', S: 351.2, chg: -2.85, iv: 55, alias: ['tesla'] },
  { tk: 'NVDA', short: 'Nvidia', name: 'NVIDIA Corporation', S: 141.8, chg: 2.12, iv: 46, alias: ['nvidia'] },
  { tk: 'MSFT', short: 'Microsoft', name: 'Microsoft Corporation', S: 448.3, chg: 0.15, iv: 22, alias: ['microsoft'] },
  { tk: 'AMZN', short: 'Amazon', name: 'Amazon.com, Inc.', S: 226.5, chg: -0.42, iv: 30, alias: ['amazon'] },
  { tk: 'META', short: 'Meta', name: 'Meta Platforms, Inc.', S: 612.7, chg: 0.93, iv: 33, alias: ['facebook', 'meta'] },
  { tk: 'AMD', short: 'AMD', name: 'Advanced Micro Devices', S: 128.4, chg: -1.37, iv: 45, alias: ['amd'] },
  { tk: 'KO', short: 'Coca-Cola', name: 'The Coca-Cola Company', S: 62.1, chg: 0.21, iv: 15, alias: ['coca cola', 'coca-cola', 'coke'] },
  { tk: 'SPX', short: 'S&P 500', name: 'S&P 500 Index', S: 6043.0, chg: 0.37, iv: 13, alias: ['s&p 500 index'] },
  // companies in the Earnings Scanner sample
  { tk: 'COST', short: 'Costco', name: 'Costco Wholesale', S: 925.4, chg: 0.42, iv: 21, alias: ['costco'] },
  { tk: 'ORCL', short: 'Oracle', name: 'Oracle Corporation', S: 168.4, chg: 1.08, iv: 34, alias: ['oracle'] },
  { tk: 'ADBE', short: 'Adobe', name: 'Adobe Inc.', S: 512.3, chg: -0.64, iv: 28, alias: ['adobe'] },
  { tk: 'LEN', short: 'Lennar', name: 'Lennar Corporation', S: 138.2, chg: 0.31, iv: 31, alias: ['lennar'] },
  { tk: 'MU', short: 'Micron', name: 'Micron Technology', S: 104.6, chg: -1.92, iv: 52, alias: ['micron'] },
  { tk: 'GIS', short: 'General Mills', name: 'General Mills', S: 61.2, chg: 0.12, iv: 18, alias: ['general mills'] },
  { tk: 'FDX', short: 'FedEx', name: 'FedEx Corporation', S: 281.5, chg: 0.77, iv: 30, alias: ['fedex'] },
  { tk: 'NKE', short: 'Nike', name: 'Nike, Inc.', S: 76.9, chg: -0.48, iv: 33, alias: ['nike'] },
  { tk: 'PAYX', short: 'Paychex', name: 'Paychex, Inc.', S: 141.7, chg: 0.22, iv: 19, alias: ['paychex'] },
]

export const POPULAR = ['AAPL', 'SPY', 'TSLA', 'NVDA', 'QQQ', 'META']

export function findTickers(q: string) {
  const s = q.trim().toLowerCase()
  if (!s) return TICKERS.slice(0, 6)
  return TICKERS.filter((t) => t.tk.toLowerCase().startsWith(s) || t.name.toLowerCase().includes(s) || t.alias?.some((a) => a.includes(s))).slice(0, 7)
}
export const getTicker = (tk: string) => TICKERS.find((t) => t.tk === tk.toUpperCase())

/* ── expiries ── */
const EXP_DATES = [
  '2026-12-11', '2026-12-18', '2026-12-24', '2026-12-31', '2027-01-08', '2027-01-15', '2027-01-22',
  '2027-02-19', '2027-03-19', '2027-04-16', '2027-06-17', '2027-09-17', '2027-12-17', '2028-01-21',
]
const MONTHLY = new Set(['2027-01-15', '2027-02-19', '2027-03-19', '2027-04-16', '2027-06-17', '2027-09-17', '2027-12-17', '2028-01-21', '2026-12-18'])
export type Expiry = { date: string; dte: number; monthly: boolean }
export const EXPIRIES: Expiry[] = EXP_DATES.map((d) => ({
  date: d,
  dte: Math.max(0, Math.round((new Date(d + 'T21:00:00Z').getTime() - TODAY.getTime()) / 86400000)),
  monthly: MONTHLY.has(d),
}))
export const dteOf = (date: string) => EXPIRIES.find((e) => e.date === date)?.dte ?? 0
/** nearest listed expiry to a target DTE */
export const nearExp = (dte: number) => EXPIRIES.reduce((a, e) => (Math.abs(e.dte - dte) < Math.abs(a.dte - dte) ? e : a)).date

const MON: Record<string, string[]> = {
  uz: ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avg', 'sen', 'okt', 'noy', 'dek'],
  ru: ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
}
export function fmtDate(date: string, lang: string, withYear = false) {
  const [y, m, d] = date.split('-').map(Number)
  const mm = (MON[lang] ?? MON.en)[m - 1]
  return `${d} ${mm}${withYear || y !== TODAY.getUTCFullYear() ? ` ${String(y).slice(withYear ? 0 : 2)}` : ''}`
}

/* ── strikes & chain ── */
export const strikeStep = (S: number) => (S < 30 ? 0.5 : S < 150 ? 1 : 5)
export const roundK = (x: number, s: number) => Math.max(s, Math.round(x / s) * s)

export function strikes(S: number) {
  const s = strikeStep(S)
  const out: number[] = []
  for (let k = roundK(S * 0.55, s); k <= S * 1.45; k += s) out.push(+k.toFixed(2))
  return out
}

export type Quote = { bid: number; ask: number; mid: number; iv: number; delta: number; gamma: number; theta: number; vega: number }

/** IV smile/skew: puts below spot richer, short-dated wings steeper */
export function ivAt(t: Ticker, K: number, dte: number) {
  const T = Math.max(dte, 1) / 365
  const m = Math.log(K / t.S) / Math.sqrt(T)
  const term = 1 + 0.06 * Math.log(Math.max(dte, 1) / 30) * (t.iv > 35 ? -1 : 1) * 0.5
  const v = t.iv * term * (1 - 0.22 * m + 0.3 * m * m)
  return Math.min(Math.max(v, t.iv * 0.55), t.iv * 2.2)
}

const cache = new Map<string, Quote>()
export function quote(t: Ticker, type: OptType, K: number, dte: number): Quote | null {
  if (type === 'S') return null
  const key = `${t.tk}|${type}|${K}|${dte}`
  const c = cache.get(key)
  if (c) return c
  const iv = ivAt(t, K, dte)
  const T = Math.max(dte, 0.25) / 365
  const am = isAmerican(t.tk)
  const mid = price(type, t.S, K, T, iv / 100, RATE / 100, am)
  const g = bs(type, t.S, K, T, iv / 100, RATE / 100)
  const half = Math.max(0.01, Math.min(mid * 0.025 + 0.015, 0.6))
  const r2 = (x: number) => Math.max(0, Math.round(x * 100) / 100)
  const bid = r2(mid - half)
  const ask = r2(Math.max(mid + half, bid + 0.01))
  const q: Quote = { bid, ask, mid: (bid + ask) / 2, iv, delta: g.d, gamma: g.g, theta: g.t, vega: g.v }
  cache.set(key, q)
  return q
}
