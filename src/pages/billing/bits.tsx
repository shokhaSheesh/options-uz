import clsx from 'clsx'
import { useTranslation } from 'react-i18next'
import type { Brand, PayMethod } from '../../lib/billing'

/** Payment logos from public/brands (Uzcard, Humo card marks; Ipak Yoʻli Bank symbol) */
export function BrandMark({ brand, className }: { brand: Brand | 'ipak'; className?: string }) {
  if (brand === 'ipak')
    return (
      <span className={clsx('inline-flex h-7 w-[45px] shrink-0 items-center justify-center rounded-md border border-line bg-white', className)} aria-hidden>
        <img src="/brands/ipak-yuli-mark.png" alt="" className="h-4 w-4" />
      </span>
    )
  return <img src={`/brands/${brand}.svg`} alt="" aria-hidden className={clsx('h-7 w-[45px] shrink-0', className)} />
}

/** "Humo •••• 4821" or "Ipak Yoʻli": cards never name the processor, the redirect never names a card */
export function methodLabel(m: PayMethod, t: (k: string) => string) {
  return m.kind === 'card' ? `${t(`bill.brand.${m.brand}`)} •••• ${m.last4}` : t('bill.ipak')
}

export function MethodLine({ m }: { m: PayMethod }) {
  const { t } = useTranslation()
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <BrandMark brand={m.kind === 'card' ? m.brand : 'ipak'} className="!h-6 !w-[38px]" />
      <span className="num truncate">{methodLabel(m, t)}</span>
    </span>
  )
}
