import { useEffect, useState } from 'react'

/** Font presets for the whole app. CSS lives in index.css under :root[data-font]. */
export type FontId = 'editorial' | 'modern' | 'technical'
export const FONT_IDS: FontId[] = ['editorial', 'modern', 'technical']

const G = 'https://fonts.googleapis.com/css2?display=swap&family='
/** Extra stylesheets each preset needs; editorial is already in index.html */
const HREF: Record<FontId, string | null> = {
  editorial: null,
  modern: `${G}Inter:wght@400;500;600;700&family=Inter+Tight:wght@500;600;700&family=JetBrains+Mono:wght@400;500`,
  technical: `${G}Geist:wght@400;500;600;700&family=Geist+Mono:wght@400;500`,
}
/** What each preset uses, for the menu */
export const FONT_META: Record<FontId, { display: string; body: string; mono: string; displayWeight: number }> = {
  editorial: { display: '"Source Serif 4", serif', body: '"Onest", sans-serif', mono: '"IBM Plex Mono", monospace', displayWeight: 400 },
  modern: { display: '"Inter Tight", sans-serif', body: '"Inter", sans-serif', mono: '"JetBrains Mono", monospace', displayWeight: 600 },
  technical: { display: '"Geist", sans-serif', body: '"Geist", sans-serif', mono: '"Geist Mono", monospace', displayWeight: 500 },
}
export const FONT_NAMES: Record<FontId, string> = {
  editorial: 'Source Serif · Onest',
  modern: 'Inter · JetBrains Mono',
  technical: 'Geist · Geist Mono',
}

const KEY = 'ouz_font'
const isFont = (v: unknown): v is FontId => FONT_IDS.includes(v as FontId)

export function loadFont(id: FontId) {
  const href = HREF[id]
  if (!href || document.querySelector(`link[data-font="${id}"]`)) return
  const l = document.createElement('link')
  l.rel = 'stylesheet'
  l.href = href
  l.dataset.font = id
  document.head.appendChild(l)
}

export function currentFont(): FontId {
  const v = document.documentElement.dataset.font
  return isFont(v) ? v : 'editorial'
}

const listeners = new Set<(f: FontId) => void>()

export function setFont(id: FontId) {
  loadFont(id)
  if (id === 'editorial') delete document.documentElement.dataset.font
  else document.documentElement.dataset.font = id
  try {
    localStorage.setItem(KEY, id)
  } catch {
    /* ignore */
  }
  listeners.forEach((f) => f(id))
}

export function useFont() {
  const [font, set] = useState<FontId>(currentFont)
  useEffect(() => {
    listeners.add(set)
    return () => void listeners.delete(set)
  }, [])
  return [font, setFont] as const
}
