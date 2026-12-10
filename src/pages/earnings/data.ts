/**
 * Earnings Scanner — sample feed shaped like the client's /api/bf/feed (worker/src/bei).
 * Prototype only: values are illustrative and labelled "sample data" in the UI.
 * Rules kept from the client: 7 pre-check gates decide the colour; 14 official checks
 * (R3-QUALIFICATION-1) mostly wait for the final window; READY stays 0 (no direction model).
 */
import { TODAY } from '../../lib/market'

export type Light = 'green' | 'yellow' | 'red'
export type GateState = 'pass' | 'pending' | 'fail'
export type GateId = 'date' | 'time' | 'options' | 'data' | 'expiries' | 'band' | 'iv'
export type CheckState = 'PASS' | 'FAIL' | 'UNAVAILABLE' | 'NOT_EVALUATED'
export type When = 'bmo' | 'amc' | 'unknown'
export type VcState = 'deep' | 'confirmed' | 'forming' | 'lowNarrow' | 'none' | 'insufficient'

export type Item = {
  tk: string
  name: string
  sector: string
  cap: number // $bn
  date: string // report date, YYYY-MM-DD
  when: When
  confirmed: boolean
  S: number
  iv30: number // %
  ivE: number | null // T1 ATM IV, %
  vc: { state: VcState; rv: number; atr: number; prRv: number; prBbw: number; prDcw: number; zone: 'lower' | 'middle' | 'upper' }
  past: number[] // last 4 report reactions, %
  price20: number
  price60: number
  rel20: number
}

export const GATES: GateId[] = ['date', 'time', 'options', 'data', 'expiries', 'band', 'iv']
export const IV_MIN = 1.5

const I = (o: Omit<Item, 'vc' | 'past' | 'price20' | 'price60' | 'rel20'> & Partial<Item>): Item => ({
  vc: { state: 'none', rv: 0.96, atr: 0.92, prRv: 48, prBbw: 52, prDcw: 45, zone: 'middle' },
  past: [4.1, -6.3, 2.2, 7.9],
  price20: 2.4,
  price60: 6.1,
  rel20: 0.8,
  ...o,
})

export const ITEMS: Item[] = [
  I({ tk: 'COST', name: 'Costco', sector: 'Consumer', cap: 410, date: '2026-12-10', when: 'amc', confirmed: true, S: 925.4, iv30: 21, ivE: 52,
    vc: { state: 'forming', rv: 0.74, atr: 0.78, prRv: 34, prBbw: 28, prDcw: 41, zone: 'upper' }, past: [-1.4, 3.2, -2.9, 1.1] }),
  I({ tk: 'ORCL', name: 'Oracle', sector: 'Technology', cap: 470, date: '2026-12-14', when: 'amc', confirmed: true, S: 168.4, iv30: 34, ivE: 78,
    vc: { state: 'confirmed', rv: 0.71, atr: 0.76, prRv: 26, prBbw: 22, prDcw: 29, zone: 'middle' }, past: [11.4, -7.2, 9.6, 13.1], price20: 5.8, price60: 14.2, rel20: 3.9 }),
  I({ tk: 'ADBE', name: 'Adobe', sector: 'Technology', cap: 226, date: '2026-12-15', when: 'amc', confirmed: true, S: 512.3, iv30: 28, ivE: 61, past: [-13.7, 2.4, -6.1, 5.2], price20: -3.1, price60: -8.4, rel20: -4.6 }),
  I({ tk: 'LEN', name: 'Lennar', sector: 'Homebuilders', cap: 37, date: '2026-12-15', when: 'amc', confirmed: true, S: 138.2, iv30: 31, ivE: 44 }),
  I({ tk: 'MU', name: 'Micron', sector: 'Semiconductors', cap: 116, date: '2026-12-16', when: 'amc', confirmed: true, S: 104.6, iv30: 52, ivE: 96,
    vc: { state: 'deep', rv: 0.62, atr: 0.69, prRv: 14, prBbw: 11, prDcw: 18, zone: 'lower' }, past: [-16.2, 14.1, -4.9, 6.3], price20: -6.4, price60: 3.3, rel20: -7.7 }),
  I({ tk: 'GIS', name: 'General Mills', sector: 'Food', cap: 34, date: '2026-12-16', when: 'bmo', confirmed: true, S: 61.2, iv30: 18, ivE: 24, past: [1.2, -2.1, 0.8, -1.6] }),
  I({ tk: 'FDX', name: 'FedEx', sector: 'Transport', cap: 69, date: '2026-12-17', when: 'amc', confirmed: true, S: 281.5, iv30: 30, ivE: 58, past: [-15.1, 8.2, -3.6, 4.0] }),
  I({ tk: 'NKE', name: 'Nike', sector: 'Consumer', cap: 115, date: '2026-12-17', when: 'amc', confirmed: true, S: 76.9, iv30: 33, ivE: 70,
    vc: { state: 'lowNarrow', rv: 0.88, atr: 0.9, prRv: 24, prBbw: 21, prDcw: 27, zone: 'lower' }, past: [-6.8, 12.3, -19.8, 5.4], price20: -1.9, price60: -12.6, rel20: -3.3 }),
  I({ tk: 'PAYX', name: 'Paychex', sector: 'Business services', cap: 51, date: '2026-12-17', when: 'bmo', confirmed: true, S: 141.7, iv30: 19, ivE: 31, past: [2.3, -1.8, 4.4, -0.9] }),
  I({ tk: 'KMX', name: 'CarMax', sector: 'Retail', cap: 12, date: '2026-12-18', when: 'bmo', confirmed: false, S: 81.3, iv30: 41, ivE: null }),
  I({ tk: 'ACN', name: 'Accenture', sector: 'Technology', cap: 226, date: '2026-12-18', when: 'bmo', confirmed: false, S: 362.0, iv30: 24, ivE: null }),
  I({ tk: 'DRI', name: 'Darden Restaurants', sector: 'Restaurants', cap: 22, date: '2026-12-18', when: 'bmo', confirmed: false, S: 186.5, iv30: 23, ivE: null }),
  I({ tk: 'CTAS', name: 'Cintas', sector: 'Business services', cap: 84, date: '2026-12-21', when: 'unknown', confirmed: true, S: 207.8, iv30: 20, ivE: null }),
  I({ tk: 'CCL', name: 'Carnival', sector: 'Travel', cap: 33, date: '2026-12-21', when: 'bmo', confirmed: false, S: 25.6, iv30: 39, ivE: null }),
]

