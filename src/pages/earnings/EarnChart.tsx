import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Item } from './data'
import { SCENS, payoff, scenarioValue, sigmaLevels, type Analysis, type Cand, type ScenId } from './analysis'

export type View = 'before' | 'after' | 'expiry'
const H = 300
const PAD = { l: 52, r: 14, t: 16, b: 28 }
const short = (v: number) => (Math.abs(v) >= 1000 ? (v / 1000).toFixed(Math.abs(v) >= 10000 ? 0 : 1) + 'k' : v.toFixed(0))

/** three deliberately different pictures: range before the report, conditional curves after it, exact payoff at expiry */
export default function EarnChart({ x, a, c, view, scens }: { x: Item; a: Analysis; c: Cand; view: View; scens: ScenId[] }) {
  const { t } = useTranslation()
  const box = useRef<HTMLDivElement>(null)
  const [W, setW] = useState(720)
  const [hx, setHx] = useState<number | null>(null)
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setW(Math.max(300, e.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const ks = c.legs.map((l) => l.K)
  const x0 = Math.min(a.b.L, ...ks) * 0.94
  const x1 = Math.max(a.b.U, ...ks) * 1.06
  const N = 160
  const xs = useMemo(() => Array.from({ length: N + 1 }, (_, i) => x0 + ((x1 - x0) * i) / N), [x0, x1])
  const exp = useMemo(() => xs.map((s) => payoff(c, s)), [xs, c])
  const curves = useMemo(() => (view === 'after' ? scens.map((id) => ({ id, ys: xs.map((s) => scenarioValue(x, a, c, id, s)) })) : []), [view, scens, xs, x, a, c])
  const all = [...exp, ...curves.flatMap((k) => k.ys)]
  const hi = Math.max(0, ...all) * 1.12 + 1
  const lo = Math.min(0, ...all) * 1.12 - 1
  const sx = (s: number) => PAD.l + ((W - PAD.l - PAD.r) * (s - x0)) / (x1 - x0)
  const sy = (v: number) => PAD.t + ((H - PAD.t - PAD.b) * (hi - v)) / (hi - lo)
  const path = (ys: number[]) => ys.map((y, i) => `${i ? 'L' : 'M'}${sx(xs[i]).toFixed(1)} ${sy(y).toFixed(1)}`).join('')
  const z = sy(0)
  const step = [50, 100, 200, 250, 500, 1000, 2000, 5000].find((s) => (hi - lo) / s <= 6) ?? 10000
  const yt: number[] = []
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) yt.push(v)
  const xstep = [1, 2, 5, 10, 20, 25, 50, 100].find((s) => (x1 - x0) / s <= 7) ?? 200
  const xt: number[] = []
  for (let v = Math.ceil(x0 / xstep) * xstep; v <= x1; v += xstep) xt.push(v)
  const sig = view === 'before' ? sigmaLevels(x, a.b.dH + 1).slice(0, 2) : []
  const hIdx = hx == null ? null : Math.round(((hx - x0) / (x1 - x0)) * N)

  return (
    <div ref={box} className="relative">
      <svg
        width={W}
        height={H}
        className="block touch-none select-none"
        onPointerMove={(e) => {
          const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect()
          const s = x0 + ((e.clientX - r.left - PAD.l) / (W - PAD.l - PAD.r)) * (x1 - x0)
          setHx(s >= x0 && s <= x1 ? s : null)
        }}
        onPointerLeave={() => setHx(null)}
        role="img"
        aria-label={t(`er.a.view.${view}`)}
      >
        <defs>
          <clipPath id="ec-up"><rect x="0" y="0" width={W} height={Math.max(0, z)} /></clipPath>
          <clipPath id="ec-dn"><rect x="0" y={z} width={W} height={Math.max(0, H - z)} /></clipPath>
        </defs>
        {yt.map((v) => (
          <g key={v}>
            <line x1={PAD.l} x2={W - PAD.r} y1={sy(v)} y2={sy(v)} stroke="var(--line)" />
            <text x={PAD.l - 8} y={sy(v) + 3.5} textAnchor="end" fontSize="11" fontFamily="var(--font-mono)" fill="var(--dim)">{v > 0 ? '+' : ''}{short(v)}</text>
          </g>
        ))}
        {xt.map((v) => (
          <text key={v} x={sx(v)} y={H - 8} textAnchor="middle" fontSize="11" fontFamily="var(--font-mono)" fill="var(--dim)">{v}</text>
        ))}

        {view === 'before' && (
          <>
            <rect x={sx(a.b.L)} y={PAD.t} width={sx(a.b.U) - sx(a.b.L)} height={H - PAD.t - PAD.b} fill="var(--accent)" fillOpacity=".1" />
            <line x1={sx(a.b.L)} x2={sx(a.b.L)} y1={PAD.t} y2={H - PAD.b} stroke="var(--accent)" strokeOpacity=".6" />
            <line x1={sx(a.b.U)} x2={sx(a.b.U)} y1={PAD.t} y2={H - PAD.b} stroke="var(--accent)" strokeOpacity=".6" />
            <rect x={sx(a.lo)} y={PAD.t} width={Math.max(0, sx(a.hi) - sx(a.lo))} height={6} fill="var(--accent)" />
            {sig.map((s) => (
              <g key={s.k} stroke="var(--mut)" strokeOpacity=".5" strokeDasharray="2 4">
                <line x1={sx(s.lo)} x2={sx(s.lo)} y1={PAD.t} y2={H - PAD.b} />
                <line x1={sx(s.hi)} x2={sx(s.hi)} y1={PAD.t} y2={H - PAD.b} />
              </g>
            ))}
            <path d={path(exp)} fill="none" stroke="var(--mut)" strokeOpacity=".55" strokeWidth="1.25" strokeDasharray="5 4" />
          </>
        )}
        {view === 'expiry' && (
          <>
            <path d={`${path(exp)}L${sx(x1)} ${z}L${sx(x0)} ${z}Z`} fill="var(--pos)" fillOpacity=".13" clipPath="url(#ec-up)" />
            <path d={`${path(exp)}L${sx(x1)} ${z}L${sx(x0)} ${z}Z`} fill="var(--neg)" fillOpacity=".1" clipPath="url(#ec-dn)" />
            <path d={path(exp)} fill="none" stroke="var(--accent)" strokeWidth="2.25" strokeLinejoin="round" />
            {c.be.filter((b) => b > x0 && b < x1).map((b) => <line key={b} x1={sx(b)} x2={sx(b)} y1={z - 6} y2={z + 6} stroke="var(--ink)" strokeWidth="1.5" />)}
          </>
        )}
        {view === 'after' &&
          curves.map((k) => (
            <path key={k.id} d={path(k.ys)} fill="none" stroke={k.id === 'crushFull' ? 'var(--accent)' : 'var(--mut)'} strokeOpacity={k.id === 'crushFull' ? 1 : 0.4 + 0.1 * SCENS.indexOf(k.id) / 2} strokeWidth={k.id === 'crushFull' ? 2.25 : 1.25} strokeDasharray={k.id.startsWith('bg') ? '6 4' : k.id.startsWith('skew') ? '2 3' : undefined} />
          ))}

        <line x1={PAD.l} x2={W - PAD.r} y1={z} y2={z} stroke="var(--line-strong)" />
        <line x1={sx(x.S)} x2={sx(x.S)} y1={PAD.t} y2={H - PAD.b} stroke="var(--ink)" strokeOpacity=".35" strokeDasharray="2 3" />
        <text x={sx(x.S)} y={PAD.t - 4} textAnchor="middle" fontSize="10.5" fontFamily="var(--font-mono)" fill="var(--mut)">{x.S.toFixed(2)}</text>
        {hIdx != null && <line x1={sx(xs[hIdx])} x2={sx(xs[hIdx])} y1={PAD.t} y2={H - PAD.b} stroke="var(--mut)" strokeOpacity=".5" />}
      </svg>
      {hIdx != null && (
        <div className="pointer-events-none absolute right-3 top-3 rounded-lg border border-line-strong bg-surface/95 px-3 py-2 text-[12px] backdrop-blur">
          <div className="num text-ink">${xs[hIdx].toFixed(2)}</div>
          {view === 'after' ? (
            curves.map((k) => (
              <div key={k.id} className="flex justify-between gap-4 text-mut">
                {t(`er.scen.${k.id}`)} <span className={`num ${k.ys[hIdx] >= 0 ? 'text-pos' : 'text-neg'}`}>{k.ys[hIdx] >= 0 ? '+' : '−'}${Math.abs(k.ys[hIdx]).toFixed(0)}</span>
              </div>
            ))
          ) : (
            <div className="flex justify-between gap-4 text-mut">
              {t('er.a.atExpiry')} <span className={`num ${exp[hIdx] >= 0 ? 'text-pos' : 'text-neg'}`}>{exp[hIdx] >= 0 ? '+' : '−'}${Math.abs(exp[hIdx]).toFixed(0)}</span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
