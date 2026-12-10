import { Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowLeft } from 'lucide-react'
import { ALL_ITEMS, NAV } from '../lib/nav'
import { Tag } from '../components/ui'
import { NotFound } from './states/Pages'

const EXTRA: Record<string, string> = { '/terminal': 'terminal', '/help': 'help' }

/** Quiet "not built yet" page: left-aligned, no card, a hairline skeleton of the module. */
export default function Placeholder() {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const item = ALL_ITEMS.find((i) => i.path === pathname)
  const group = item && NAV.find((g) => g.items.includes(item))
  const key = item?.key ?? EXTRA[pathname]
  if (!key) return <NotFound />
  const title = key ? t(`nav.items.${key}.t`) : pathname.slice(1)
  const desc = key ? t(`nav.items.${key}.d`) : ''

  return (
    <section className="wrap pb-24 pt-14 sm:pt-20">
      <div className="grid gap-8 lg:grid-cols-12 lg:gap-8">
        <div className="flex items-center gap-3 text-[13px] text-dim lg:col-span-3 lg:flex-col lg:items-start lg:gap-2 lg:pt-3">
          {group && <span>{t(`nav.groups.${group.key}`)}</span>}
          <span className="flex items-center gap-2">
            <Tag>{t('placeholder.status')}</Tag>
            {item?.pro && <Tag pro>{t('common.pro')}</Tag>}
          </span>
        </div>
        <div className="lg:col-span-9">
          <h1 className="display text-[40px] leading-[1.05] sm:text-[56px]">{title}</h1>
          {desc && <p className="mt-3 text-[17px] text-mut">{desc}</p>}
          <p className="mt-8 max-w-[520px] text-[15px] leading-relaxed text-mut">{t('placeholder.lead')}</p>
          <p className="mt-2 text-[15px] text-ink">{t('placeholder.next')}</p>
          <Link to="/" className="mt-8 inline-flex items-center gap-1.5 text-[14px] text-mut hover:text-ink">
            <ArrowLeft size={14} strokeWidth={1.75} /> {t('placeholder.home')}
          </Link>

          {/* skeleton of the module to come */}
          <div className="mt-16 overflow-hidden rounded-xl border border-line" aria-hidden>
            <div className="flex items-center gap-4 border-b border-line px-5 py-3">
              <i className="h-2 w-16 rounded-full bg-line-strong" />
              <i className="h-2 w-10 rounded-full bg-line" />
              <i className="ml-auto h-2 w-24 rounded-full bg-line" />
            </div>
            <div className="grid sm:grid-cols-3">
              <div className="h-48 border-line sm:col-span-2 sm:border-r">
                <svg viewBox="0 0 400 160" preserveAspectRatio="none" className="h-full w-full">
                  <path d="M0 120 L80 120 L140 50 L260 50 L320 120 L400 120" fill="none" stroke="var(--line-strong)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
                </svg>
              </div>
              <div className="grid content-start gap-4 border-t border-line p-5 sm:border-t-0">
                {[70, 50, 85, 40].map((w) => (
                  <i key={w} className="block h-2 rounded-full bg-line" style={{ width: `${w}%` }} />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
