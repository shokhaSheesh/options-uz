import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { NAV } from '../lib/nav'
import { Logo } from './ui'

export default function Footer() {
  const { t } = useTranslation()
  const linkCls = 'text-[14px] text-mut transition-colors hover:text-ink'
  return (
    <footer className="border-t border-line">
      <div className="wrap py-14">
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-3">
            <Logo />
            <p className="mt-4 max-w-[260px] text-[14px] leading-relaxed text-mut">{t('footer.tagline')}</p>
          </div>
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4 lg:col-span-9">
            {NAV.map((g) => (
              <div key={g.key}>
                <div className="text-[13px] text-dim">{t(`nav.groups.${g.key}`)}</div>
                <ul className="mt-4 grid gap-2.5">
                  {g.items.map((i) => (
                    <li key={i.key}>
                      <Link to={i.path} className={linkCls}>{t(`nav.items.${i.key}.t`)}</Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            <div>
              <div className="text-[13px] text-dim">{t('footer.company')}</div>
              <ul className="mt-4 grid gap-2.5">
                <li><Link to="/pricing" className={linkCls}>{t('nav.pricing')}</Link></li>
                <li><Link to="/help" className={linkCls}>{t('nav.items.help.t')}</Link></li>
                <li><Link to="/states" className={linkCls}>{t('st.short')}</Link></li>
                <li><a href="https://t.me/azcapital_info" target="_blank" rel="noreferrer" className={linkCls}>{t('footer.contact')}</a></li>
                <li><Link to="/privacy" className={linkCls}>{t('footer.privacy')}</Link></li>
                <li><Link to="/terms" className={linkCls}>{t('footer.terms')}</Link></li>
              </ul>
            </div>
          </div>
        </div>
        <div className="mt-14 grid gap-3 border-t border-line pt-6 text-[12.5px] leading-relaxed text-dim lg:grid-cols-12 lg:gap-8">
          <div className="num lg:col-span-3">{t('footer.rights')}</div>
          <div className="grid gap-3 lg:col-span-9">
            <p className="max-w-[860px]">{t('footer.disclaimer')}</p>
            <p>{t('footer.company_info')} {t('footer.source')}.</p>
          </div>
        </div>
      </div>
    </footer>
  )
}
