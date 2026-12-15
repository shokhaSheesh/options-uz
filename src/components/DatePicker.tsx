import { clsx } from 'clsx'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { Sheet, usePhone } from './controls'
import { fmtDate } from '../lib/market'

const MONTHS: Record<string, string[]> = {
  uz: ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr'],
  ru: ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
}
/** Monday first */
const WEEK: Record<string, string[]> = { uz: ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'], ru: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'], en: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'] }
const iso = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10)

/** "10 noy 2026": own month names, since browsers have no Uzbek ones ("2026 M11 10") */
export const fmtDay = (d: string, lang: string) => fmtDate(d, lang, true)

/** Month grid. Weekends and days outside [min, max] can't be picked. */
function Month({ value, min, max, onPick }: { value: string; min: string; max: string; onPick: (d: string) => void }) {
  const { i18n } = useTranslation()
  const lang = MONTHS[i18n.language] ? i18n.language : 'en'
  const [ym, setYm] = useState(() => {
    const d = new Date(value + 'T00:00:00Z')
    return { y: d.getUTCFullYear(), m: d.getUTCMonth() }
  })
  const first = new Date(Date.UTC(ym.y, ym.m, 1))
  const lead = (first.getUTCDay() + 6) % 7 // Monday first
  const n = new Date(Date.UTC(ym.y, ym.m + 1, 0)).getUTCDate()
  const title = `${MONTHS[lang][ym.m]} ${ym.y}`
  const wd = WEEK[lang]
  const shift = (k: number) => setYm(({ y, m }) => ({ y: m + k < 0 ? y - 1 : m + k > 11 ? y + 1 : y, m: (m + k + 12) % 12 }))
  const canPrev = iso(ym.y, ym.m, 0) >= min
  const canNext = iso(ym.y, ym.m + 1, 1) <= max
  return (
    <div className="w-[288px] max-w-full select-none">
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => shift(-1)} disabled={!canPrev} aria-label="Previous month" className="grid h-9 w-9 place-items-center rounded-md text-mut hover:bg-surface-2 hover:text-ink disabled:opacity-30">
          <ChevronLeft size={16} strokeWidth={1.75} />
        </button>
        <span className="text-[14px] font-medium capitalize">{title}</span>
        <button type="button" onClick={() => shift(1)} disabled={!canNext} aria-label="Next month" className="grid h-9 w-9 place-items-center rounded-md text-mut hover:bg-surface-2 hover:text-ink disabled:opacity-30">
          <ChevronRight size={16} strokeWidth={1.75} />
        </button>
      </div>
      <div className="mt-2 grid grid-cols-7 text-center text-[11px] text-dim">
        {wd.map((w) => <span key={w} className="py-1 capitalize">{w}</span>)}
      </div>
      <div className="grid grid-cols-7 gap-0.5">
        {Array.from({ length: lead }, (_, i) => <span key={'e' + i} />)}
        {Array.from({ length: n }, (_, i) => {
          const d = iso(ym.y, ym.m, i + 1)
          const w = (lead + i) % 7
          const off = d < min || d > max || w > 4
          const on = d === value
          return (
            <button
              key={d}
              type="button"
              disabled={off}
              onClick={() => onPick(d)}
              aria-pressed={on}
              className={clsx('num h-9 rounded-md text-[13px] transition-colors', on ? 'bg-accent text-accent-ink' : off ? 'text-dim/50' : 'text-ink hover:bg-surface-2')}
            >
              {i + 1}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export default function DatePicker({ value, onChange, min, max, label, className }: { value: string; onChange: (d: string) => void; min: string; max: string; label: string; className?: string }) {
  const { i18n } = useTranslation()
  const phone = usePhone()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open || phone) return
    const doc = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', doc)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('mousedown', doc)
      document.removeEventListener('keydown', key)
    }
  }, [open, phone])
  const pick = (d: string) => {
    onChange(d)
    setOpen(false)
  }
  return (
    <div ref={ref} className={clsx('relative', className)}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-haspopup="dialog" aria-expanded={open} aria-label={label} className="flex h-10 w-full items-center gap-2 rounded-lg border border-line-strong bg-bg px-3 text-left text-[14px] transition-colors hover:border-mut">
        <CalendarDays size={15} strokeWidth={1.75} className="text-dim" />
        <span className="num flex-1 truncate">{fmtDay(value, i18n.language)}</span>
      </button>
      {phone ? (
        <Sheet open={open} onClose={() => setOpen(false)} title={label}>
          <div className="flex justify-center px-4 pb-2"><Month value={value} min={min} max={max} onPick={pick} /></div>
        </Sheet>
      ) : (
        open && (
          <div role="dialog" aria-label={label} className="fade-in absolute left-0 top-full z-50 mt-1.5 rounded-xl border border-line-strong bg-surface p-3 shadow-[0_16px_40px_-16px_rgb(0_0_0/0.5)]">
            <Month value={value} min={min} max={max} onPick={pick} />
          </div>
        )
      )}
    </div>
  )
}
