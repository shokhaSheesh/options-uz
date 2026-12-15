import { clsx } from 'clsx'
import { useMemo, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { fmtDate } from '../../lib/market'
import { MULT, valueAt, type OLeg } from './core'

export const usd = (v: number, digits = 2) => (isFinite(v) ? `$${Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })}` : '∞')
export const signed = (v: number, digits = 2) => (Math.abs(v) < 0.005 ? usd(0, digits) : `${v > 0 ? '+' : '−'}${usd(v, digits)}`)
export const tone = (v: number) => (v > 0.005 ? 'text-pos' : v < -0.005 ? 'text-neg' : '')
export const pct = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(1)}%`

/** "Buy 1 call 235 · 18 Dec" */
export function LegLine({ l, mult = 1, px, className }: { l: OLeg; mult?: number; px?: ReactNode; className?: string }) {
  const { t, i18n } = useTranslation()
  const q = Math.abs(l.qty * mult)
  return (
    <div className={clsx('flex items-baseline justify-between gap-3', className)}>
      <span className="min-w-0">
        <span className={l.qty > 0 ? 'text-pos' : 'text-neg'}>{l.qty > 0 ? t('calc.buy') : t('calc.sell')}</span>{' '}
        <span className="num">{q}</span>{' '}
        {l.type === 'S' ? (
          t('demo.shares')
        ) : (
          <>
            {l.type === 'C' ? 'call' : 'put'} <span className="num">{l.K}</span> <span className="text-dim">· {fmtDate(l.exp, i18n.language)}</span>
          </>
        )}
      </span>
      {px != null && <span className="num shrink-0 text-[12.5px] text-mut">{px}</span>}
    </div>
  )
}

/** small expiry payoff for the ticket and position cards */
/** price range the mini chart draws; the strike ruler under it uses the same one so they line up */
export function payoffRange(legs: OLeg[], spot: number): [number, number] {
  const ks = legs.filter((l) => l.type !== 'S').map((l) => l.K)
  return [Math.min(spot * 0.85, ...ks.map((k) => k * 0.96)), Math.max(spot * 1.15, ...ks.map((k) => k * 1.04))]
}

export function MiniPayoff({ legs, cost, spot, h = 96 }: { legs: OLeg[]; cost: number; spot: number; h?: number }) {
  const W = 320
  const d = useMemo(() => {
    const [x0, x1] = payoffRange(legs, spot)
    const xs = Array.from({ length: 81 }, (_, i) => x0 + ((x1 - x0) * i) / 80)
    const ys = xs.map((s) => valueAt(legs, s) - cost)
    const hi = Math.max(1, ...ys)
    const lo = Math.min(-1, ...ys)
    const sx = (s: number) => ((s - x0) / (x1 - x0)) * W
    const sy = (v: number) => 6 + ((h - 12) * (hi - v)) / (hi - lo)
    const p = ys.map((y, i) => `${i ? 'L' : 'M'}${sx(xs[i]).toFixed(1)} ${sy(y).toFixed(1)}`).join('')
    return { p, z: sy(0), sx, x0, x1 }
  }, [legs, cost, spot, h])
  const id = useMemo(() => Math.random().toString(36).slice(2, 8), [])
  return (
    <svg viewBox={`0 0 ${W} ${h}`} preserveAspectRatio="none" className="block h-[96px] w-full" aria-hidden>
      <defs>
        <clipPath id={`u${id}`}><rect x="0" y="0" width={W} height={Math.max(0, d.z)} /></clipPath>
        <clipPath id={`d${id}`}><rect x="0" y={d.z} width={W} height={Math.max(0, h - d.z)} /></clipPath>
      </defs>
      <path d={`${d.p}L${W} ${d.z}L0 ${d.z}Z`} fill="var(--pos)" fillOpacity=".14" clipPath={`url(#u${id})`} />
      <path d={`${d.p}L${W} ${d.z}L0 ${d.z}Z`} fill="var(--neg)" fillOpacity=".12" clipPath={`url(#d${id})`} />
      <line x1="0" x2={W} y1={d.z} y2={d.z} stroke="var(--line-strong)" vectorEffect="non-scaling-stroke" />
      <line x1={d.sx(spot)} x2={d.sx(spot)} y1="0" y2={h} stroke="var(--ink)" strokeOpacity=".35" strokeDasharray="2 3" vectorEffect="non-scaling-stroke" />
      <path d={d.p} fill="none" stroke="var(--accent)" strokeWidth="1.75" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

export const setCost = (legs: OLeg[], perShareNet: number, mult: number) => ({ legs: legs.map((l) => ({ ...l, qty: l.qty * mult })), cost: perShareNet * MULT * mult })

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={clsx('rounded-xl border border-line bg-surface', className)}>{children}</section>
}
