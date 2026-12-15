/* Academy progress, kept in the browser for the prototype (moves to the LMS backend later). */
import { useCallback, useEffect, useState } from 'react'
import { COURSES, PASS, WATCHED, courseOf, itemsOf, type Course, type Item } from './data'

export type Role = 'visitor' | 'student'
export type HwStatus = 'sent' | 'ai' | 'done'
export type Hw = { text: string; pos?: string; at: string; status: HwStatus }
export type Progress = {
  /** share of the video watched, 0..1 (only grows) */
  watch: Record<string, number>
  /** lesson quiz passed */
  quiz: Record<string, boolean>
  /** best topic-test score, 0..1 */
  test: Record<string, number>
  hw: Record<string, Hw>
  last?: { c: string; i: string }
}
const KEY = 'ouz_academy_v1'
const ROLE = 'ouz_role'
const EVT = 'ouz-academy'
const empty = (): Progress => ({ watch: {}, quiz: {}, test: {}, hw: {} })

function read(): Progress {
  try {
    return { ...empty(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }
  } catch {
    return empty()
  }
}

export function useAcademy() {
  const [p, setP] = useState<Progress>(read)
  const [role, setRoleRaw] = useState<Role>(() => (localStorage.getItem(ROLE) === 'visitor' ? 'visitor' : 'student'))
  useEffect(() => {
    const on = () => (setP(read()), setRoleRaw(localStorage.getItem(ROLE) === 'visitor' ? 'visitor' : 'student'))
    window.addEventListener(EVT, on)
    window.addEventListener('storage', on)
    return () => (window.removeEventListener(EVT, on), window.removeEventListener('storage', on))
  }, [])
  const update = useCallback((f: (x: Progress) => void) => {
    const x = read()
    f(x)
    localStorage.setItem(KEY, JSON.stringify(x))
    window.dispatchEvent(new Event(EVT))
  }, [])
  const setRole = (r: Role) => (localStorage.setItem(ROLE, r), window.dispatchEvent(new Event(EVT)))
  const reset = () => (localStorage.removeItem(KEY), window.dispatchEvent(new Event(EVT)))
  return { p, role, setRole, update, reset }
}

export const isDone = (p: Progress, it: Item) => (it.kind === 'test' ? (p.test[it.id] ?? 0) >= PASS : (p.watch[it.id] ?? 0) >= WATCHED && !!p.quiz[it.id])

export type State = 'done' | 'current' | 'open' | 'locked' | 'paid'
/** visitors get the free course and the first lesson of every other course */
export function stateOf(c: Course, idx: number, p: Progress, role: Role): State {
  const list = itemsOf(c)
  const it = list[idx].item
  if (role === 'visitor' && !c.free && idx > 0) return 'paid'
  if (isDone(p, it)) return 'done'
  if (idx > 0 && !isDone(p, list[idx - 1].item)) return 'locked'
  const started = it.kind === 'lesson' ? (p.watch[it.id] ?? 0) > 0 : p.test[it.id] != null
  return started ? 'current' : 'open'
}

export function courseProgress(c: Course, p: Progress) {
  const list = itemsOf(c)
  const done = list.filter((x) => isDone(p, x.item)).length
  return { done, total: list.length, share: list.length ? done / list.length : 0 }
}

/** where to continue: the last opened item if still unfinished, else the first unfinished one */
export function resumeOf(p: Progress, role: Role): { c: Course; idx: number } | null {
  const tryCourse = (c: Course) => {
    const list = itemsOf(c)
    const idx = list.findIndex((_, i) => !['done', 'paid'].includes(stateOf(c, i, p, role)))
    return idx >= 0 ? { c, idx } : null
  }
  if (p.last) {
    const c = courseOf(p.last.c)
    if (c) {
      const list = itemsOf(c)
      const i = list.findIndex((x) => x.item.id === p.last!.i)
      if (i >= 0 && !isDone(p, list[i].item) && stateOf(c, i, p, role) !== 'paid') return { c, idx: i }
      const n = tryCourse(c)
      if (n) return n
    }
  }
  for (const c of COURSES) {
    if (c.soon) continue
    const n = tryCourse(c)
    if (n) return n
  }
  return null
}
