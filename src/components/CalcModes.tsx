import { NavLink } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import clsx from 'clsx'
import { Tag } from './ui'

/** Calculator has two modes: today's prices, or a past date (the historical calculator) */
export default function CalcModes({ className }: { className?: string }) {
  const { t } = useTranslation()
  const cls = ({ isActive }: { isActive: boolean }) =>
    clsx('inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-[13px] transition-colors', isActive ? 'bg-surface-2 text-ink shadow-[inset_0_0_0_1px_var(--line)]' : 'text-mut hover:text-ink')
  return (
    <nav aria-label={t('calcModes.label')} className={clsx('inline-flex rounded-lg border border-line p-0.5', className)}>
      <NavLink to="/calculator" className={cls}>{t('calcModes.now')}</NavLink>
      <NavLink to="/historical" className={cls}>
        {t('calcModes.past')} <Tag pro>Pro</Tag>
      </NavLink>
    </nav>
  )
}
