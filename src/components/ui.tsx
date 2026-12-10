import { clsx } from 'clsx'
import type { ComponentProps, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Moon, Sun } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { LANGS } from '../i18n'
import { useTheme } from '../lib/theme'

/* ── Logo: client's mark kept ── */
export function Logo({ className }: { className?: string }) {
  return (
    <Link to="/" aria-label="options.uz" className={clsx('flex items-center text-[18px] font-semibold tracking-[-0.03em] text-ink', className)}>
      <svg viewBox="0 0 28 18" className="mr-[-1px] h-[17px] w-[26px]" aria-hidden>
        <path d="M1 9h8" stroke="var(--accent)" strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="18" cy="9" r="6.5" fill="none" stroke="currentColor" strokeWidth="2.8" />
      </svg>
      ptions<span className="text-dim">.uz</span>
    </Link>
  )
}

/* ── Buttons: flat, small radius, no glow ── */
type BtnVariant = 'primary' | 'secondary' | 'ghost' | 'inverse'
type BtnSize = 'sm' | 'md' | 'lg'
const btnBase =
  'inline-flex items-center justify-center gap-2 rounded-lg font-medium whitespace-nowrap transition-colors duration-150 disabled:opacity-50 disabled:pointer-events-none'
const btnVariant: Record<BtnVariant, string> = {
  primary: 'bg-accent text-accent-ink hover:bg-accent-hover',
  secondary: 'border border-line-strong text-ink hover:bg-surface-2',
  ghost: 'text-mut hover:text-ink',
  inverse: 'bg-ink text-bg hover:opacity-90',
}
const btnSize: Record<BtnSize, string> = {
  sm: 'h-8 px-3 text-[13px]',
  md: 'h-10 px-4 text-[14px]',
  lg: 'h-12 px-5 text-[15px]',
}
export function btn(variant: BtnVariant = 'primary', size: BtnSize = 'md', extra?: string) {
  return clsx(btnBase, btnVariant[variant], btnSize[size], extra)
}
export function Button({ variant = 'primary', size = 'md', className, ...p }: ComponentProps<'button'> & { variant?: BtnVariant; size?: BtnSize }) {
  return <button type="button" className={btn(variant, size, className)} {...p} />
}

/* ── Tag: monospaced, quiet. Only "pro" gets colour. ── */
export function Tag({ children, pro, className }: { children: ReactNode; pro?: boolean; className?: string }) {
  return (
    <span
      className={clsx(
        'inline-flex items-center font-mono text-[10.5px] uppercase leading-none tracking-[0.06em]',
        pro ? 'text-accent-text' : 'text-dim',
        className,
      )}
    >
      {children}
    </span>
  )
}

/* ── Language: plain text toggle ── */
export function LangSwitch({ className, full }: { className?: string; full?: boolean }) {
  const { i18n, t } = useTranslation()
  return (
    <div role="group" aria-label={t('common.language')} className={clsx('flex items-center', full ? 'gap-1' : 'gap-0.5', className)}>
      {LANGS.map((l) => {
        const on = i18n.language === l.code
        return (
          <button
            key={l.code}
            type="button"
            onClick={() => i18n.changeLanguage(l.code)}
            aria-pressed={on}
            className={clsx(
              'rounded-md font-mono text-[12px] transition-colors',
              full ? 'h-10 flex-1 border text-[13px] ' + (on ? 'border-line-strong bg-surface-2 text-ink' : 'border-line text-mut') : 'h-8 px-1.5',
              !full && (on ? 'text-ink' : 'text-dim hover:text-mut'),
            )}
          >
            {full ? l.name : l.label}
          </button>
        )
      })}
    </div>
  )
}

/* ── Theme toggle ── */
export function ThemeToggle({ className }: { className?: string }) {
  const { theme, toggle } = useTheme()
  const { t } = useTranslation()
  const label = `${t('common.theme')}: ${theme === 'dark' ? t('common.dark') : t('common.light')}`
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      className={clsx('grid h-8 w-8 place-items-center rounded-md text-dim transition-colors hover:text-ink', className)}
    >
      {theme === 'dark' ? <Sun size={15} strokeWidth={1.75} /> : <Moon size={15} strokeWidth={1.75} />}
    </button>
  )
}

export function GoogleG({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <path fill="#4285F4" d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2.1-1.9 3.3-4.8 3.3-8z" />
      <path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.7c-1 .7-2.2 1-3.7 1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8A11 11 0 0 0 12 23z" />
      <path fill="#FBBC05" d="M5.8 14.1a6.6 6.6 0 0 1 0-4.2V7.1H2.1a11 11 0 0 0 0 9.8l3.7-2.8z" />
      <path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2.1 7.1l3.7 2.8C6.7 7.3 9.1 5.4 12 5.4z" />
    </svg>
  )
}

/**
 * Editorial section intro: a narrow label column + serif heading.
 * On desktop the label sits in the left gutter (Swiss-style 12-col layout).
 */
export function Intro({ label, title, lead, aside }: { label: string; title: string; lead?: string; aside?: ReactNode }) {
  return (
    <div className="grid gap-4 lg:grid-cols-12 lg:gap-8">
      <div className="text-[13px] text-dim lg:col-span-3 lg:pt-3">{label}</div>
      <div className="lg:col-span-9">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <h2 className="display max-w-[720px] text-[34px] leading-[1.08] sm:text-[44px]">{title}</h2>
          {aside}
        </div>
        {lead && <p className="mt-4 max-w-[600px] text-[16px] leading-relaxed text-mut">{lead}</p>}
      </div>
    </div>
  )
}
