import { useLayoutEffect, useRef, useState } from 'react'
import clsx from 'clsx'

/* Strike ruler (client's own pattern): a scale of strikes with one chip per option leg.
   Drag a chip left/right to change its strike, or tap the scale to move the selected chip there.
   Chips: green = bought, red = sold. Shared by Demo savdo and the Calculator. */

export type RulerLeg = { i: number; K: number; type: 'C' | 'P'; qty: number }

const CHIP_W = 46

export default function StrikeRuler({
  strikes,
  spot,
  legs,
  active,
  onPick,
  onChange,
  label,
  spotLabel,
  range,
  insetL = 0,
  insetR = 0,
  onStart,
  onEnd,
}: {
  strikes: number[]
  spot: number
  legs: RulerLeg[]
  active: number | null
  onPick: (i: number) => void
  onChange: (i: number, K: number) => void
  label: string
  spotLabel: string
  /** fixed price range, e.g. the chart's above, so strikes line up with it */
  range?: [number, number]
  /** left/right space to skip so the scale lines up with a chart's plot area */
  insetL?: number
  insetR?: number
  onStart?: () => void
  onEnd?: () => void
}) {
  const box = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(320)
  const drag = useRef<number | null>(null)

  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => setW(el.clientWidth))
    ro.observe(el)
    setW(el.clientWidth)
    return () => ro.disconnect()
  }, [])

  // the window: ±15% around the price, widened to keep every leg on the scale
  const ks = [...legs.map((l) => l.K), spot]
  const lo0 = range ? range[0] : Math.min(spot * 0.85, ...ks)
  const hi0 = range ? range[1] : Math.max(spot * 1.15, ...ks)
  const visible = strikes.filter((k) => k >= lo0 && k <= hi0)
  const lo = range ? lo0 : (visible[0] ?? lo0)
  const hi = range ? hi0 : (visible[visible.length - 1] ?? hi0)
  const pl = range ? insetL : CHIP_W / 2
  const pr = range ? insetR : CHIP_W / 2
  // chips stay inside the box even when their strike sits at the edge
  const chipLeft = (k: number) => Math.max(pl - 4 - (range ? CHIP_W / 2 : 0), Math.min(w - pr - CHIP_W + 4 + (range ? CHIP_W / 2 : 0), x(k) - CHIP_W / 2))
  const x = (k: number) => pl + ((k - lo) / Math.max(1e-9, hi - lo)) * (w - pl - pr)
  const nearest = (px: number) => {
    const k = lo + ((px - pl) / Math.max(1, w - pl - pr)) * (hi - lo)
    return visible.reduce((a, b) => (Math.abs(b - k) < Math.abs(a - k) ? b : a), visible[0])
  }

  // label every n-th strike so numbers never touch
  const every = Math.max(1, Math.ceil(visible.length / Math.max(2, Math.floor((w - pl - pr) / 44))))

  // chips that would overlap go on a second row
  const rows = new Map<number, number>()
  const ends = [-Infinity, -Infinity]
  ;[...legs].sort((a, b) => a.K - b.K).forEach((l) => {
    const cl = chipLeft(l.K)
    const r = cl >= ends[0] + 2 ? 0 : 1
    rows.set(l.i, r)
    ends[r] = cl + CHIP_W
  })
  const twoRows = [...rows.values()].some((r) => r === 1)
  const chipTop = (r: number) => (twoRows ? (r === 0 ? 26 : 0) : 0)
  const scaleTop = twoRows ? 54 : 28

  const posOf = (e: React.PointerEvent) => e.clientX - (box.current?.getBoundingClientRect().left ?? 0)

  const step = (l: RulerLeg, dir: 1 | -1) => {
    const j = strikes.indexOf(l.K)
    const n = strikes[Math.max(0, Math.min(strikes.length - 1, (j < 0 ? strikes.findIndex((k) => k >= l.K) : j) + dir))]
    if (n != null) onChange(l.i, n)
  }

  return (
    <div
      ref={box}
      role="group"
      aria-label={label}
      className="relative touch-pan-y select-none"
      style={{ height: scaleTop + 34 }}
      onPointerDown={(e) => {
        // tap on the scale: move the selected chip there
        if ((e.target as HTMLElement).dataset.chip || active == null || !legs.some((l) => l.i === active)) return
        onStart?.()
        onChange(active, nearest(posOf(e)))
        onEnd?.()
      }}
    >
      {/* chips */}
      {legs.map((l) => {
        const on = l.i === active
        return (
          <button
            key={l.i}
            type="button"
            data-chip="1"
            aria-label={`${l.qty > 0 ? '+' : '−'} ${l.K} ${l.type === 'C' ? 'Call' : 'Put'}`}
            aria-pressed={on}
            onPointerDown={(e) => {
              e.stopPropagation()
              e.currentTarget.setPointerCapture(e.pointerId)
              drag.current = l.i
              onPick(l.i)
              onStart?.()
            }}
            onPointerMove={(e) => {
              if (drag.current !== l.i) return
              const k = nearest(posOf(e))
              if (k !== l.K) onChange(l.i, k)
            }}
            onPointerUp={() => ((drag.current = null), onEnd?.())}
            onPointerCancel={() => ((drag.current = null), onEnd?.())}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft') (e.preventDefault(), onStart?.(), step(l, -1), onEnd?.())
              if (e.key === 'ArrowRight') (e.preventDefault(), onStart?.(), step(l, 1), onEnd?.())
            }}
            className={clsx(
              'num absolute z-10 flex h-[22px] touch-none cursor-grab items-center justify-center rounded-md text-[11.5px] font-medium shadow-sm transition-[box-shadow] active:cursor-grabbing',
              l.qty > 0 ? 'bg-pos text-white' : 'bg-neg text-white',
              on ? 'ring-2 ring-ink/70 ring-offset-1 ring-offset-surface' : 'opacity-85',
            )}
            style={{ left: chipLeft(l.K), top: chipTop(rows.get(l.i) ?? 0), width: CHIP_W }}
          >
            {l.K}
            {l.type}
          </button>
        )
      })}

      {/* stems from chips to the scale */}
      {legs.map((l) => (
        <span
          key={`s${l.i}`}
          aria-hidden
          className={clsx('absolute w-px', l.qty > 0 ? 'bg-pos/60' : 'bg-neg/60')}
          style={{ left: x(l.K), top: chipTop(rows.get(l.i) ?? 0) + 22, height: scaleTop - chipTop(rows.get(l.i) ?? 0) - 22 + 8 }}
        />
      ))}

      {/* scale */}
      <div className="absolute inset-x-0" style={{ top: scaleTop }}>
        <div className="absolute h-px bg-line-strong" style={{ left: pl, right: pr, top: 8 }} />
        {visible.map((k, j) => {
          const major = j % every === 0
          return (
            <span key={k} aria-hidden className="absolute" style={{ left: x(k), top: major ? 3 : 5 }}>
              <span className={clsx('block w-px -translate-x-1/2', major ? 'h-[11px] bg-mut' : 'h-[7px] bg-line-strong')} />
              {major && <span className="num absolute left-0 top-[13px] -translate-x-1/2 text-[10.5px] text-dim">{k}</span>}
            </span>
          )
        })}
        {/* current price */}
        <span aria-hidden className="absolute" style={{ left: x(spot), top: -scaleTop + 2 }}>
          <span className="block h-full -translate-x-1/2 border-l border-dashed border-accent" style={{ height: scaleTop + 8 }} />
        </span>
      </div>
      <span className="sr-only">{spotLabel}</span>
    </div>
  )
}
