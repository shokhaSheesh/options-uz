import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { clsx } from 'clsx'
import { Check, Type } from 'lucide-react'
import { FONT_IDS, FONT_META, FONT_NAMES, loadFont, useFont, type FontId } from '../lib/fonts'
import { Sheet, usePhone } from './controls'

/** Header button that switches the app's font preset. Menu on desktop, bottom sheet on phones. */
export function FontSwitch({ className }: { className?: string }) {
  const { t } = useTranslation()
  const [font, setFont] = useFont()
  const [open, setOpen] = useState(false)
  const phone = usePhone()
  const root = useRef<HTMLDivElement>(null)
  const label = `${t('font.title')}: ${t(`font.${font}.t`)}`

  useEffect(() => {
    if (!open) return
    FONT_IDS.forEach(loadFont) // so each preview shows its real face
    if (phone) return
    const out = (e: MouseEvent) => root.current && !root.current.contains(e.target as Node) && setOpen(false)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', out)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', out)
      document.removeEventListener('keydown', esc)
    }
  }, [open, phone])

  const pick = (id: FontId) => {
    setFont(id)
    setOpen(false)
  }

  const list = (
    <div role="listbox" aria-label={t('font.title')} className="grid gap-1 p-1.5">
      {FONT_IDS.map((id) => {
        const m = FONT_META[id]
        const on = id === font
        return (
          <button
            key={id}
            type="button"
            role="option"
            aria-selected={on}
            onClick={() => pick(id)}
            className={clsx('flex items-start gap-3 rounded-lg p-3 text-left transition-colors', on ? 'bg-surface-2' : 'hover:bg-surface-2')}
          >
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline justify-between gap-2">
                <span className="text-[12.5px] text-mut">{t(`font.${id}.t`)}</span>
                <span className="truncate text-[11.5px] text-dim">{FONT_NAMES[id]}</span>
              </span>
              <span className="mt-1.5 block text-[22px] leading-tight text-ink" style={{ fontFamily: m.display, fontWeight: m.displayWeight, letterSpacing: m.displayWeight > 400 ? '-0.03em' : '-0.02em' }}>
                {t('font.sample')}
              </span>
              <span className="mt-1 flex items-baseline justify-between gap-3 text-[13px] text-mut" style={{ fontFamily: m.body }}>
                <span className="truncate">{t(`font.${id}.d`)}</span>
                <span className="shrink-0 text-ink" style={{ fontFamily: m.mono, fontVariantNumeric: 'tabular-nums' }}>$1,284.50</span>
              </span>
            </span>
            <Check size={15} strokeWidth={2} className={clsx('mt-0.5 shrink-0 text-accent-text', !on && 'invisible')} />
          </button>
        )
      })}
    </div>
  )

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-label={label}
        title={label}
        aria-expanded={open}
        className={clsx('grid h-8 w-8 place-items-center rounded-md text-dim transition-colors hover:text-ink', open && 'text-ink', className)}
      >
        <Type size={15} strokeWidth={1.75} />
      </button>
      {phone ? (
        <Sheet open={open} onClose={() => setOpen(false)} title={t('font.title')}>
          {list}
        </Sheet>
      ) : (
        open && (
          <div className="absolute right-0 top-10 z-[60] w-[340px] rounded-xl border border-line-strong bg-surface shadow-[0_20px_50px_-20px_rgb(0_0_0/0.45)]">
            <div className="border-b border-line px-4 py-2.5 text-[12.5px] text-dim">{t('font.title')}</div>
            {list}
          </div>
        )
      )}
    </div>
  )
}
