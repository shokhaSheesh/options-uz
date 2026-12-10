import { clsx } from 'clsx'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, ArrowUpRight, Plus } from 'lucide-react'
import { Intro, Tag, btn } from '../../components/ui'
import { ALL_ITEMS, type NavKey } from '../../lib/nav'
import { fmtDate } from '../../lib/market'
import ProductPanel from './ProductPanel'
import Pricing from './Pricing'

/* ── Hero ── */
function Hero() {
  const { t } = useTranslation()
  return (
    <section className="wrap pb-12 pt-14 sm:pt-20 lg:pb-16 lg:pt-24">
      <div className="grid gap-8 lg:grid-cols-12 lg:gap-8">
        <div className="text-[13px] text-dim lg:col-span-3 lg:pt-5">{t('hero.kicker')}</div>
        <div className="lg:col-span-9">
          <h1 className="display max-w-[900px] text-[44px] leading-[1.02] tracking-[-0.015em] max-sm:hyphens-auto sm:text-[64px] lg:text-[76px]">
            {t('hero.title')}
          </h1>
          <div className="mt-8 grid gap-8 md:grid-cols-9 md:items-end">
            <p className="text-[17px] leading-relaxed text-mut md:col-span-5">{t('hero.lead')}</p>
            <div className="md:col-span-4">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
                <Link to="/calculator" className={btn('primary', 'lg')}>{t('hero.cta')}</Link>
                <a href="#pricing" className="text-[15px] text-mut underline decoration-line-strong underline-offset-4 hover:text-ink">
                  {t('hero.secondary')}
                </a>
              </div>
            </div>
          </div>
          <p className="mt-5 text-[13px] text-dim">{t('hero.note')}</p>
        </div>
      </div>
    </section>
  )
}

/* ── Tools: grouped by the step of the job they do ── */
const STAGES: NavKey[][] = [['earnings'], ['calculator'], ['historical', 'backtest'], ['demo', 'portfolio', 'risk']]

function Tools() {
  const { t } = useTranslation()
  const names = t('tools.stages', { returnObjects: true }) as string[]
  return (
    <section className="wrap py-24 sm:py-28">
      <Intro label={t('tools.label')} title={t('tools.title')} lead={t('tools.lead')} />
      <ol className="mt-12 border-t border-line lg:mt-14">
        {STAGES.map((keys, si) => (
          <li key={si} className="grid gap-x-8 border-b border-line py-6 lg:grid-cols-12 lg:py-7">
            <div className="flex items-baseline gap-3 lg:col-span-3">
              <span className="num text-[12.5px] text-dim">{String(si + 1).padStart(2, '0')}</span>
              <span className="text-[15px] font-medium">{names[si]}</span>
            </div>
            <ul className="mt-3 grid gap-1 lg:col-span-9 lg:mt-0">
              {keys.map((k) => {
                const item = ALL_ITEMS.find((x) => x.key === k)!
                return (
                  <li key={k}>
                    <Link to={item.path} className="group -mx-3 grid grid-cols-[1fr_auto] items-baseline gap-x-6 rounded-lg px-3 py-2 transition-colors hover:bg-surface md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)_auto]">
                      <span>
                        <span className="display text-[21px] leading-tight transition-colors group-hover:text-accent-text sm:text-[23px]">{t(`nav.items.${k}.t`)}</span>
                        <Tag pro={item.pro} className="ml-2.5 align-middle">{item.pro ? t('common.pro') : t('common.free')}</Tag>
                      </span>
                      <span className="col-span-2 row-start-2 mt-1 text-[14.5px] leading-relaxed text-mut md:col-span-1 md:row-start-1 md:mt-0">{t(`tools.items.${k}`)}</span>
                      <ArrowUpRight size={17} strokeWidth={1.5} className="col-start-2 row-start-1 self-center text-dim transition-colors group-hover:text-ink md:col-start-3" />
                    </Link>
                  </li>
                )
              })}
            </ul>
          </li>
        ))}
      </ol>
    </section>
  )
}

/* ── Earnings spotlight: a real-looking table ── */
const ER: { tk: string; name: string; date: string; time: 'bmo' | 'amc'; ok: number; st: 'ready' | 'forming' | 'no' }[] = [
  { tk: 'ORCL', name: 'Oracle', date: '2026-12-15', time: 'amc', ok: 13, st: 'ready' },
  { tk: 'ADBE', name: 'Adobe', date: '2026-12-16', time: 'amc', ok: 12, st: 'ready' },
  { tk: 'MU', name: 'Micron', date: '2026-12-17', time: 'amc', ok: 10, st: 'forming' },
  { tk: 'GIS', name: 'General Mills', date: '2026-12-18', time: 'bmo', ok: 9, st: 'forming' },
  { tk: 'FDX', name: 'FedEx', date: '2026-12-18', time: 'amc', ok: 6, st: 'no' },
]
const stCls = { ready: 'text-pos', forming: 'text-accent-text', no: 'text-dim' }