export const UPDATED = '2026-12-10T19:05:00Z'
export const findItem = (tk: string) => ITEMS.find((x) => x.tk === tk.toUpperCase())

/* ── derived values ── */
export const daysTo = (date: string) => Math.round((new Date(date + 'T12:00:00Z').getTime() - new Date(TODAY.toISOString().slice(0, 10) + 'T12:00:00Z').getTime()) / 86400000)
export const ratioOf = (x: Item) => (x.ivE != null ? x.ivE / x.iv30 : null)

/** pre-check gate states, as lifecycle.js decides them */
export function gates(x: Item): Record<GateId, GateState> {
  const r = ratioOf(x)
  const ready = x.confirmed && x.when !== 'unknown'
  return {
    date: x.confirmed ? 'pass' : 'pending',
    time: x.when === 'unknown' ? 'fail' : 'pass',
    options: 'pass',
    data: ready ? 'pass' : 'pending',
    expiries: ready ? 'pass' : 'pending',
    band: ready && r != null ? 'pass' : 'pending',
    iv: r == null ? 'pending' : r >= IV_MIN ? 'pass' : 'fail',
  }
}
export function lightOf(x: Item): Light {
  const g = Object.values(gates(x))
  if (g.includes('fail')) return 'red'
  if (g.every((s) => s === 'pass')) return 'green'
  return 'yellow'
}
export const passCount = (x: Item) => Object.values(gates(x)).filter((s) => s === 'pass').length

/** main reason, for the one-line status */
export function reasonOf(x: Item): string {
  const g = gates(x)
  if (g.time === 'fail') return 'timeUnknown'
  if (g.iv === 'fail') return 'ivLow'
  if (g.date === 'pending') return 'dateEstimated'
  if (g.iv === 'pending') return 'waitingData'
  return 'finalWindow'
}

/** official 14 checks (R3-QUALIFICATION-1): most wait for the final window and a built candidate */
export function checks(x: Item): CheckState[] {
  const r = ratioOf(x)
  const c1: CheckState = x.confirmed && x.when !== 'unknown' ? 'PASS' : x.when === 'unknown' ? 'FAIL' : 'NOT_EVALUATED'
  const c2: CheckState = c1 === 'PASS' ? 'PASS' : 'NOT_EVALUATED'
  const c4: CheckState = r == null ? 'NOT_EVALUATED' : r >= IV_MIN ? 'PASS' : 'FAIL'
  return [c1, c2, 'UNAVAILABLE', c4, ...Array(9).fill('NOT_EVALUATED'), 'NOT_EVALUATED'] as CheckState[]
}

/* ── timing: C = last regular close before the report; final window C−30…C−10 ── */
export function closeBefore(x: Item) {
  if (x.when === 'amc') return x.date
  const d = new Date(x.date + 'T12:00:00Z')
  do d.setUTCDate(d.getUTCDate() - 1)
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6)
  return d.toISOString().slice(0, 10)
}
export function firstOpenAfter(x: Item) {
  if (x.when === 'bmo') return x.date
  const d = new Date(x.date + 'T12:00:00Z')
  do d.setUTCDate(d.getUTCDate() + 1)
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6)
  return d.toISOString().slice(0, 10)
}

/** expected move into the report (C11 band, simplified): background variance to the open after + event jump */
export function band(x: Item) {
  if (x.ivE == null) return null
  const dH = Math.max(1, daysTo(firstOpenAfter(x)))
  const tau1 = Math.max(dH + 2, 7) / 365 // T1 = first weekly expiry after the open
  const W1 = (x.ivE / 100) ** 2 * tau1
  const bg = (x.iv30 / 100) ** 2 * tau1
  const J = Math.max(0, W1 - bg)
  const move = Math.sqrt(J + (x.iv30 / 100) ** 2 * (dH / 365))
  return { L: x.S * Math.exp(-move), U: x.S * Math.exp(move), move, J, tau1, dH, bgIv: x.iv30 }
}
