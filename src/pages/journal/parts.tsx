import { clsx } from 'clsx'
import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { fmtDate } from '../../lib/market'
import { TODAY, diffDays, type Trade } from './data'

const KEY = 'ouz_jr_follow'
const DEFAULT_FOLLOW = ['dilnoza.options', 'bekzod.calls']

let followers: ((l: string[]) => void)[] = []
let cur: string[] | null = null
const read = () => {
  if (cur) return cur
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    cur = Array.isArray(v) ? v : DEFAULT_FOLLOW
  } catch {
    cur = DEFAULT_FOLLOW
  }
  return cur
}

/** who you follow; shared by every component on the page */
export function useFollow() {
  const [list, setList] = useState<string[]>(read)
  useEffect(() => {
    followers.push(setList)
    return () => {
      followers = followers.filter((x) => x !== setList)
    }
  }, [])
  const toggle = useCallback((h: string) => {
    const l = read()
    cur = l.includes(h) ? l.filter((x) => x !== h) : [...l, h]
    localStorage.setItem(KEY, JSON.stringify(cur))
    followers.forEach((f) => f(cur!))
  }, [])
  return { list, toggle, has: (h: string) => list.includes(h) }
}

export function Avatar({ name, hue, size = 40 }: { name: string; hue: number; size?: number }) {
  const init = name
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
  return (
    <span
      aria-hidden
      className="grid flex-none place-items-center rounded-full font-medium"
      style={{ width: size, height: size, fontSize: size * 0.38, background: `hsl(${hue} 55% 50% / 0.16)`, color: `hsl(${hue} 60% 42%)` }}
    >
      {init}
    </span>
  )
}

export function FollowBtn({ on, onClick, size = 'sm', className }: { on: boolean; onClick: () => void; size?: 'sm' | 'md'; className?: string }) {
  const { t } = useTranslation()
  return (
    <button
      type="button"
      onClick={(e) => (e.preventDefault(), e.stopPropagation(), onClick())}
      aria-pressed={on}
      className={clsx(
        'inline-flex flex-none items-center justify-center rounded-lg border font-medium transition-colors',
        size === 'sm' ? 'h-8 px-3 text-[12.5px]' : 'h-10 px-4 text-[14px]',
        on ? 'border-line-strong text-mut hover:border-neg/50 hover:text-neg' : size === 'md' ? 'border-accent bg-accent text-accent-ink hover:brightness-105' : 'border-accent/60 text-accent-text hover:bg-accent/10',
        className,
      )}
    >
      {on ? t('jr.following') : t('jr.follow')}
    </button>
  )
}

/** small line of the account value */
export function Spark({ pts, w = 96, h = 28, className }: { pts: { v: number }[]; w?: number; h?: number; className?: string }) {
  if (pts.length < 2) return <span className={clsx('inline-block', className)} style={{ width: w, height: h }} />
  const vs = pts.map((p) => p.v)
  const lo = Math.min(...vs)
  const hi = Math.max(...vs)
  const sy = (v: number) => (hi === lo ? h / 2 : 2 + ((h - 4) * (hi - v)) / (hi - lo))
  const d = vs.map((v, i) => `${i ? 'L' : 'M'}${((i / (vs.length - 1)) * w).toFixed(1)} ${sy(v).toFixed(1)}`).join('')
  const up = vs[vs.length - 1] >= vs[0]
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} className={className} aria-hidden>
      <line x1="0" x2={w} y1={sy(vs[0])} y2={sy(vs[0])} stroke="var(--line-strong)" strokeDasharray="2 3" />
      <path d={d} fill="none" stroke={up ? 'var(--pos)' : 'var(--neg)'} strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  )
}