function Earnings() {
  const { t, i18n } = useTranslation()
  return (
    <section className="border-y border-line bg-surface">
      <div className="wrap grid gap-10 py-20 sm:py-24 lg:grid-cols-12 lg:gap-8">
        <div className="lg:col-span-3">
          <div className="flex items-center gap-2 text-[13px] text-dim">
            {t('earnings.label')} <Tag pro>{t('common.pro')}</Tag>
          </div>
        </div>
        <div className="lg:col-span-4">
          <h2 className="display text-[34px] leading-[1.08] sm:text-[44px]">{t('earnings.title')}</h2>
          <p className="mt-4 text-[16px] leading-relaxed text-mut">{t('earnings.lead')}</p>
          <Link to="/earnings" className="mt-7 inline-flex items-center gap-1.5 text-[15px] text-ink hover:text-accent-text">
            {t('earnings.cta')} <ArrowRight size={15} strokeWidth={1.75} />
          </Link>
        </div>
        <div className="-mx-5 overflow-x-auto px-5 sm:mx-0 sm:px-0 lg:col-span-5">
          <table className="w-full text-[13.5px] sm:min-w-[420px]">
            <thead>
              <tr className="border-b border-line-strong text-left text-[12px] text-dim">
                <th className="py-2.5 font-normal">{t('earnings.cols.ticker')}</th>
                <th className="py-2.5 font-normal">{t('earnings.cols.date')}</th>
                <th className="py-2.5 font-normal">{t('earnings.cols.checks')}</th>
                <th className="py-2.5 text-right font-normal">{t('earnings.cols.status')}</th>
              </tr>
            </thead>
            <tbody>
              {ER.map((r) => (
                <tr key={r.tk} className="border-b border-line">
                  <td className="py-3">
                    <span className="font-medium">{r.tk}</span>
                    <span className="block text-[12px] text-dim">{r.name}</span>
                  </td>
                  <td className="py-3">
                    <span className="num">{fmtDate(r.date, i18n.language)}</span>
                    <span className="block text-[12px] text-dim">{t(`earnings.time.${r.time}`)}</span>
                  </td>
                  <td className="py-3">
                    <span className="flex items-center gap-2">
                      <span className="flex gap-[2px] max-sm:hidden" aria-hidden>
                        {Array.from({ length: 14 }, (_, i) => (
                          <i key={i} className={clsx('h-3 w-[3px] rounded-[1px]', i < r.ok ? (r.st === 'no' ? 'bg-mut' : 'bg-ink') : 'bg-line-strong')} />
                        ))}
                      </span>
                      <span className="num text-[12px] text-dim">{r.ok}/14</span>
                    </span>
                  </td>
                  <td className={clsx('py-3 text-right', stCls[r.st])}>{t(`earnings.status.${r.st}`)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <dl className="mt-4 grid gap-1.5 text-[12.5px]">
            {(['ready', 'forming', 'no'] as const).map((k) => (
              <div key={k} className="flex gap-2">
                <dt className={clsx('w-[104px] shrink-0', stCls[k])}>{t(`earnings.status.${k}`)}</dt>
                <dd className="text-dim">{t(`earnings.legend.${k}`)}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-[12px] text-dim">{t('panel.example')}</p>
        </div>
      </div>
    </section>
  )
}

/* ── How ── */
function How() {
  const { t } = useTranslation()
  const steps = t('how.steps', { returnObjects: true }) as { t: string; d: string }[]
  return (
    <section className="wrap py-24 sm:py-28">
      <Intro label={t('how.label')} title={t('how.title')} />
      <div className="mt-12 grid lg:mt-14 lg:grid-cols-12 lg:gap-8">
        <div className="hidden lg:col-span-3 lg:block" />
        <ol className="grid border-t border-line md:grid-cols-3 lg:col-span-9">
          {steps.map((s, i) => (
            <li key={s.t} className={clsx('border-line py-7 md:pr-6', i > 0 && 'max-md:border-t md:border-l md:pl-6')}>
              <span className="num text-[12.5px] text-dim">{String(i + 1).padStart(2, '0')}</span>
              <h3 className="mt-5 text-[17px] font-medium">{s.t}</h3>
              <p className="mt-2 text-[14.5px] leading-relaxed text-mut">{s.d}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

/* ── Why: comparison ── */
function Why() {
  const { t } = useTranslation()
  const rows = t('why.rows', { returnObjects: true }) as { k: string; us: string; them: string }[]
  return (
    <section className="wrap pb-24 sm:pb-28">
      <Intro label={t('why.label')} title={t('why.title')} lead={t('why.lead')} />
      <div className="mt-12 grid lg:mt-14 lg:grid-cols-12 lg:gap-8">
        <div className="hidden lg:col-span-3 lg:block" />
        <table className="w-full text-[14.5px] lg:col-span-9">
          <thead>
            <tr className="border-b border-line-strong text-left text-[13px]">
              <th className="w-[38%] py-3 font-normal"><span className="sr-only">{t('why.label')}</span></th>
              <th className="py-3 font-medium">{t('why.us')}</th>
              <th className="py-3 font-normal text-dim">{t('why.them')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.k} className="border-b border-line align-top">
                <th scope="row" className="py-4 pr-4 text-left font-normal text-mut">{r.k}</th>
                <td className="py-4 pr-4">{r.us}</td>
                <td className="py-4 text-dim">{r.them}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

/* ── Author ── */
function Author() {
  const { t } = useTranslation()
  return (
    <section className="border-y border-line">
      <div className="wrap grid gap-8 py-20 sm:py-24 lg:grid-cols-12 lg:gap-8">
        <div className="lg:col-span-3">
          <div className="grid h-14 w-14 place-items-center rounded-full bg-surface-2 text-[15px] font-medium text-mut" aria-hidden>AH</div>
        </div>
        <figure className="lg:col-span-9">
          <blockquote className="display max-w-[860px] text-[28px] leading-[1.25] sm:text-[36px]">“{t('author.quote')}”</blockquote>
          <figcaption className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
            <div>
              <div className="text-[15px] font-medium">{t('author.name')}</div>
              <div className="mt-0.5 text-[14px] text-mut">{t('author.role')}</div>
            </div>
            <a href="https://t.me/azcapital_info" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-[14px] text-mut hover:text-ink sm:ml-auto">
              {t('author.cta')} <ArrowUpRight size={14} strokeWidth={1.75} />
            </a>
          </figcaption>
        </figure>
      </div>
    </section>
  )
}

/* ── FAQ ── */
export function Faq() {
  const { t } = useTranslation()
  const items = t('faq.items', { returnObjects: true }) as { q: string; a: string }[]
  const [open, setOpen] = useState<number | null>(0)
  return (
    <section className="wrap py-24 sm:py-28">
      <div className="grid gap-8 lg:grid-cols-12 lg:gap-8">
        <div className="text-[13px] text-dim lg:col-span-3 lg:pt-3">{t('faq.label')}</div>
        <div className="lg:col-span-9">
          <h2 className="display text-[34px] leading-[1.08] sm:text-[44px]">{t('faq.title')}</h2>
          <div className="mt-10 border-t border-line">
            {items.map((it, i) => {
              const on = open === i
              return (
                <div key={it.q} className="border-b border-line">
                  <h3>
                    <button
                      type="button"
                      aria-expanded={on}
                      onClick={() => setOpen(on ? null : i)}
                      className="flex w-full items-center justify-between gap-6 py-5 text-left text-[16.5px]"
                    >
                      {it.q}
                      <Plus size={18} strokeWidth={1.5} className={clsx('shrink-0 text-dim transition-transform duration-200', on && 'rotate-45')} />
                    </button>
                  </h3>
                  <div className={clsx('grid transition-[grid-template-rows] duration-200', on ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}>
                    <div className="overflow-hidden">
                      <p className="max-w-[680px] pb-6 text-[15px] leading-relaxed text-mut">{it.a}</p>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}

/* ── Final ── */
function Final() {
  const { t } = useTranslation()
  return (
    <section className="border-t border-line">
      <div className="wrap grid gap-8 py-20 sm:py-24 lg:grid-cols-12 lg:gap-8">
        <div className="hidden lg:col-span-3 lg:block" />
        <div className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between lg:col-span-9">
          <div>
            <h2 className="display max-w-[620px] text-[34px] leading-[1.08] sm:text-[44px]">{t('final.title')}</h2>
            <p className="mt-3 text-[16px] text-mut">{t('final.lead')}</p>
          </div>
          <Link to="/calculator" className={btn('primary', 'lg', 'shrink-0')}>{t('hero.cta')}</Link>
        </div>
      </div>
    </section>
  )
}

export default function Landing() {
  return (
    <>
      <Hero />
      <section className="wrap" aria-label="Option calculator preview">
        <ProductPanel />
      </section>
      <Tools />
      <Earnings />
      <How />
      <Why />
      <Pricing />
      <Author />
      <Faq />
      <Final />
    </>
  )
}
