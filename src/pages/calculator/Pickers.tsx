import { clsx } from 'clsx'
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronDown, Plus, Search } from 'lucide-react'
import { findTickers, type Ticker } from '../../lib/market'
import { Sheet, usePhone } from '../../components/controls'
import type { OptType } from '../../lib/engine'
import { DIRS, PRESETS, blank, dirOf, eMin, legsFor, pl, type Dir, type Risk, type Side } from './model'

/* ── generic popover: a dropdown on desktop, a bottom sheet on phones ── */
export function Popover({ label, children, align = 'left', className, btnClass, title }: { label: ReactNode; children: (close: () => void) => ReactNode; align?: 'left' | 'right'; className?: string; btnClass?: string; title?: ReactNode }) {
  const [open, setOpen] = useState(false)
  const phone = usePhone()
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open || phone) return
    const off = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', off)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', off)
      document.removeEventListener('keydown', esc)
    }
  }, [open, phone])
  const close = () => setOpen(false)
  return (
    <div ref={ref} className={clsx('relative', className)}>
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className={btnClass}>
        {label}
      </button>
      {phone ? (
        <Sheet open={open} onClose={close} title={title}>
          {children(close)}
        </Sheet>
      ) : (
        open && (
          <div className={clsx('absolute top-full z-30 mt-2 rounded-xl border border-line-strong bg-surface shadow-[0_16px_40px_-12px_rgb(0_0_0/0.45)]', align === 'right' ? 'right-0' : 'left-0')}>
            {children(close)}
          </div>
        )
      )}
    </div>
  )
}

