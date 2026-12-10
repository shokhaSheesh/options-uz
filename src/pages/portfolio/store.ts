import { useState } from 'react'
import { getTicker, quote } from '../../lib/market'
import { daysBetween, summarize, todayStr, value, type PLeg, type Portfolio, type Position } from './core'

const KEY = 'ouz_pf_v1'
export const ADD_KEY = 'ouz_pf_add'
const FEE = 0.65
let n = 0
const id = () => 'p' + Date.now().toString(36) + (n++).toString(36)

/** entry price = today's mid × factor, so the sample shows a realistic mix of winners and losers */
function L(tk: string, type: 'C' | 'P', side: 1 | -1, qty: number, K: number, exp: string, f: number): PLeg {
  const t = getTicker(tk)!
  const q = quote(t, type, K, Math.max(0, daysBetween(todayStr, exp)))!
  return { type, side, qty, K, exp, price: +(q.mid * (side > 0 ? f : 1 / f)).toFixed(2) }
}
const S = (qty: number, px: number): PLeg => ({ type: 'S', side: 1, qty, K: 0, exp: '', price: px })
const comm = (legs: PLeg[]) => +legs.reduce((s, l) => s + (l.type === 'S' ? 0 : l.qty * FEE), 0).toFixed(2)
const P = (tk: string, opened: string, legs: PLeg[], note = ''): Position => ({ id: id(), tk, opened, legs, comm: comm(legs), note, source: 'sample' })
const C = (tk: string, opened: string, closed: string, legs: PLeg[], note = ''): Position => ({ ...P(tk, opened, legs, note), closed, comm: comm(legs) * 2 })

