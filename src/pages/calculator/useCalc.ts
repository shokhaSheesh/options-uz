import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { EXPIRIES, getTicker, nearExp, roundK, strikeStep } from '../../lib/market'
import type { OptType } from '../../lib/engine'
import { blank, decodeState, eMin, encodeState, legsFor, newId, type Ctx, type Leg, type Side, type State } from './model'

const KEY = 'ouz_calc_v2'

/** Opening order: share link (#s=) → landing link (?tk=&s=) → this tab's session → blank (owner's rule: opens clean). */
function initial(): State {
  try {
    const h = new URLSearchParams(location.hash.slice(1)).get('s')
    if (h) {
      const d = decodeState(h)
      if (d) return d
    }
    const q = new URLSearchParams(location.search)
    const tk = q.get('tk')
    const t = tk ? getTicker(tk) : undefined
    if (t) {
      const s = q.get('s') || ''
      return { ...blank(), tk: t.tk, active: s, legs: s ? legsFor(s, t) : [] }
    }
    const saved = sessionStorage.getItem(KEY)
    if (saved) {
      const o = JSON.parse(saved) as State
      if (Array.isArray(o.legs)) return { ...blank(), ...o }
    }
  } catch {
    /* fall through */
  }
  return blank()
}

export function useCalc() {
  const [st, setSt] = useState<State>(initial)
  const hist = useRef<State[]>([])
  const [canUndo, setCanUndo] = useState(false)

  useEffect(() => {
    try {
      sessionStorage.setItem(KEY, JSON.stringify(st))
    } catch {
      /* private mode */
    }
  }, [st])

  // clean the URL once state is loaded from it
  useEffect(() => {
    if (location.search || location.hash) history.replaceState(null, '', location.pathname)
  }, [])

  const cur = useRef(st)
  const apply = (nx: State) => {
    cur.current = nx
    setSt(nx)
  }
  /** commit: push to undo history. live: no history (slider drags, strike drags in progress). */
  const commit = useCallback((f: (s: State) => State) => {
    hist.current.push(cur.current)
    if (hist.current.length > 60) hist.current.shift()
    setCanUndo(true)
    apply(f(cur.current))
  }, [])
  const live = useCallback((f: (s: State) => State) => apply(f(cur.current)), [])
  const mark = useCallback(() => {
    hist.current.push(cur.current)
    setCanUndo(true)
  }, [])
  const undo = useCallback(() => {
    const p = hist.current.pop()
    if (p) apply(p)
    setCanUndo(hist.current.length > 0)
  }, [])

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        const el = document.activeElement as HTMLElement | null
        if (el && (el.tagName === 'INPUT' || el.tagName === 'SELECT')) return
        e.preventDefault()
        undo()
      }
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [undo])

  const t = getTicker(st.tk)
  const ctx: Ctx | null = useMemo(() => (t ? { t, st } : null), [t, st])

  const actions = useMemo(
    () => ({
      setTicker: (tk: string) =>
        commit((s) => {
          const nt = getTicker(tk)
          if (!nt) return s
          return { ...s, tk: nt.tk, legs: s.active ? legsFor(s.active, nt) : [], el: 0, ivs: 0, range: null }
        }),
      preset: (id: string) =>
        commit((s) => {
          const nt = getTicker(s.tk)
          return nt ? { ...s, active: id, legs: legsFor(id, nt), el: 0, range: null } : s
        }),
      addLeg: (side: Side, type: OptType) =>
        commit((s) => {
          const nt = getTicker(s.tk)
          if (!nt) return s
          const opt = s.legs.filter((l) => l.type !== 'S')
          const exp = opt.length ? opt.reduce((a, l) => (l.exp < a ? l.exp : a), opt[0].exp) : nearExp(35)
          const leg: Leg = { id: newId(), side, type, K: type === 'S' ? 0 : roundK(nt.S, strikeStep(nt.S)), qty: type === 'S' ? 100 : 1, exp }
          return { ...s, active: '', legs: [...s.legs, leg] }
        }),
      updateLeg: (id: string, patch: Partial<Leg>, isLive = false) =>
        (isLive ? live : commit)((s) => ({ ...s, active: '', legs: s.legs.map((l) => (l.id === id ? { ...l, ...patch } : l)) })),
      removeLeg: (id: string) => commit((s) => ({ ...s, active: '', legs: s.legs.filter((l) => l.id !== id) })),
      /** move the whole position to another expiry, keeping calendar gaps */
      setExpiry: (date: string) =>
        commit((s) => {
          const idx = (d: string) => EXPIRIES.findIndex((e) => e.date === d)
          const opt = s.legs.filter((l) => l.type !== 'S')
          if (!opt.length) return s
          const base = opt.reduce((a, l) => (l.exp < a ? l.exp : a), opt[0].exp)
          const shift = idx(date) - idx(base)
          return {
            ...s,
            el: 0,
            legs: s.legs.map((l) => (l.type === 'S' ? l : { ...l, exp: EXPIRIES[Math.min(EXPIRIES.length - 1, Math.max(0, idx(l.exp) + shift))].date })),
          }
        }),
      setPx: (px: State['px']) => commit((s) => ({ ...s, px })),
      setEl: (el: number) => live((s) => ({ ...s, el })),
      setIvs: (ivs: number) => live((s) => ({ ...s, ivs })),
      setRange: (range: number | null) => live((s) => ({ ...s, range })),
      reset: () => commit(() => blank()),
      shareUrl: () => `${location.origin}/calculator#s=${encodeState(st)}`,
    }),
    [commit, live, st],
  )

  const E = eMin(st.legs)
  return { st, t, ctx, E, canUndo, undo, mark, ...actions }
}
export type Calc = ReturnType<typeof useCalc>
