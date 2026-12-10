import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { roundK, strikeStep } from '../../lib/market'
import { money, pl, type Analysis, type Ctx, type Leg } from './model'

type Props = {
  c: Ctx
  A: Analysis
  half: number // half range, fraction of spot
  onDragStart: () => void
  onDrag: (id: string, K: number) => void
}

const PAD = { l: 58, r: 14, t: 14, b: 30 }
const LANE = 26 // strike marker lane height under the axis

function niceStep(span: number) {
  const raw = span / 5
  const p = Math.pow(10, Math.floor(Math.log10(raw)))
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw) ?? raw
}
const short = (v: number) => {
  const a = Math.abs(v)
  const s = a >= 10000 ? (a / 1000).toFixed(0) + 'k' : a >= 1000 ? (a / 1000).toFixed(1).replace(/\.0$/, '') + 'k' : a.toFixed(0)
  return v === 0 ? '0' : (v > 0 ? '+' : '−') + s
}

export default function PayoffChart({ c, A, half: halfProp, onDragStart, onDrag }: Props) {
  const { t } = useTranslation()
  const box = useRef<HTMLDivElement>(null)
  const svg = useRef<SVGSVGElement>(null)
  const [W, setW] = useState(800)
  const [hover, setHover] = useState<number | null>(null) // x in px
  const [drag, setDrag] = useState<string | null>(null)
  const [frozen, setFrozen] = useState(halfProp)
  const half = drag ? frozen : halfProp // keep the x scale still while a strike is dragged

  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setW(Math.max(300, Math.round(e.contentRect.width))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const narrow = W < 560
  const H = narrow ? 300 : 380
  const plotB = H - PAD.b - LANE
  const S = c.t.S
  const x0 = S * (1 - half)
  const x1 = S * (1 + half)
  const sx = (x: number) => PAD.l + ((W - PAD.l - PAD.r) * (x - x0)) / (x1 - x0)
  const inv = (px: number) => x0 + ((px - PAD.l) / (W - PAD.l - PAD.r)) * (x1 - x0)

  const N = Math.min(320, Math.max(120, Math.round(W / 3)))
  const { xs, ex, td } = useMemo(() => {
    const xs: number[] = []
    const ex: number[] = []
    const td: number[] = []
    for (let i = 0; i <= N; i++) {
      const x = x0 + ((x1 - x0) * i) / N
      xs.push(x)
      ex.push(pl(c, x, A.E, 0))
      td.push(pl(c, x, c.st.el, c.st.ivs))
    }
    return { xs, ex, td }
  }, [c, A.E, x0, x1, N])

  // y domain
  let hi = Math.max(0, ...ex, ...td)
  let lo = Math.min(0, ...ex, ...td)
  const span0 = hi - lo || 100
  hi += span0 * 0.1
  lo -= span0 * 0.1
  const yStep = niceStep(hi - lo)
  hi = Math.ceil(hi / yStep) * yStep
  lo = Math.floor(lo / yStep) * yStep
  const sy = (v: number) => PAD.t + ((plotB - PAD.t) * (hi - v)) / (hi - lo || 1)
  const z = sy(0)

  const path = (ys: number[]) => ys.map((y, i) => `${i ? 'L' : 'M'}${sx(xs[i]).toFixed(1)},${sy(y).toFixed(1)}`).join('')
  const dEx = path(ex)
  const area = `${dEx}L${sx(x1)},${z}L${sx(x0)},${z}Z`
  const dTd = path(td)

  const yTicks: number[] = []
  for (let v = lo; v <= hi + 1e-9; v += yStep) yTicks.push(v)
  const xStep = niceStep(x1 - x0)
  const xTicks: number[] = []
  for (let v = Math.ceil(x0 / xStep) * xStep; v <= x1; v += xStep) xTicks.push(+v.toFixed(2))

  // strike markers, stacked when strikes coincide
  const opt = c.st.legs.filter((l) => l.type !== 'S' && !l.off)
  const seen = new Map<number, number>()
  const markers = opt.map((l) => {
    const n = seen.get(l.K) ?? 0
    seen.set(l.K, n + 1)
    return { l, stack: n }
  })

  // drag
  const dragRef = useRef<{ id: string } | null>(null)
  useEffect(() => {
    if (!drag) return
    const step = strikeStep(S)
    const move = (e: PointerEvent) => {
      const r = svg.current?.getBoundingClientRect()
      if (!r || !dragRef.current) return
      const K = roundK(inv(e.clientX - r.left), step)
      onDrag(dragRef.current.id, +K.toFixed(2))
    }
    const up = () => {
      setDrag(null)
      dragRef.current = null
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
  })
  const startDrag = (l: Leg, e: React.PointerEvent) => {
    e.preventDefault()
    e.stopPropagation()
    onDragStart()
    setFrozen(halfProp)
    dragRef.current = { id: l.id }
    setDrag(l.id)
  }

  // hover readout
  const hx = hover != null ? inv(hover) : null
  const hEx = hx != null ? pl(c, hx, A.E, 0) : 0
  const hTd = hx != null ? pl(c, hx, c.st.el, c.st.ivs) : 0
  const em = A.em

  return (
    <div ref={box} className="relative select-none">
      <svg
        ref={svg}
        width={W}
        height={H}
        className="block touch-pan-y"
        onPointerMove={(e) => {
          if (drag) return
          const r = svg.current!.getBoundingClientRect()
          const x = e.clientX - r.left
          setHover(x >= PAD.l && x <= W - PAD.r ? x : null)
        }}
        onPointerLeave={() => setHover(null)}
        role="img"
        aria-label={`${t('calc.stats.maxProfit')} ${isFinite(A.mx) ? money(A.mx) : t('calc.stats.unlimited')}, ${t('calc.stats.maxLoss')} ${isFinite(A.mn) ? money(A.mn) : t('calc.stats.unlimited')}`}
      >
        <defs>
          <clipPath id="pc-up"><rect x={PAD.l} y={PAD.t} width={W} height={Math.max(0, z - PAD.t)} /></clipPath>
          <clipPath id="pc-dn"><rect x={PAD.l} y={z} width={W} height={Math.max(0, plotB - z)} /></clipPath>
          <clipPath id="pc-plot"><rect x={PAD.l} y={PAD.t - 2} width={W - PAD.l - PAD.r} height={plotB - PAD.t + 4} /></clipPath>
        </defs>

        {/* ±1σ band */}
        <rect x={sx(S - em)} y={PAD.t} width={Math.max(0, sx(S + em) - sx(S - em))} height={plotB - PAD.t} fill="var(--ink)" fillOpacity=".035" clipPath="url(#pc-plot)" />
        {[S - em, S + em].map((x) => (
          <line key={x} x1={sx(x)} x2={sx(x)} y1={PAD.t} y2={plotB} stroke="var(--line-strong)" strokeDasharray="1 3" clipPath="url(#pc-plot)" />
        ))}

        {yTicks.map((v) => (
          <g key={v}>
            {v !== 0 && <line x1={PAD.l} x2={W - PAD.r} y1={sy(v)} y2={sy(v)} stroke="var(--line)" />}
            <text x={PAD.l - 10} y={sy(v) + 3.5} textAnchor="end" fontSize="11" fontFamily="var(--font-mono)" fill="var(--dim)">
              {short(v)}
            </text>
          </g>
        ))}
        {xTicks.map((x) => (
          <text key={x} x={sx(x)} y={H - 8} textAnchor="middle" fontSize="11" fontFamily="var(--font-mono)" fill="var(--dim)">
            {x >= 1000 ? x.toFixed(0) : +x.toFixed(2)}
          </text>
        ))}

        <g clipPath="url(#pc-plot)">
          <path d={area} fill="var(--pos)" fillOpacity=".12" clipPath="url(#pc-up)" />
          <path d={area} fill="var(--neg)" fillOpacity=".1" clipPath="url(#pc-dn)" />
          <line x1={PAD.l} x2={W - PAD.r} y1={z} y2={z} stroke="var(--line-strong)" />
          <line x1={sx(S)} x2={sx(S)} y1={PAD.t} y2={plotB} stroke="var(--accent)" strokeOpacity=".6" strokeDasharray="2 3" />
          <path d={dTd} fill="none" stroke="var(--mut)" strokeWidth="1.5" strokeDasharray="4 4" strokeLinejoin="round" />
          <path d={dEx} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" />
          {A.be.map((b) => (
            <g key={b}>
              <line x1={sx(b)} x2={sx(b)} y1={z - 6} y2={z + 6} stroke="var(--ink)" strokeWidth="1.5" />
            </g>
          ))}
        </g>

        {/* spot label */}
        <g transform={`translate(${sx(S)},${PAD.t})`}>
          <rect x={-26} y={-2} width={52} height={17} rx={4} fill="var(--accent)" />
          <text y={10.5} textAnchor="middle" fontSize="10.5" fontFamily="var(--font-mono)" fill="var(--accent-ink)">
            {S.toFixed(S >= 1000 ? 0 : 2)}
          </text>
        </g>

        {/* strike marker lane */}
        <line x1={PAD.l} x2={W - PAD.r} y1={plotB + 0.5} y2={plotB + 0.5} stroke="var(--line)" />
        {markers.map(({ l, stack }) => {
          const x = sx(l.K)
          if (x < PAD.l - 2 || x > W - PAD.r + 2) return null
          const lab = `${l.side > 0 ? '+' : '−'}${l.qty > 1 ? l.qty : ''}${l.type}`
          const w = 14 + lab.length * 6.5
          const y = plotB + 5 // stacked legs at the same strike are offset sideways
          const dx = stack * (w + 2)
          return (
            <g
              key={l.id}
              transform={`translate(${x - w / 2 + dx},${y})`}
              onPointerDown={(e) => startDrag(l, e)}
              className="cursor-ew-resize"
              role="slider"
              aria-label={`${lab} ${l.K}`}
              aria-valuenow={l.K}
            >
              <line x1={w / 2 - dx} x2={w / 2 - dx} y1={-5 - (plotB - PAD.t)} y2={-5} stroke={l.side > 0 ? 'var(--pos)' : 'var(--neg)'} strokeOpacity={drag === l.id ? 0.7 : 0.18} />
              <rect width={w} height={17} rx={4} fill={drag === l.id ? 'var(--ink)' : 'var(--surface-2)'} stroke={l.side > 0 ? 'var(--pos)' : 'var(--neg)'} strokeOpacity=".7" />
              <text x={w / 2} y={12} textAnchor="middle" fontSize="10.5" fontFamily="var(--font-mono)" fill={drag === l.id ? 'var(--bg)' : 'var(--ink)'}>
                {lab}
              </text>
            </g>
          )
        })}

        {/* hover */}
        {hover != null && hx != null && !drag && (
          <g pointerEvents="none">
            <line x1={hover} x2={hover} y1={PAD.t} y2={plotB} stroke="var(--mut)" strokeOpacity=".5" />
            <circle cx={hover} cy={sy(hEx)} r="4" fill="var(--bg)" stroke="var(--accent)" strokeWidth="2" />
            <circle cx={hover} cy={sy(hTd)} r="3.5" fill="var(--bg)" stroke="var(--mut)" strokeWidth="1.75" />
          </g>
        )}
      </svg>

      {/* readout */}
      {hx != null && !drag && (
        <div
          className="pointer-events-none absolute top-3 rounded-lg border border-line-strong bg-surface/95 px-3 py-2 text-[12px] backdrop-blur"
          style={hover! > W / 2 ? { left: PAD.l + 8 } : { right: PAD.r + 8 }}
        >
          <div className="num flex items-baseline gap-2">
            <span className="text-[13px] text-ink">${hx.toFixed(2)}</span>
            <span className={hx >= S ? 'text-pos' : 'text-neg'}>
              {hx >= S ? '+' : '−'}
              {Math.abs(((hx - S) / S) * 100).toFixed(1)}%
            </span>
          </div>
          <div className="mt-1.5 grid grid-cols-[auto_auto] gap-x-4 gap-y-0.5">
            <span className="flex items-center gap-1.5 text-mut"><i className="h-0.5 w-3 bg-accent" />{t('calc.chart.atExpiry')}</span>
            <span className={`num text-right ${hEx >= 0 ? 'text-pos' : 'text-neg'}`}>{money(hEx, true)}</span>
            <span className="flex items-center gap-1.5 text-mut"><i className="h-0 w-3 border-t-[1.5px] border-dashed border-mut" />{c.st.el ? t('calc.chart.after', { n: c.st.el }) : t('calc.chart.today')}</span>
            <span className={`num text-right ${hTd >= 0 ? 'text-pos' : 'text-neg'}`}>{money(hTd, true)}</span>
          </div>
        </div>
      )}
    </div>
  )
}
