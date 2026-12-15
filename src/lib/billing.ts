/* Mock billing, kept in the browser until the backend is wired.
   Two ways to pay (client notes):
   - Uzcard / Humo: the card is saved once and charged from our page. The processor behind it
     (Paylov) is never shown to the user, only the card.
   - Visa / Mastercard: a redirect to Ipak Yoʻli's payment page. We never see the card,
     so history shows only "Ipak Yoʻli". */
import { useEffect, useState } from 'react'
import { TODAY } from './market'

export type Period = 'm1' | 'm3' | 'm12'
export const PLANS: Record<Period, { total: number; months: number; save?: number }> = {
  m1: { total: 19, months: 1 },
  m3: { total: 49, months: 3, save: 14 },
  m12: { total: 159, months: 12, save: 30 },
}
export const UZS = 12750 // sample rate, soʻm per dollar
export const som = (usd: number) => `${Math.round(usd * UZS).toLocaleString('ru-RU')} soʻm`

export type Brand = 'uzcard' | 'humo'
export type Card = { id: string; brand: Brand; last4: string; exp: string; main?: boolean }
export type PayMethod = { kind: 'card'; brand: Brand; last4: string } | { kind: 'ipak' }
export type Sub = { id: string; period: Period; paid: string; from: string; to: string; usd: number; method: PayMethod; ok: boolean }
type State = { cards: Card[]; subs: Sub[] }

const KEY = 'ouz_billing_v1'
const EVT = 'ouz-billing'
const DAY = 86400000
export const iso = (d: Date) => d.toISOString().slice(0, 10)
export const addDays = (n: number, from: Date = TODAY) => iso(new Date(from.getTime() + n * DAY))
const plusMonths = (from: string, m: number) => {
  const d = new Date(from + 'T00:00:00Z')
  d.setUTCMonth(d.getUTCMonth() + m)
  return iso(d)
}

/** Card number prefixes: Uzcard 8600 / 5614, Humo 9860 */
export function brandOf(num: string): Brand | 'intl' | null {
  const d = num.replace(/\D/g, '')
  if (d.startsWith('8600') || d.startsWith('5614')) return 'uzcard'
  if (d.startsWith('9860')) return 'humo'
  if (/^[2-5]/.test(d) || d.startsWith('4')) return d.length >= 4 ? 'intl' : null
  return null
}

function seed(): State {
  const s1 = addDays(-56)
  return {
    cards: [
      { id: 'c1', brand: 'humo', last4: '4821', exp: '08/28', main: true },
      { id: 'c2', brand: 'uzcard', last4: '0317', exp: '03/27' },
    ],
    subs: [
      { id: 's3', period: 'm3', paid: s1, from: s1, to: plusMonths(s1, 3), usd: 49, method: { kind: 'card', brand: 'humo', last4: '4821' }, ok: true },
      { id: 's2', period: 'm1', paid: addDays(-87), from: addDays(-87), to: plusMonths(addDays(-87), 1), usd: 19, method: { kind: 'ipak' }, ok: true },
      { id: 's1', period: 'm1', paid: addDays(-88), from: addDays(-88), to: addDays(-88), usd: 19, method: { kind: 'ipak' }, ok: false },
    ],
  }
}

function read(): State {
  try {
    const v = localStorage.getItem(KEY)
    if (v) return JSON.parse(v)
  } catch {
    /* fall through */
  }
  const s = seed()
  localStorage.setItem(KEY, JSON.stringify(s))
  return s
}
function write(s: State) {
  localStorage.setItem(KEY, JSON.stringify(s))
  window.dispatchEvent(new Event(EVT))
}

/** End of the latest paid period, or null */
export const activeUntil = (subs: Sub[]) => subs.filter((x) => x.ok).reduce<string | null>((m, x) => (!m || x.to > m ? x.to : m), null)
export const daysLeft = (to: string | null) => (to ? Math.max(0, Math.ceil((new Date(to + 'T00:00:00Z').getTime() - TODAY.getTime()) / DAY)) : 0)

export function useBilling() {
  const [s, setS] = useState<State>(read)
  useEffect(() => {
    const on = () => setS(read())
    window.addEventListener(EVT, on)
    window.addEventListener('storage', on)
    return () => (window.removeEventListener(EVT, on), window.removeEventListener('storage', on))
  }, [])
  const until = activeUntil(s.subs)
  return {
    ...s,
    until,
    addCard: (brand: Brand, last4: string, exp: string) => {
      const c = read()
      const card: Card = { id: 'c' + Date.now(), brand, last4, exp, main: c.cards.length === 0 }
      write({ ...c, cards: [...c.cards, card] })
      return card
    },
    removeCard: (id: string) => {
      const c = read()
      const left = c.cards.filter((x) => x.id !== id)
      if (left.length && !left.some((x) => x.main)) left[0] = { ...left[0], main: true }
      write({ ...c, cards: left })
    },
    setMain: (id: string) => {
      const c = read()
      write({ ...c, cards: c.cards.map((x) => ({ ...x, main: x.id === id })) })
    },
    /** Records a payment. A paid one starts the day the current plan ends (or today). */
    pay: (period: Period, method: PayMethod, ok: boolean) => {
      const c = read()
      const end = activeUntil(c.subs)
      const from = end && end > iso(TODAY) ? end : iso(TODAY)
      const sub: Sub = { id: 's' + Date.now(), period, paid: iso(TODAY), from, to: ok ? plusMonths(from, PLANS[period].months) : from, usd: PLANS[period].total, method, ok }
      write({ ...c, subs: [sub, ...c.subs] })
      return sub
    },
  }
}
