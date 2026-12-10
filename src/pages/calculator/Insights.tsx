import { clsx } from 'clsx'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { TODAY, fmtDate } from '../../lib/market'
import { greeks, money, pl, type Analysis, type Ctx } from './model'

const shortMoney = (v: number) => {
  const a = Math.abs(v)
  const s = a >= 1000 ? (a / 1000).toFixed(a >= 10000 ? 0 : 1) + 'k' : a.toFixed(0)
  return Math.round(v) === 0 ? '0' : (v > 0 ? '+' : '−') + s
}

export function Heatmap({ c, A, half }: { c: Ctx; A: Analysis; half: number }) {
  const { t, i18n } = useTranslation()
  const S = c.t.S
  const { rows, cols, grid, max } = useMemo(() => {
    const R = 13
    const rows = Array.from({ length: R }, (_, i) => S * (1 + half - (2 * half * i) / (R - 1)))
    const nC = Math.min(8, Math.max(2, A.E + 1))
    const cols = Array.from({ length: nC }, (_, i) => Math.round((A.E * i) / (nC - 1)))
    const grid = rows.map((x) => cols.map((d) => pl(c, x, d)))
    const max = Math.max(1, ...grid.flat().map(Math.abs))
    return { rows, cols, grid, max }
  }, [c, A.E, S, half])
  const selCol = cols.reduce((b, d, i) => (Math.abs(d - c.st.el) < Math.abs(cols[b] - c.st.el) ? i : b), 0)
  const spotRow = rows.reduce((b, x, i) => (Math.abs(x - S) < Math.abs(rows[b] - S) ? i : b), 0)
  const dateOf = (d: number) => {
    const x = new Date(TODAY.getTime() + d * 86400000)
    return fmtDate(x.toISOString().slice(0, 10), i18n.language)
  }
  return (
    <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <table className="num w-full min-w-[560px] border-collapse text-[12px]">
        <thead>
          <tr className="text-dim">
            <th className="border-b border-r border-line py-1.5 pr-3 text-left font-normal">{t('calc.heat.price')}</th>
            {cols.map((d, i) => (
              <th key={i} className={clsx('whitespace-nowrap border-b border-line px-2 py-1.5 text-right align-bottom font-normal', i === selCol && 'text-accent-text')}>
                <span className="block font-sans text-[11px] text-dim">{d === 0 ? t('calc.heat.today') : d === A.E ? t('calc.heat.exp') : t('calc.heat.inD', { n: d })}</span>
                {dateOf(d)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((x, r) => (
            <tr key={r}>
              <td className={clsx('whitespace-nowrap border-r border-line py-[5px] pr-3 text-left', r === spotRow ? 'text-accent-text' : 'text-mut')}>
                {x.toFixed(x >= 1000 ? 0 : 2)}
                <span className="ml-1.5 text-dim">{r === spotRow ? <span className="font-sans text-accent-text">{t('calc.heat.now')}</span> : `${x > S ? '+' : ''}${((x / S - 1) * 100).toFixed(0)}%`}</span>
              </td>
              {grid[r].map((v, i) => {
                const a = Math.min(1, Math.abs(v) / max)
                const zero = Math.abs(v) < 0.5
                return (
                  <td
                    key={i}
                    className={clsx(
                      'whitespace-nowrap px-2 py-[5px] text-right',
                      zero ? 'text-dim' : v > 0 ? 'text-pos' : 'text-neg',
                      i === selCol && 'shadow-[inset_1px_0_0_var(--accent),inset_-1px_0_0_var(--accent)]',
                      r === spotRow && 'font-medium',
                    )}
                    style={{ background: zero ? undefined : `color-mix(in srgb, var(${v > 0 ? '--pos' : '--neg'}) ${Math.round(3 + a * 15)}%, transparent)` }}
                  >
                    {shortMoney(v)}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function Summary({ c, A }: { c: Ctx; A: Analysis }) {
  const { t } = useTranslation()
  const g = greeks(c)
  const tk = c.t.tk
  const lines: string[] = []
  const debitIsMax = A.net < -0.005 && isFinite(A.mn) && Math.abs(A.mn - A.net) < 1
  if (debitIsMax) lines.push(t('calc.summary.debitMax', { v: money(-A.net) }))
  else if (Math.abs(A.net) > 0.005) lines.push(A.net >= 0 ? t('calc.summary.credit', { v: money(A.net) }) : t('calc.summary.debit', { v: money(-A.net) }))
  lines.push(isFinite(A.mx) ? t('calc.summary.maxP', { v: money(A.mx) }) : t('calc.summary.maxPInf'))
  if (!debitIsMax) lines.push(isFinite(A.mn) ? t('calc.summary.maxL', { v: money(-A.mn) }) : t('calc.summary.maxLInf'))
  const dRel = g.d / Math.max(1, c.st.legs.reduce((a, l) => a + (l.type === 'S' ? l.qty : l.qty * c.st.mult), 0))
  lines.push(Math.abs(dRel) < 0.05 ? t('calc.summary.flat') : t(g.d > 0 ? 'calc.summary.bull' : 'calc.summary.bear', { tk }))
  if (Math.abs(g.t) >= 0.5) lines.push(g.t > 0 ? t('calc.summary.thetaPos', { v: money(g.t) }) : t('calc.summary.thetaNeg', { v: money(-g.t) }))
  lines.push(t('calc.summary.pop', { v: `${(A.pop * 100).toFixed(0)}%` }))
  return (
    <ul className="grid gap-2.5 text-[14px] leading-relaxed text-mut">
      {lines.map((l) => (
        <li key={l} className="flex gap-3">
          <span className="mt-[9px] h-1 w-1 shrink-0 rounded-full bg-dim" />
          <span>{l}</span>
        </li>
      ))}
    </ul>
  )
}

/** Greeks, said as consequences: "if X happens, your P/L changes by Y" */
export function Reactions({ c }: { c: Ctx }) {
  const { t } = useTranslation()
  const g = greeks(c)
  const rows: { k: string; v: number; greek: string; sub?: string }[] = [
    { k: t('calc.greeks.up', { tk: c.t.tk }), v: g.d, greek: t('calc.greeks.d'), sub: t('calc.greeks.upAfter', { v: money(g.d + g.g, true) }) },
    { k: t('calc.greeks.day'), v: g.t, greek: t('calc.greeks.t') },
    { k: t('calc.greeks.vol'), v: g.v, greek: t('calc.greeks.v') },
  ]
  return (
    <ul>
      {rows.map((r, i) => (
        <li key={r.greek} className={clsx('grid grid-cols-[1fr_auto] items-baseline gap-x-4 px-4 py-3 sm:px-5', i > 0 && 'border-t border-line')}>
          <span className="text-[13.5px]">{r.k}</span>
          <span className={clsx('num text-[15px]', r.v > 0.005 ? 'text-pos' : r.v < -0.005 ? 'text-neg' : 'text-mut')}>{money(r.v, true)}</span>
          <span className="text-[11.5px] text-dim">
            {r.greek}
            {r.sub && <span> · {r.sub}</span>}
          </span>
        </li>
      ))}
    </ul>
  )
}