/* ── ticker search (combobox) ── */
export function TickerSearch({ onPick, autoFocus, big }: { onPick: (tk: string) => void; autoFocus?: boolean; big?: boolean }) {
  const { t } = useTranslation()
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [hi, setHi] = useState(0)
  const list = useMemo(() => findTickers(q), [q])
  const id = useId()
  const pick = (x: Ticker) => {
    onPick(x.tk)
    setQ('')
    setOpen(false)
    ;(document.activeElement as HTMLElement | null)?.blur()
  }
  return (
    <div className="relative w-full">
      <Search size={big ? 18 : 15} strokeWidth={1.75} className={clsx('pointer-events-none absolute top-1/2 -translate-y-1/2 text-dim', big ? 'left-4' : 'left-3')} />
      <input
        role="combobox"
        aria-expanded={open}
        aria-controls={id}
        aria-label={t('calc.search')}
        autoFocus={autoFocus}
        value={q}
        placeholder={t('calc.search')}
        spellCheck={false}
        autoComplete="off"
        onChange={(e) => {
          setQ(e.target.value)
          setHi(0)
          setOpen(true)
        }}
        onFocus={() => !big && setOpen(true)}
        onClick={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') (e.preventDefault(), setHi((h) => Math.min(h + 1, list.length - 1)))
          if (e.key === 'ArrowUp') (e.preventDefault(), setHi((h) => Math.max(h - 1, 0)))
          if (e.key === 'Enter' && list[hi]) pick(list[hi])
          if (e.key === 'Escape') setOpen(false)
        }}
        className={clsx(
          'w-full rounded-lg border border-line-strong bg-bg text-ink outline-none transition-colors placeholder:text-dim focus:border-mut',
          big ? 'h-14 pl-12 pr-4 text-[16px]' : 'h-10 pl-9 pr-3 text-[14px]',
        )}
      />
      {open && (
        <ul id={id} role="listbox" className="absolute left-0 right-0 top-full z-30 mt-2 overflow-hidden rounded-xl border border-line-strong bg-surface py-1 shadow-[0_16px_40px_-12px_rgb(0_0_0/0.45)]">
          {list.length === 0 && <li className="px-4 py-3 text-[14px] text-dim">{t('calc.noResults')}</li>}
          {list.map((x, i) => (
            <li
              key={x.tk}
              role="option"
              aria-selected={i === hi}
              onMouseDown={(e) => (e.preventDefault(), pick(x))}
              onMouseEnter={() => setHi(i)}
              className={clsx('grid cursor-pointer grid-cols-[64px_1fr_auto] items-baseline gap-3 px-4 py-2.5 text-[14px]', i === hi && 'bg-surface-2')}
            >
              <span className="font-medium">{x.tk}</span>
              <span className="truncate text-mut">{x.name}</span>
              <span className="num text-[13px]">
                {x.S.toFixed(2)} <span className={x.chg >= 0 ? 'text-pos' : 'text-neg'}>{x.chg >= 0 ? '+' : ''}{x.chg.toFixed(2)}%</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/* ── mini payoff for a preset ── */
function Mini({ id, t }: { id: string; t: Ticker }) {
  const d = useMemo(() => {
    const legs = legsFor(id, t)
    const st = { ...blank(), tk: t.tk, legs }
    const c = { t, st }
    const E = eMin(legs)
    const P: number[] = []
    for (let i = 0; i <= 40; i++) P.push(pl(c, t.S * (0.8 + (0.4 * i) / 40), E, 0))
    const a = Math.min(...P)
    const b = Math.max(...P)
    const r = b - a || 1
    const z = b <= 0 ? 4 : a >= 0 ? 38 : 4 + (b / r) * 34
    return { path: P.map((y, i) => `${i ? 'L' : 'M'}${(i * 2.5).toFixed(1)} ${(4 + ((b - y) / r) * 34).toFixed(1)}`).join(''), z }
  }, [id, t])
  return (
    <svg viewBox="0 0 100 42" className="h-9 w-full" preserveAspectRatio="none" aria-hidden>
      <line x1="0" x2="100" y1={d.z} y2={d.z} stroke="var(--line-strong)" strokeDasharray="2 3" vectorEffect="non-scaling-stroke" />
      <path d={d.path} fill="none" stroke="var(--accent)" strokeWidth="1.75" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

/* ── view glyphs: tiny price paths for "what do you expect" ── */
const VIEW_PATH: Record<Dir, string> = {
  bull: 'M2 17 L11 13 L18 14 L28 7 L38 3',
  bear: 'M2 3 L11 7 L18 6 L28 13 L38 17',
  neut: 'M2 10 L8 7.5 L14 12 L20 8.5 L26 11.5 L32 8.5 L38 10',
  vol: 'M2 10 L9 10 L14 3 L20 17 L26 2 L32 18 L38 10',
}
export function ViewGlyph({ d, className }: { d: Dir; className?: string }) {
  return (
    <svg viewBox="0 0 40 20" className={clsx('h-5 w-10', className)} aria-hidden>
      <path d={VIEW_PATH[d]} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

const riskCls: Record<Risk, string> = { def: 'text-dim', large: 'text-accent-text', unl: 'text-neg' }

function StrategyCard({ p, t, active, onPick }: { p: (typeof PRESETS)[number]; t: Ticker; active: boolean; onPick: () => void }) {
  const { t: tr } = useTranslation()
  return (
    <button
      onClick={onPick}
      className={clsx(
        'group flex flex-col rounded-lg border p-3 text-left transition-colors',
        active ? 'border-accent bg-accent-soft' : 'border-line hover:border-line-strong hover:bg-surface-2',
      )}
    >
      <span className="text-[14px] font-medium">{p.name}</span>
      <span className="mt-1 line-clamp-2 min-h-[2.5em] text-[12.5px] leading-snug text-mut">{tr(`calc.presets.${p.id}`)}</span>
      <span className="mt-2 block">
        <Mini id={p.id} t={t} />
      </span>
      <span className="mt-2 flex flex-wrap gap-x-2 text-[11.5px]">
        <span className="text-mut">{tr(`calc.badge.${p.pay}`)}</span>
        <span className="text-line-strong">·</span>
        <span className={riskCls[p.risk]}>{tr(`calc.badge.${p.risk}`)}</span>
      </span>
    </button>
  )
}

/* ── strategy picker: "what do you expect?" first, then matching strategies ── */
export function StrategyGrid({ t, active, onPick, compact }: { t: Ticker; active: string; onPick: (id: string) => void; compact?: boolean }) {
  const { t: tr } = useTranslation()
  const [dir, setDir] = useState<Dir | null>(() => dirOf(active) ?? (compact ? 'bull' : null))
  const list = PRESETS.filter((p) => p.dir === dir)

  if (compact)
    return (
      <div className="w-full p-3 md:w-[580px]">
        <div role="tablist" className="grid grid-cols-4 gap-1 rounded-lg bg-surface-2 p-1">
          {DIRS.map((d) => (
            <button
              key={d}
              role="tab"
              aria-selected={dir === d}
              onClick={() => setDir(d)}
              className={clsx('flex h-9 items-center justify-center gap-1.5 rounded-md text-[13px] transition-colors', dir === d ? 'bg-surface text-ink shadow-[inset_0_0_0_1px_var(--line-strong)]' : 'text-mut hover:text-ink')}
            >
              <ViewGlyph d={d} className="h-3.5 w-6 max-sm:hidden" />
              {tr(`calc.dirsShort.${d}`)}
            </button>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {list.map((p) => (
            <StrategyCard key={p.id} p={p} t={t} active={p.id === active} onPick={() => onPick(p.id)} />
          ))}
        </div>
      </div>
    )

  return (
    <div>
      <div role="radiogroup" aria-label={tr('calc.view.title', { tk: t.tk })} className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {DIRS.map((d) => {
          const on = dir === d
          return (
            <button
              key={d}
              role="radio"
              aria-checked={on}
              onClick={() => setDir(d)}
              className={clsx(
                'flex flex-col items-start rounded-xl border p-4 text-left transition-colors',
                on ? 'border-accent bg-accent-soft' : 'border-line bg-surface hover:border-line-strong',
              )}
            >
              <ViewGlyph d={d} className={on ? 'text-accent-text' : 'text-mut'} />
              <span className="mt-4 text-[16px] font-medium">{tr(`calc.dirs.${d}`)}</span>
              <span className="mt-0.5 text-[13px] text-mut">{tr(`calc.dirsSub.${d}`)}</span>
            </button>
          )
        })}
      </div>
      {dir ? (
        <>
          <div className="mt-8 text-[13px] text-dim">{tr('calc.view.fits')}</div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {list.map((p) => (
              <StrategyCard key={p.id} p={p} t={t} active={p.id === active} onPick={() => onPick(p.id)} />
            ))}
          </div>
        </>
      ) : (
        <p className="mt-6 rounded-xl border border-dashed border-line-strong px-4 py-6 text-center text-[14px] text-dim">{tr('calc.view.pickFirst')}</p>
      )}
    </div>
  )
}

/* ── add leg menu ── */
export function AddLegMenu({ onAdd }: { onAdd: (side: Side, type: OptType) => void }) {
  const { t } = useTranslation()
  const rows: [Side, OptType, string, string][] = [
    [1, 'C', `${t('calc.buy')} Call`, t('calc.addHint.bc')],
    [-1, 'C', `${t('calc.sell')} Call`, t('calc.addHint.sc')],
    [1, 'P', `${t('calc.buy')} Put`, t('calc.addHint.bp')],
    [-1, 'P', `${t('calc.sell')} Put`, t('calc.addHint.sp')],
  ]
  return (
    <Popover
      align="right"
      title={t('calc.add')}
      btnClass="inline-flex h-9 w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-line-strong px-3 text-[13px] text-ink transition-colors hover:bg-surface-2 sm:h-8 sm:w-auto"
      label={
        <>
          <Plus size={14} strokeWidth={1.75} /> {t('calc.add')}
        </>
      }
    >
      {(close) => (
        <div className="w-full py-1.5 text-[14px] md:w-[248px] md:text-[13.5px]">
          <div className="px-3 pb-1 pt-1.5 text-[11.5px] text-dim">{t('calc.option')}</div>
          {rows.map(([s, ty, l, h]) => (
            <button key={l} onClick={() => (onAdd(s, ty), close())} className="flex w-full items-baseline justify-between gap-3 px-4 py-3 text-left hover:bg-surface-2 md:px-3 md:py-1.5">
              <span className={s > 0 ? 'text-pos' : 'text-neg'}>{l}</span>
              <span className="text-[12px] text-dim">{h}</span>
            </button>
          ))}
          <div className="mt-1 border-t border-line px-3 pb-1 pt-2 text-[11.5px] text-dim">{t('calc.stock')}</div>
          {([1, -1] as Side[]).map((s) => (
            <button key={s} onClick={() => (onAdd(s, 'S'), close())} className="flex w-full items-baseline justify-between gap-3 px-4 py-3 text-left hover:bg-surface-2 md:px-3 md:py-1.5">
              <span className={s > 0 ? 'text-pos' : 'text-neg'}>{s > 0 ? t('calc.buy') : t('calc.sell')} 100</span>
              <span className="text-[12px] text-dim">{s > 0 ? t('calc.addHint.bs') : t('calc.addHint.ss')}</span>
            </button>
          ))}
        </div>
      )}
    </Popover>
  )
}

export function StrategyMenu({ t, active, onPick }: { t: Ticker; active: string; onPick: (id: string) => void }) {
  const { t: tr } = useTranslation()
  return (
    <Popover
      title={tr('calc.strategies')}
      btnClass="inline-flex h-9 w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-line-strong px-3 text-[13px] text-ink transition-colors hover:bg-surface-2 sm:h-8 sm:w-auto"
      label={
        <>
          {tr('calc.strategies')} <ChevronDown size={14} strokeWidth={1.75} />
        </>
      }
    >
      {(close) => <StrategyGrid compact t={t} active={active} onPick={(id) => (onPick(id), close())} />}
    </Popover>
  )
}
