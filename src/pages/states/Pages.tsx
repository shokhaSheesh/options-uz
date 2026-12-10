import { clsx } from 'clsx'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, RotateCw, Wrench } from 'lucide-react'
import { btn } from '../../components/ui'

/* Full-page states. `framed` renders a smaller version for the states showcase. */

function Shell({ framed, code, children }: { framed?: boolean; code: string; children: ReactNode }) {
  return (
    <section className={clsx(framed ? 'px-6 py-10 sm:px-10' : 'wrap pb-24 pt-16 sm:pt-24')}>
      <div className="grid gap-6 lg:grid-cols-12 lg:gap-8">
        <div className={clsx('num text-dim', framed ? 'text-[40px] leading-none lg:col-span-4' : 'text-[64px] leading-none lg:col-span-3 lg:text-[96px]')}>{code}</div>
        <div className={framed ? 'lg:col-span-8' : 'lg:col-span-9'}>{children}</div>
      </div>
    </section>
  )
}

export function NotFound({ framed }: { framed?: boolean }) {
  const { t } = useTranslation()
  return (
    <Shell framed={framed} code="404">
      <h1 className={clsx('display leading-[1.08]', framed ? 'text-[28px]' : 'text-[36px] sm:text-[48px]')}>{t('st.pg.nfH')}</h1>
      <p className="mt-3 max-w-[480px] text-[15px] leading-relaxed text-mut">{t('st.pg.nfP')}</p>
      <div className="mt-6 flex flex-wrap gap-2">
        <Link to="/" className={btn('primary', 'md')}><ArrowLeft size={15} strokeWidth={1.75} /> {t('st.pg.home')}</Link>
        <Link to="/calculator" className={btn('secondary', 'md')}>{t('st.pg.calc')}</Link>
        <Link to="/help" className={btn('ghost', 'md')}>{t('st.pg.help')}</Link>
      </div>
    </Shell>
  )
}

export function ErrorPage({ framed }: { framed?: boolean }) {
  const { t } = useTranslation()
  return (
    <Shell framed={framed} code="500">
      <h1 className={clsx('display leading-[1.08]', framed ? 'text-[28px]' : 'text-[36px] sm:text-[48px]')}>{t('st.pg.errH')}</h1>
      <p className="mt-3 max-w-[480px] text-[15px] leading-relaxed text-mut">{t('st.pg.errP')}</p>
      <div className="mt-6 flex flex-wrap items-center gap-4">
        <button type="button" className={btn('primary', 'md')}><RotateCw size={15} strokeWidth={1.75} /> {t('st.pg.retry')}</button>
        <span className="text-[12.5px] text-dim">{t('st.pg.code')}: <span className="num text-mut">E-7Q2K-1210</span></span>
      </div>
    </Shell>
  )
}

export function Maintenance({ framed }: { framed?: boolean }) {
  const { t } = useTranslation()
  return (
    <Shell framed={framed} code="~30′">
      <p className="flex items-center gap-2 text-[13px] text-dim"><Wrench size={14} strokeWidth={1.75} /> {t('st.pg.mtNote')}</p>
      <h1 className={clsx('display mt-3 leading-[1.08]', framed ? 'text-[28px]' : 'text-[36px] sm:text-[48px]')}>{t('st.pg.mtH')}</h1>
      <p className="mt-3 max-w-[480px] text-[15px] leading-relaxed text-mut">{t('st.pg.mtP')}</p>
      <div className="mt-6 h-1 w-full max-w-[320px] overflow-hidden rounded-full bg-surface-2">
        <div className="h-full w-[62%] rounded-full bg-accent" />
      </div>
    </Shell>
  )
}
