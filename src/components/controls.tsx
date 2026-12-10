/**
 * Custom form controls. No native <select>, number spinners, range or checkbox chrome:
 * everything is drawn in the product's own style and works with mouse, touch and keyboard.
 */
import { clsx } from 'clsx'
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown, Minus, Plus, X } from 'lucide-react'

/* ── Select ── */
export type Opt<T> = { value: T; label: ReactNode; hint?: ReactNode; mark?: boolean }

export function Select<T extends string | number>({
  value,
  options,
  onChange,
  label,
  className,
  buttonClass,
  menuWidth,
  bare,
}: {
  value: T
  options: Opt<T>[]
  onChange: (v: T) => void
  label: string
  className?: string
  buttonClass?: string
  menuWidth?: number
  bare?: boolean // no own border (used inside a group)
}) {
  const [open, setOpen] = useState(false)
  const [hi, setHi] = useState(0)
  const [up, setUp] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const id = useId()
  const cur = options.find((o) => o.value === value)

  const openMenu = () => {
    const r = root.current?.getBoundingClientRect()
    if (r) setUp(window.innerHeight - r.bottom < 280 && r.top > 280)
    setHi(Math.max(0, options.findIndex((o) => o.value === value)))
    setOpen(true)
  }
  useLayoutEffect(() => {
    if (!open || !list.current) return
    const el = list.current.children[hi] as HTMLElement | undefined
    el?.scrollIntoView({ block: 'nearest' })
  }, [open, hi])
  useLayoutEffect(() => {
    // center the selected option on open
    if (!open || !list.current) return
    const el = list.current.children[options.findIndex((o) => o.value === value)] as HTMLElement | undefined
    if (el) list.current.scrollTop = el.offsetTop - list.current.clientHeight / 2 + el.clientHeight / 2
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  useEffect(() => {
    if (!open) return
    const off = (e: MouseEvent) => !root.current?.contains(e.target as Node) && setOpen(false)
    document.addEventListener('mousedown', off)
    return () => document.removeEventListener('mousedown', off)
  }, [open])

  const choose = (i: number) => {
    const o = options[i]
    if (o) onChange(o.value)
    setOpen(false)
  }
  const onKey = (e: React.KeyboardEvent) => {
    if (!open && ['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
      e.preventDefault()
      openMenu()
      return
    }
    if (!open) return
    if (e.key === 'ArrowDown') (e.preventDefault(), setHi((h) => Math.min(h + 1, options.length - 1)))
    else if (e.key === 'ArrowUp') (e.preventDefault(), setHi((h) => Math.max(h - 1, 0)))
    else if (e.key === 'Enter' || e.key === ' ') (e.preventDefault(), choose(hi))
    else if (e.key === 'Escape' || e.key === 'Tab') setOpen(false)
  }

  return (
    <div ref={root} className={clsx('relative', className)}>
      <button
        type="button"
        role="combobox"
        aria-label={label}
        aria-expanded={open}
        aria-controls={id}
        aria-haspopup="listbox"
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={onKey}
        className={clsx(
          'flex h-8 w-full items-center justify-between gap-1.5 text-[13px] text-ink outline-none transition-colors',
          bare ? 'px-1.5 hover:bg-surface-2' : 'rounded-md border border-line bg-bg px-2.5 hover:border-line-strong focus-visible:border-mut',
          open && !bare && 'border-mut',
          buttonClass,
        )}
      >
        <span className="truncate">{cur?.label ?? '—'}</span>
        <ChevronDown size={13} strokeWidth={1.75} className={clsx('shrink-0 text-dim transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <ul
          ref={list}
          id={id}
          role="listbox"
          aria-label={label}
          style={{ minWidth: menuWidth }}
          className={clsx(
            'absolute left-0 z-40 max-h-[244px] w-full overflow-y-auto overscroll-contain rounded-lg border border-line-strong bg-surface p-1 shadow-[0_18px_40px_-14px_rgb(0_0_0/0.45)]',
            up ? 'bottom-full mb-1.5' : 'top-full mt-1.5',
          )}
        >
          {options.map((o, i) => {
            const sel = o.value === value
            return (
              <li
                key={String(o.value)}
                role="option"
                aria-selected={sel}
                onMouseEnter={() => setHi(i)}
                onMouseDown={(e) => (e.preventDefault(), choose(i))}
                className={clsx(
                  'flex h-8 cursor-pointer items-center gap-2 rounded-md px-2 text-[13px]',
                  i === hi && 'bg-surface-2',
                  sel ? 'text-ink' : 'text-mut',
                )}
              >
                <Check size={13} strokeWidth={2} className={clsx('shrink-0', sel ? 'text-accent-text' : 'invisible')} />
                <span className="num flex-1 whitespace-nowrap">{o.label}</span>
                {o.mark && <i className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-hidden />}
                {o.hint != null && <span className="num shrink-0 text-[11.5px] text-dim">{o.hint}</span>}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

/* ── Stepper: [−] value [+] ── */
export function Stepper({
  value,
  onChange,
  step = 1,
  min = -Infinity,
  max = Infinity,
  label,
  format = (v) => String(v),
  className,
  children,
}: {
  value: number
  onChange: (v: number) => void
  step?: number
  min?: number
  max?: number
  label: string
  format?: (v: number) => string
  className?: string
  children?: ReactNode // optional custom middle (e.g. a Select)
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const clamp = (v: number) => Math.min(max, Math.max(min, v))
  const bump = (d: number) => onChange(clamp(+(value + d * step).toFixed(4)))
  const commit = () => {
    if (draft != null && draft.trim() !== '' && isFinite(+draft)) onChange(clamp(+draft))
    setDraft(null)
  }
  const btnCls = 'grid h-full w-6 shrink-0 place-items-center text-dim transition-colors hover:bg-surface-2 hover:text-ink disabled:opacity-30 disabled:hover:bg-transparent'
  return (
    <div className={clsx('flex h-8 items-stretch rounded-md border border-line bg-bg focus-within:border-mut', className)}>
      <button type="button" aria-label={`${label} −`} onClick={() => bump(-1)} disabled={value - step < min} className={clsx(btnCls, 'rounded-l-[5px]')}>
        <Minus size={12} strokeWidth={2} />
      </button>
      {children ?? (
        <input
          aria-label={label}
          inputMode="decimal"
          value={draft ?? format(value)}
          onFocus={(e) => (setDraft(String(value)), e.target.select())}
          onChange={(e) => setDraft(e.target.value.replace(',', '.'))}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') (e.currentTarget as HTMLInputElement).blur()
            if (e.key === 'ArrowUp') (e.preventDefault(), bump(1))
            if (e.key === 'ArrowDown') (e.preventDefault(), bump(-1))
          }}
          className="num w-full min-w-0 border-x border-line bg-transparent text-center text-[13px] text-ink outline-none"
        />
      )}
      <button type="button" aria-label={`${label} +`} onClick={() => bump(1)} disabled={value + step > max} className={clsx(btnCls, 'rounded-r-[5px]')}>
        <Plus size={12} strokeWidth={2} />
      </button>
    </div>
  )
}

/* ── Slider ── */
export function Slider({
  value,
  min,
  max,
  onChange,
  onStart,
  label,
  center,
}: {
  value: number
  min: number
  max: number
  onChange: (v: number) => void
  onStart?: () => void
  label: string
  center?: number // fill from this value instead of from min (e.g. IV change from 0)
}) {
  const track = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState(false)
  const span = max - min || 1
  const pct = (v: number) => ((v - min) / span) * 100
  const at = useCallback(
    (clientX: number) => {
      const r = track.current!.getBoundingClientRect()
      const v = Math.round(min + Math.min(1, Math.max(0, (clientX - r.left) / r.width)) * span)
      onChange(v)
    },
    [min, span, onChange],
  )
  useEffect(() => {
    if (!drag) return
    const mv = (e: PointerEvent) => at(e.clientX)
    const up = () => setDrag(false)
    window.addEventListener('pointermove', mv)
    window.addEventListener('pointerup', up)
    return () => {
      window.removeEventListener('pointermove', mv)
      window.removeEventListener('pointerup', up)
    }
  }, [drag, at])
  const from = center != null ? pct(center) : 0
  const to = pct(value)
  return (
    <div
      ref={track}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      onPointerDown={(e) => {
        e.preventDefault()
        ;(e.currentTarget as HTMLElement).focus()
        onStart?.()
        setDrag(true)
        at(e.clientX)
      }}
      onKeyDown={(e) => {
        const d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0
        if (!d) return
        e.preventDefault()
        onStart?.()
        onChange(Math.min(max, Math.max(min, value + d)))
      }}
      className="group relative flex h-6 cursor-pointer touch-none items-center outline-none"
    >
      <div className="relative h-[3px] w-full rounded-full bg-line-strong">
        <div className="absolute inset-y-0 rounded-full bg-accent" style={{ left: `${Math.min(from, to)}%`, width: `${Math.abs(to - from)}%` }} />
        {center != null && <div className="absolute top-1/2 h-2 w-px -translate-y-1/2 bg-dim" style={{ left: `${from}%` }} />}
      </div>
      <div
        className={clsx(
          'absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-accent bg-bg transition-shadow',
          'group-focus-visible:shadow-[0_0_0_4px_var(--accent-soft)]',
          drag && 'shadow-[0_0_0_5px_var(--accent-soft)]',
        )}
        style={{ left: `${to}%` }}
      />
    </div>
  )
}

/* ── Checkbox ── */
export function Checkbox({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      title={label}
      onClick={() => onChange(!checked)}
      className={clsx(
        'grid h-4 w-4 shrink-0 place-items-center rounded-[4px] border transition-colors',
        checked ? 'border-accent bg-accent text-accent-ink' : 'border-line-strong bg-bg hover:border-mut',
      )}
    >
      {checked && <Check size={11} strokeWidth={3} />}
    </button>
  )
}

/* ── Segmented ── */
export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: ReactNode; title?: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex shrink-0 rounded-md border border-line p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          title={o.title}
          onClick={() => onChange(o.value)}
          className={clsx('h-7 shrink-0 whitespace-nowrap rounded px-2.5 text-[12.5px] transition-colors', value === o.value ? 'bg-surface-2 text-ink' : 'text-mut hover:text-ink')}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/* ── InfoTip: a small "?" that explains a term on hover, focus or tap ── */
export function InfoTip({ text, align = 'center', className }: { text: ReactNode; align?: 'center' | 'left' | 'right'; className?: string }) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLSpanElement>(null)
  const id = useId()
  useEffect(() => {
    if (!open) return
    const off = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', off)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('pointerdown', off)
      document.removeEventListener('keydown', esc)
    }
  }, [open])
  return (
    <span ref={root} className={clsx('relative inline-flex align-middle', className)} onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button
        type="button"
        aria-describedby={open ? id : undefined}
        aria-label="?"
        onClick={(e) => (e.stopPropagation(), setOpen((o) => !o))}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        className="grid h-3.5 w-3.5 place-items-center rounded-full border border-line-strong text-[9px] font-semibold leading-none text-dim transition-colors hover:border-mut hover:text-ink"
      >
        ?
      </button>
      {open && (
        <span
          id={id}
          role="tooltip"
          className={clsx(
            'absolute bottom-full z-50 mb-2 w-[240px] rounded-lg border border-line-strong bg-surface px-3 py-2.5 text-left text-[12.5px] font-normal normal-case leading-snug tracking-normal text-mut shadow-[0_16px_36px_-12px_rgb(0_0_0/0.45)]',
            align === 'center' && 'left-1/2 -translate-x-1/2',
            align === 'left' && '-left-2',
            align === 'right' && '-right-2',
          )}
        >
          {text}
        </span>
      )}
    </span>
  )
}

/* ── media query hook ── */
export function useMedia(query: string) {
  const [m, setM] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const f = () => setM(mq.matches)
    f()
    mq.addEventListener('change', f)
    return () => mq.removeEventListener('change', f)
  }, [query])
  return m
}
/** phones get app-style UI (bottom sheets, tab bar) */
export const usePhone = () => useMedia('(max-width: 767px)')

/* ── Sheet: app-style bottom sheet for phones ── */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode }) {
  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', esc)
    return () => {
      document.body.style.overflow = prev
      document.removeEventListener('keydown', esc)
    }
  }, [open, onClose])
  if (!open) return null
  return createPortal(
    <div className="fixed inset-0 z-[70]">
      <div className="fade-in absolute inset-0 bg-black/45" onClick={onClose} aria-hidden />
      <div role="dialog" aria-modal="true" className="sheet-up absolute inset-x-0 bottom-0 flex max-h-[88vh] flex-col rounded-t-2xl border-t border-line-strong bg-surface shadow-[0_-20px_50px_-20px_rgb(0_0_0/0.5)]">
        <div className="flex-none px-4 pb-2 pt-2.5">
          <div className="mx-auto h-1 w-10 rounded-full bg-line-strong" />
          {title && (
            <div className="mt-2 flex items-center justify-between">
              <h2 className="text-[16px] font-medium">{title}</h2>
              <button type="button" onClick={onClose} aria-label="Close" className="-mr-2 grid h-10 w-10 place-items-center text-mut">
                <X size={18} strokeWidth={1.75} />
              </button>
            </div>
          )}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[max(16px,env(safe-area-inset-bottom))]">{children}</div>
      </div>
    </div>,
    document.body,
  )
}
