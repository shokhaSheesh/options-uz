import { clsx } from 'clsx'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Check } from 'lucide-react'
import { Tag, btn } from '../../components/ui'

type Period = 'm1' | 'm3' | 'm12'
const PLANS: Record<Period, { total: number; months: number; save?: number }> = {
  m1: { total: 19, months: 1 },
  m3: { total: 49, months: 3, save: 14 },
  m12: { total: 159, months: 12, save: 30 },
}

function Features({ items, pro }: { items: string[]; pro?: boolean }) {
  return (
    <ul className="grid gap-3 text-[14.5px]">
      {items.map((f, i) => (
        <li key={f} className={clsx('flex gap-3', pro && i === 0 ? 'text-mut' : pro ? 'text-ink' : 'text-mut')}>
          <Check size={15} strokeWidth={2} className={clsx('mt-[3px] shrink-0', pro && i > 0 ? 'text-accent-text' : 'text-dim')} />
          {f}
        </li>
      ))}
    </ul>
  )
}

export default function Pricing({ asPage }: { asPage?: boolean }) {
  const { t } = useTranslation()
  const [p, setP] = useState<Period>('m12')
  const plan = PLANS[p]
  const perMonth = plan.total / plan.months
  const free = t('pricing.free.features', { returnObjects: true }) as string[]
  const pro = t('pricing.pro.features', { returnObjects: true }) as string[]

  return (
    <section id="pricing" className={clsx('wrap scroll-mt-20', asPage ? 'pb-24 pt-16 sm:pt-20' : 'pb-24 pt-4 sm:pb-28')}>
      <div className="grid gap-4 lg:grid-cols-12 lg:gap-8">
        <div className="text-[13px] text-dim lg:col-span-3 lg:pt-3">{t('pricing.label')}</div>
        <div className="lg:col-span-9">
          <h2 className="display max-w-[720px] text-[34px] leading-[1.08] sm:text-[44px]">{t('pricing.title')}</h2>
          <p className="mt-4 max-w-[600px] text-[16px] leading-relaxed text-mut">{t('pricing.lead')}</p>

          <div role="radiogroup" aria-label={t('pricing.label')} className="mt-8 inline-flex rounded-lg border border-line bg-surface p-1">
            {(Object.keys(PLANS) as Period[]).map((k) => (
              <button
                key={k}
                role="radio"
                aria-checked={p === k}
                onClick={() => setP(k)}
                className={clsx('h-9 rounded-md px-4 text-[13.5px] transition-colors', p === k ? 'bg-surface-2 text-ink shadow-[inset_0_0_0_1px_var(--line-strong)]' : 'text-mut hover:text-ink')}
              >
                {t(`pricing.periods.${k}`)}
                {PLANS[k].save && <span className="num ml-2 text-[12px] text-pos">−{PLANS[k].save}%</span>}
              </button>
            ))}
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {/* Free */}
            <div className="flex flex-col rounded-xl border border-line bg-surface p-6 sm:p-8">
              <div className="text-[16px] font-medium">{t('pricing.free.name')}</div>
              <div className="mt-1 text-[14px] text-mut">{t('pricing.free.desc')}</div>
              <div className="mt-7 flex h-12 items-baseline gap-2">
                <span className="num text-[44px] leading-none tracking-[-0.03em]">$0</span>
                <span className="text-[14px] text-dim">{t('pricing.forever')}</span>
              </div>
              <div className="h-5" />
              <Link to="/calculator" className={btn('secondary', 'lg', 'mt-6 w-full')}>
                {t('pricing.free.cta')}
              </Link>
              <div className="my-7 h-px bg-line" />
              <Features items={free} />
            </div>

            {/* Pro */}
            <div className="relative flex flex-col rounded-xl border border-accent/55 bg-surface p-6 shadow-[0_0_0_4px_var(--accent-soft)] sm:p-8">
              <div className="flex items-center justify-between">
                <span className="text-[16px] font-medium">{t('pricing.pro.name')}</span>
                {plan.save && <Tag pro>−{plan.save}%</Tag>}
              </div>
              <div className="mt-1 text-[14px] text-mut">{t('pricing.pro.desc')}</div>
              <div className="mt-7 flex h-12 items-baseline gap-2">
                <span className="num text-[44px] leading-none tracking-[-0.03em]">${perMonth % 1 ? perMonth.toFixed(2) : perMonth}</span>
                <span className="text-[14px] text-dim">{t('pricing.perMonth')}</span>
              </div>
              <div className="num h-5 pt-1 text-[13px] text-dim">{plan.months > 1 ? `$${plan.total} · ${t(`pricing.periods.${p}`)}` : ''}</div>
              <Link to="/pricing" className={btn('primary', 'lg', 'mt-6 w-full')}>
                {t('pricing.pro.cta')}
              </Link>
              <div className="my-7 h-px bg-line" />
              <Features pro items={[t('pricing.pro.plus'), ...pro]} />
            </div>
          </div>
          <p className="mt-5 text-[13px] text-dim">{t('pricing.note')}</p>
        </div>
      </div>
    </section>
  )
}
