import { clsx } from 'clsx'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight } from 'lucide-react'
import { EXPIRY, N, POP, SPOT, STRATS, X0, X1, curve, indexAt, money, priceAt, stats, type StratKey } from '../../lib/payoff'

const KEYS: StratKey[] = ['ic', 'bp', 'lc', 'fly']
const W = 680, H = 300, P = { l: 52, r: 12, t: 14, b: 26 }
const ease = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2)

function niceRange(ys: number[]) {
  const mx = Math.max(0, ...ys), mn = Math.min(0, ...ys)
  const span = Math.max(mx - mn, 300)
  const step = [100, 200, 250, 500, 1000, 2000].find((s) => span / s <= 5) ?? 2000
  const hi = Math.max(Math.ceil((mx + span * 0.08) / step) * step, step)
  const lo = Math.min(Math.floor((mn - span * 0.08) / step) * step, -step)
  return { lo, hi, step }
}

export default function ProductPanel() {
  const { t } = useTranslation()
  const [k, setK] = useState<StratKey>('ic')
  const target = useMemo(() => curve(STRATS[k]), [k])
  const s = useMemo(() => stats(STRATS[k]), [k])
  const [shown, setShown] = useState(target)
  const [R, setR] = useState(() => niceRange(target))
  const prev = useRef({ ys: target, R: niceRange(target) })
  const [hover, setHover] = useState<number | null>(null)
  const svgRef = useRef<SVGSVGElement>(null)

  useEffect(() => {
    const from = prev.current, rTo = niceRange(target), t0 = performance.now(), dur = 480
    let raf = 0
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / dur), e = ease(p)
      const ys = target.map((v, i) => from.ys[i] + (v - from.ys[i]) * e)
      const r = { lo: from.R.lo + (rTo.lo - from.R.lo) * e, hi: from.R.hi + (rTo.hi - from.R.hi) * e, step: rTo.step }
      setShown(ys)
      setR(r)
      prev.current = { ys, R: r }
      if (p < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target])

  const sx = (i: number) => P.l + ((W - P.l - P.r) * i) / (N - 1)
  const sy = (v: number) => P.t + ((H - P.t - P.b) * (R.hi - v)) / (R.hi - R.lo)
  const d = shown.map((v, i) => `${i ? 'L' : 'M'}${sx(i).toFixed(1)},${sy(v).toFixed(1)}`).join('')
  const z = sy(0)
  const area = `${d}L${sx(N - 1)},${z}L${sx(0)},${z}Z`
  const yTicks: number[] = []
  for (let v = Math.ceil(R.lo / R.step) * R.step; v <= R.hi; v += R.step) yTicks.push(v)
  const xTicks = [190, 210, 230, 250, 270].filter((x) => x > X0 && x < X1)

  const onMove = (clientX: number) => {
    const r = svgRef.current?.getBoundingClientRect()
    if (!r) return
    const x = ((clientX - r.left) / r.width) * W
    setHover(Math.max(0, Math.min(N - 1, Math.round(((x - P.l) / (W - P.l - P.r)) * (N - 1)))))
  }
  const hv = hover != null ? target[hover] : null
  const be = s.breakevens
  const verdict =
    be.length === 2
      ? t('panel.verdict.in', { a: be[0].toFixed(2), b: be[1].toFixed(2) })
      : be.length === 1
        ? t(target[N - 1] > 0 ? 'panel.verdict.above' : 'panel.verdict.below', { a: be[0].toFixed(2) })
        : null
  const legs = STRATS[k]

  return (
    <div className="overflow-hidden rounded-xl border border-line-strong bg-surface">
      {/* toolbar */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-line px-4 py-3 sm:px-5">
        <div className="flex items-baseline gap-2.5">
          <span className="text-[15px] font-semibold">AAPL</span>
          <span className="text-[13px] text-dim max-sm:hidden">Apple Inc.</span>
          <span className="num text-[14px]">{SPOT.toFixed(2)}</span>
          <span className="num text-[13px] text-pos">+1.24%</span>
        </div>
        <div className="flex items-center gap-3 text-[12px] text-dim">
          <span className="flex items-center gap-1.5">
            <i className="h-1.5 w-1.5 rounded-full bg-accent" /> {t('panel.delayed')}
          </span>
          <span className="max-sm:hidden">·</span>
          <span className="max-sm:hidden">{t('panel.example')}</span>
        </div>
        <div role="tablist" aria-label={t('panel.view')} className="-mb-3 flex items-baseline gap-5 overflow-x-auto sm:ml-auto">
          <span className="shrink-0 pb-2.5 text-[12px] text-dim max-sm:hidden">{t('panel.view')}</span>
          {KEYS.map((key) => (
            <button
              key={key}
              role="tab"
              aria-selected={k === key}
              onClick={() => setK(key)}
              className={clsx(
                'whitespace-nowrap border-b-2 pb-2.5 text-[13px] transition-colors',
                k === key ? 'border-accent text-ink' : 'border-transparent text-mut hover:text-ink',
              )}
            >
              {t(`panel.views.${key}`)}
            </button>
          ))}
        </div>
      </div>

      <div className="grid lg:grid-cols-12">
        {/* chart */}
        <div className="border-line p-4 sm:p-5 lg:col-span-8 lg:border-r">
          <div className="flex items-baseline justify-between gap-4 text-[12.5px]">
            <span className="text-dim">
              {t(`panel.strats.${k}`)} · <span className="num">{EXPIRY}</span>
            </span>
            <span className="num min-h-[18px] text-right">
              {hover != null && hv != null ? (
                <>
                  <span className="text-dim">{t('panel.price')} </span>${priceAt(hover).toFixed(2)}{'  '}
                  <span className={hv >= 0 ? 'text-pos' : 'text-neg'}>{money(hv)}</span>
                </>
              ) : (
                <span className="text-dim max-sm:hidden">{t('panel.hint')}</span>
              )}
            </span>
          </div>
          <svg
            ref={svgRef}
            viewBox={`0 0 ${W} ${H}`}
            className="mt-3 block h-auto w-full touch-none select-none"
            role="img"
            aria-label={`${t(`panel.strats.${k}`)}: ${t('panel.maxProfit')} ${s.maxProfit === Infinity ? t('common.unlimited') : money(s.maxProfit)}, ${t('panel.maxLoss')} ${money(s.maxLoss)}`}
            onPointerMove={(e) => onMove(e.clientX)}
            onPointerDown={(e) => onMove(e.clientX)}
            onPointerLeave={() => setHover(null)}
          >
            <defs>
              <clipPath id="pp-up"><rect x="0" y="0" width={W} height={Math.max(0, z)} /></clipPath>
              <clipPath id="pp-dn"><rect x="0" y={z} width={W} height={Math.max(0, H - z)} /></clipPath>
            </defs>
            {yTicks.map((v) => (
              <g key={v}>
                <line x1={P.l} x2={W - P.r} y1={sy(v)} y2={sy(v)} stroke="var(--line)" strokeWidth={v === 0 ? 0 : 1} />
                <text x={P.l - 8} y={sy(v) + 3.5} textAnchor="end" fontSize="10.5" fontFamily="var(--font-mono)" fill="var(--dim)">
                  {v === 0 ? '0' : (v > 0 ? '+' : '−') + Math.abs(v)}
                </text>
              </g>
            ))}
            {xTicks.map((x) => (
              <text key={x} x={sx(indexAt(x))} y={H - 6} textAnchor="middle" fontSize="10.5" fontFamily="var(--font-mono)" fill={x === SPOT ? 'var(--accent-text)' : 'var(--dim)'}>
                {x}
              </text>
            ))}
            <path d={area} fill="var(--pos)" fillOpacity=".12" clipPath="url(#pp-up)" />
            <path d={area} fill="var(--neg)" fillOpacity=".1" clipPath="url(#pp-dn)" />
            <line x1={P.l} x2={W - P.r} y1={z} y2={z} stroke="var(--line-strong)" />
            <line x1={sx(indexAt(SPOT))} x2={sx(indexAt(SPOT))} y1={P.t} y2={H - P.b} stroke="var(--accent)" strokeOpacity=".55" strokeDasharray="2 3" />
            <path d={d} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" />
            {s.breakevens.map((b) => (
              <line key={b} x1={sx(indexAt(b))} x2={sx(indexAt(b))} y1={z - 5} y2={z + 5} stroke="var(--ink)" strokeWidth="1.5" />
            ))}
            {hover != null && (
              <g>
                <line x1={sx(hover)} x2={sx(hover)} y1={P.t} y2={H - P.b} stroke="var(--mut)" strokeOpacity=".5" />
                <circle cx={sx(hover)} cy={sy(shown[hover])} r="4" fill="var(--bg)" stroke="var(--accent)" strokeWidth="2" />
              </g>
            )}
          </svg>
        </div>

        {/* side: figures + legs */}
        <div className="border-t border-line lg:col-span-4 lg:border-t-0">
          <dl className="grid grid-cols-2">
            {[
              [s.net >= 0 ? t('panel.receive') : t('panel.pay'), `$${Math.abs(s.net).toFixed(0)}`, s.net >= 0 ? 'text-pos' : ''],
              [t('panel.pop'), `${POP[k]}%`, ''],
              [t('panel.maxProfit'), s.maxProfit === Infinity ? t('common.unlimited') : `$${Math.abs(s.maxProfit).toFixed(0)}`, 'text-pos'],
              [t('panel.maxLoss'), `$${Math.abs(s.maxLoss).toFixed(0)}`, 'text-neg'],
            ].map(([l, v, c], i) => (
              <div key={l} className={clsx('border-line px-4 py-3.5 sm:px-5', i % 2 === 0 && 'border-r', i < 2 && 'border-b')}>
                <dt className="text-[12px] text-dim">{l}</dt>
                <dd className={clsx('num mt-1 text-[17px]', c)}>{v}</dd>
              </div>
            ))}
          </dl>
          <div className="border-t border-line px-4 py-3.5 sm:px-5">
            <div className="text-[12px] text-dim">{t('panel.legs')}</div>
            <ul className="mt-2 text-[13px]">
              {legs.map((l, i) => (
                <li key={i} className="flex items-baseline justify-between gap-3 border-t border-line py-2 first:border-t-0">
                  <span>
                    <span className={l.s > 0 ? 'text-pos' : 'text-neg'}>{l.s > 0 ? t('panel.buy') : t('panel.sell')}</span>{' '}
                    <span className="num">{Math.abs(l.s)}</span> {l.t === 'C' ? 'call' : 'put'} <span className="num">{l.K}</span>
                  </span>
                  <span className="num text-mut">${l.p.toFixed(2)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 text-[13px] sm:px-5">
        <span className="text-ink">{verdict}</span>
        <Link to={`/calculator?tk=AAPL&s=${k}`} className="inline-flex items-center gap-1.5 text-ink hover:text-accent-text">
          {t('panel.open')} <ArrowRight size={14} strokeWidth={1.75} />
        </Link>
      </div>
    </div>
  )
}