/** account value over time, as % from the start, with a hover readout */
export function Curve({ pts, start }: { pts: { d: string; v: number }[]; start: number }) {
  const { t, i18n } = useTranslation()
  const [hi, setHi] = useState<number | null>(null)
  const box = useRef<SVGSVGElement>(null)
  const W = 720
  const H = 200
  const ret = pts.map((p) => p.v / start - 1)
  const lo = Math.min(0, ...ret)
  const top = Math.max(0, ...ret)
  const pad = (top - lo) * 0.12 || 0.01
  const y0 = lo - pad
  const y1 = top + pad
  const sx = (i: number) => (pts.length < 2 ? 0 : (i / (pts.length - 1)) * W)
  const sy = (v: number) => (H * (y1 - v)) / (y1 - y0)
  const d = ret.map((v, i) => `${i ? 'L' : 'M'}${sx(i).toFixed(1)} ${sy(v).toFixed(1)}`).join('')
  const k = hi ?? pts.length - 1
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const r = box.current!.getBoundingClientRect()
    setHi(Math.max(0, Math.min(pts.length - 1, Math.round(((e.clientX - r.left) / r.width) * (pts.length - 1)))))
  }
  if (pts.length < 2) return <p className="py-10 text-center text-[13px] text-dim">{t('jr.p.noCurve')}</p>
  const v = ret[k]
  return (
    <div>
      <div className="mb-2 flex items-baseline gap-3 text-[12.5px]">
        <span className="num text-dim">{fmtDate(pts[k].d, i18n.language, true)}</span>
        <span className={clsx('num font-medium', v > 0 ? 'text-pos' : v < 0 ? 'text-neg' : '')}>{pctS(v)}</span>
        <span className="num text-dim">${Math.round(pts[k].v).toLocaleString('en-US')}</span>
      </div>
      <svg ref={box} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" onPointerMove={move} onPointerLeave={() => setHi(null)} className="block h-[180px] w-full touch-pan-y sm:h-[220px]" role="img" aria-label={t('jr.p.curve')}>
        <line x1="0" x2={W} y1={sy(0)} y2={sy(0)} stroke="var(--line-strong)" vectorEffect="non-scaling-stroke" />
        <path d={`${d}L${W} ${sy(0)}L0 ${sy(0)}Z`} fill={ret[ret.length - 1] >= 0 ? 'var(--pos)' : 'var(--neg)'} fillOpacity=".08" />
        <path d={d} fill="none" stroke="var(--accent)" strokeWidth="1.75" vectorEffect="non-scaling-stroke" />
        {hi != null && <line x1={sx(k)} x2={sx(k)} y1="0" y2={H} stroke="var(--ink)" strokeOpacity=".3" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />}
      </svg>
      <div className="mt-1.5 flex justify-between text-[11px] text-dim">
        <span className="num">{fmtDate(pts[0].d, i18n.language)}</span>
        <span className="num">{fmtDate(pts[pts.length - 1].d, i18n.language)}</span>
      </div>
    </div>
  )
}

export const pctS = (v: number, d = 1) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(d)}%`
export const moneyS = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}$${Math.abs(Math.round(v)).toLocaleString('en-US')}`
export const toneOf = (v: number) => (v > 0 ? 'text-pos' : v < 0 ? 'text-neg' : '')

/** "today, 14:09" · "yesterday, 15:29" · "4 Dec, 10:12" */
export function useWhen() {
  const { t, i18n } = useTranslation()
  return (d: string, time?: string) => {
    const n = diffDays(d, TODAY)
    const day = n === 0 ? t('jr.today') : n === 1 ? t('jr.yesterday') : fmtDate(d, i18n.language)
    return time ? `${day}, ${time}` : day
  }
}

/** "+1 230C  −1 240C" */
export function legsText(tr: Trade) {
  return tr.legs.map((l) => (l.type === 'S' ? `${l.qty > 0 ? '+' : '−'}${Math.abs(l.qty)} sh` : `${l.qty > 0 ? '+' : '−'}${Math.abs(l.qty)} ${Number.isInteger(l.K) ? l.K : l.K.toFixed(1)}${l.type}`)).join('  ')
}
