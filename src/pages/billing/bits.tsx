import clsx from 'clsx'
import { useTranslation } from 'react-i18next'
import { Globe } from 'lucide-react'
import type { Brand, PayMethod } from '../../lib/billing'

/** Plain wordmark chip, no official logos */
export function BrandMark({ brand, className }: { brand: Brand | 'intl'; className?: string }) {
  if (brand === 'intl')
    return (
      <span className={clsx('inline-flex h-7 w-11 shrink-0 items-center justify-center rounded-md border border-line bg-surface-2 text-mut', className)} aria-hidden>
        <Globe size={14} strokeWidth={1.75} />
      </span>
    )
  return (
    <span
      className={clsx(
        'inline-flex h-7 w-11 shrink-0 items-center justify-center rounded-md border text-[9.5px] font-semibold tracking-[0.06em]',
        brand === 'uzcard' ? 'border-[#2B5FA6]/25 bg-[#2B5FA6]/8 text-[#2B5FA6]' : 'border-[#1E7A5A]/25 bg-[#1E7A5A]/8 text-[#1E7A5A]',
        className,
      )}
      aria-hidden
    >
      {brand === 'uzcard' ? 'UZCARD' : 'HUMO'}
    </span>
  )
}

/** "Humo •••• 4821" or "Ipak Yoʻli": cards never name the processor, the redirect never names a card */
export function methodLabel(m: PayMethod, t: (k: string) => string) {
  return m.kind === 'card' ? `${t(`bill.brand.${m.brand}`)} •••• ${m.last4}` : t('bill.ipak')
}

export function MethodLine({ m }: { m: PayMethod }) {
  const { t } = useTranslation()
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <BrandMark brand={m.kind === 'card' ? m.brand : 'intl'} className="!h-6 !w-9" />
      <span className="num truncate">{methodLabel(m, t)}</span>
    </span>
  )
}