export function seed(): Portfolio {
  const J = '2027-01-15'
  const positions: Position[] = [
    P('AAPL', '2026-11-18', [L('AAPL', 'C', 1, 3, 230, J, 0.82), L('AAPL', 'C', -1, 3, 245, J, 0.82)], 'Expect a rise into the new year'),
    P('NVDA', '2026-11-25', [L('NVDA', 'C', 1, 2, 145, '2027-02-19', 1.22)]),
    P('SPY', '2026-11-28', [L('SPY', 'P', 1, 2, 565, J, 0.8), L('SPY', 'P', -1, 2, 580, J, 0.8), L('SPY', 'C', -1, 2, 625, J, 0.8), L('SPY', 'C', 1, 2, 640, J, 0.8)], 'Market should stay in a range'),
    P('AMD', '2026-11-20', [L('AMD', 'P', -1, 1, 120, '2026-12-11', 0.45)], 'Happy to own AMD at 120'),
    P('ORCL', '2026-12-04', [L('ORCL', 'C', 1, 1, 170, '2026-12-18', 0.96), L('ORCL', 'P', 1, 1, 170, '2026-12-18', 0.96)], 'Big move on earnings either way'),
    P('TSLA', '2026-12-01', [L('TSLA', 'P', -1, 2, 330, J, 1.05), L('TSLA', 'P', 1, 2, 315, J, 1.05)]),
    P('KO', '2026-10-15', [S(100, 60.4), L('KO', 'C', -1, 1, 64, J, 0.9)], 'Income on shares I hold'),
    P('MSFT', '2026-09-03', [S(25, 418.2)]),
  ]
  const closed: Position[] = [
    C('AAPL', '2026-08-04', '2026-08-29', [{ type: 'C', side: 1, qty: 2, K: 215, exp: '2026-09-18', price: 6.2, exit: 9.85 }], 'Breakout above 212'),
    C('SPY', '2026-08-11', '2026-09-12', [{ type: 'P', side: -1, qty: 3, K: 540, exp: '2026-09-18', price: 3.05, exit: 0.2 }, { type: 'P', side: 1, qty: 3, K: 530, exp: '2026-09-18', price: 0.95, exit: 0.05 }]),
    C('TSLA', '2026-09-02', '2026-09-20', [{ type: 'P', side: 1, qty: 1, K: 250, exp: '2026-10-16', price: 12.1, exit: 4.3 }], 'Expected a drop after delivery numbers'),
    C('NVDA', '2026-09-15', '2026-10-10', [{ type: 'C', side: 1, qty: 2, K: 120, exp: '2026-10-16', price: 4.1, exit: 8.9 }, { type: 'C', side: -1, qty: 2, K: 130, exp: '2026-10-16', price: 1.6, exit: 4.05 }]),
    C('META', '2026-10-01', '2026-10-24', [{ type: 'P', side: 1, qty: 1, K: 540, exp: '2026-11-20', price: 2.4, exit: 1.1 }, { type: 'P', side: -1, qty: 1, K: 555, exp: '2026-11-20', price: 4.6, exit: 2.9 }, { type: 'C', side: -1, qty: 1, K: 620, exp: '2026-11-20', price: 5.1, exit: 11.8 }, { type: 'C', side: 1, qty: 1, K: 635, exp: '2026-11-20', price: 2.9, exit: 6.6 }]),
    C('AMD', '2026-10-08', '2026-10-30', [{ type: 'C', side: 1, qty: 3, K: 150, exp: '2026-11-20', price: 3.4, exit: 0.9 }]),
    C('QQQ', '2026-10-20', '2026-11-06', [{ type: 'P', side: 1, qty: 2, K: 500, exp: '2026-11-20', price: 7.2, exit: 11.6 }, { type: 'P', side: -1, qty: 2, K: 485, exp: '2026-11-20', price: 3.1, exit: 4.4 }]),
    C('KO', '2026-11-03', '2026-11-27', [{ type: 'P', side: -1, qty: 2, K: 58, exp: '2026-12-18', price: 0.82, exit: 0.12 }]),
  ]
  const pf: Portfolio = { v: 1, name: 'My portfolio', start: 50000, positions: [...closed, ...positions], snapshots: [] }
  // a believable equity history that ends at today's value
  const end = summarize(pf).nlv
  const days = 120
  const snaps: { d: string; v: number }[] = []
  let x = 0
  for (let i = days; i >= 0; i--) {
    const d = new Date(Date.parse(todayStr) - i * 864e5).toISOString().slice(0, 10)
    const k = days - i
    x += Math.sin(k * 1.7) * 0.5 + Math.sin(k * 0.31) * 0.35 + Math.cos(k * 0.11) * 0.2
    snaps.push({ d, v: 0 })
    snaps[snaps.length - 1].v = x
  }
  const x0 = snaps[0].v
  const x1 = snaps[snaps.length - 1].v
  snaps.forEach((s, i) => (s.v = +(pf.start + ((end - pf.start) * i) / days + (s.v - x0 - ((x1 - x0) * i) / days) * 180).toFixed(2)))
  pf.snapshots = snaps
  return pf
}

const load = (): Portfolio => {
  try {
    const a = JSON.parse(localStorage.getItem(KEY) || 'null')
    if (a && a.v === 1) return a
  } catch {
    /* fall through */
  }
  return seed()
}
const save = (pf: Portfolio) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(pf))
  } catch {
    /* storage blocked */
  }
}

export function usePortfolio() {
  const [pf, setPf] = useState<Portfolio>(load)
  const commit = (fn: (p: Portfolio) => void) => {
    const p: Portfolio = structuredClone(pf)
    fn(p)
    save(p)
    setPf(p)
  }
  return {
    pf,
    close: (pid: string) =>
      commit((p) => {
        const pos = p.positions.find((x) => x.id === pid)
        if (!pos) return
        const v = value(pos)
        pos.legs.forEach((l, i) => (l.exit = +v.marks[i].mark.toFixed(2)))
        pos.comm += pos.legs.reduce((s, l) => s + (l.type === 'S' ? 0 : l.qty * FEE), 0)
        pos.closed = todayStr
      }),
    remove: (pid: string) => commit((p) => void (p.positions = p.positions.filter((x) => x.id !== pid))),
    add: (tk: string, legs: PLeg[], note = '') => commit((p) => void p.positions.push({ id: id(), tk, opened: todayStr, legs, comm: comm(legs), note, source: 'calculator' })),
    reset: () => {
      const p = seed()
      save(p)
      setPf(p)
    },
  }
}
