import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import clsx from 'clsx'
import { ArrowRight, ChevronDown, ChevronRight } from 'lucide-react'
import { ALL_ITEMS, type NavKey } from '../../lib/nav'
import { btn, Tag } from '../../components/ui'
import { Select } from '../../components/controls'
import { fmtDate, getTicker } from '../../lib/market'
import { COMPANIES, periods, prevOf, change, big, nextReport } from '../financials/data'
import { riskData, levelOf, spyVol1Y } from '../risk/data'
import { summary, LATEST } from '../institutions/data'
import { allContracts, compact } from '../scanners/data'
import { findItem, daysTo } from '../earnings/data'

const GROUPS: { key: 'find' | 'check' | 'test'; items: NavKey[] }[] = [
  { key: 'find', items: ['earnings', 'scanners'] },
  { key: 'check', items: ['risk', 'financials', 'institutions'] },
  { key: 'test', items: ['historical', 'backtest', 'whatif'] },
]
const FAQ = ['try', 'data', 'cancel', 'phone'] as const
const PER_MONTH = (159 / 12).toFixed(2)

/** Everything the preview row shows for one stock, from the same mock data the tools use */
function snapshot(tk: string) {
  const q = periods(tk, 'Q')
  const i = q.length - 1
  const rev = q[i].inc.rev
  const yoy = change(rev, prevOf(q, i, 'yoy')?.inc.rev)?.pct ?? null
  const rd = riskData(tk, 'SPY')
  const s1 = rd.periods['1Y']
  const level = levelOf(s1.vol / spyVol1Y())
  const inst = summary(tk, LATEST)
  const flow = allContracts().filter((c) => c.tk === tk)
  const prem = flow.reduce((s, c) => s + c.prem, 0)
  const unusual = flow.filter((c) => c.vol > c.oi).length
  const report = nextReport(tk)
  return { rev, yoy, level, beta: s1.beta, inst, prem, unusual, report, scanned: !!findItem(tk) }
}

export default function Terminal() {
  const { t, i18n } = useTranslation()
  const [tk, setTk] = useState('NVDA')
  const s = useMemo(() => snapshot(tk), [tk])
  const item = (k: NavKey) => ALL_ITEMS.find((x) => x.key === k)!
  const days = daysTo(s.report)
  const pct = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(0)}%`

  const tiles: { key: NavKey; to: string; value: string; sub: string; tone?: 'pos' | 'neg' }[] = [
    { key: 'earnings', to: s.scanned ? `/earnings/${tk}` : '/earnings', value: fmtDate(s.report, i18n.language), sub: days >= 0 ? t('tp.prev.inDays', { v: days }) : t('tp.prev.reported') },
    { key: 'risk', to: `/risk/${tk}`, value: t(`rk.lvl.${s.level}`), sub: t('tp.prev.beta', { v: s.beta.toFixed(2) }) },
    { key: 'financials', to: `/financials/${tk}`, value: big(s.rev), sub: s.yoy == null ? t('tp.prev.revenue') : t('tp.prev.yoy', { v: pct(s.yoy) }), tone: s.yoy == null ? undefined : s.yoy >= 0 ? 'pos' : 'neg' },
    { key: 'institutions', to: `/institutions/${tk}`, value: `${Math.round(s.inst.instPct * 100)}%`, sub: t('tp.prev.funds', { v: s.inst.holders }) },
    { key: 'scanners', to: '/scanners', value: compact(s.prem), sub: t('tp.prev.flow', { v: s.unusual }) },
  ]

  return (
    <div className="wrap pb-24 pt-8 sm:pt-14">
      {/* hero */}
      <section className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-12 lg:gap-8">
        <div className="lg:col-span-8">
          <div className="flex items-center gap-2 text-[13px] text-dim">
            {t('nav.terminal')} <Tag pro>Pro</Tag>
          </div>
          <h1 className="display mt-4 max-w-[760px] text-[36px] leading-[1.06] sm:text-[52px]">{t('tp.title')}</h1>
          <p className="mt-4 max-w-[600px] text-[16px] leading-relaxed text-mut sm:text-[17px]">{t('tp.lead')}</p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link to="/pricing" className={btn('primary', 'lg')}>
              {t('tp.cta')} <ArrowRight size={16} strokeWidth={1.75} />
            </Link>
            <a href="#tools" className={btn('secondary', 'lg')}>{t('tp.seeTools')}</a>
          </div>
          <p className="mt-3 text-[13px] text-dim">{t('tp.price', { v: PER_MONTH })}</p>
        </div>
      </section>

      {/* live preview on one stock */}
      <section className="mt-12 overflow-hidden rounded-2xl border border-line bg-surface sm:mt-16">
        <div className="flex flex-col gap-3 border-b border-line px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-[16px] font-medium">{t('tp.prev.title')}</h2>
            <p className="mt-0.5 text-[13px] text-mut">{t('tp.prev.lead')}</p>
          </div>
          <Select
            label={t('tp.prev.stock')}
            value={tk}
            onChange={setTk}
            options={COMPANIES.map((c) => ({ value: c, label: c, hint: getTicker(c)?.name }))}
            className="sm:w-[220px]"
            buttonClass="h-10 rounded-lg"
          />
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-5">
          {tiles.map((x, i) => {
            const it = item(x.key)
            const Icon = it.icon
            return (
              <Link
                key={x.key}
                to={x.to}
                className={clsx(
                  'group flex flex-col gap-1 border-line p-5 transition-colors hover:bg-surface-2',
                  i % 2 === 0 && i < 4 && 'border-r',
                  i < tiles.length - 1 && 'lg:border-r',
                  i < 4 && 'border-b lg:border-b-0',
                  i === tiles.length - 1 && 'max-lg:col-span-2',
                )}
              >
                <span className="flex items-center gap-1.5 text-[12.5px] text-dim">
                  <Icon size={13} strokeWidth={1.75} /> {t(`nav.items.${x.key}.t`)}
                </span>
                <span className="num mt-1 text-[22px] font-semibold leading-tight">{x.value}</span>
                <span className={clsx('text-[12.5px]', x.tone === 'pos' ? 'text-pos' : x.tone === 'neg' ? 'text-neg' : 'text-mut')}>{x.sub}</span>
                <span className="mt-2 flex items-center gap-1 text-[12.5px] text-mut group-hover:text-ink">
                  {t('tp.prev.open')} <ChevronRight size={13} strokeWidth={1.75} />
                </span>
              </Link>
            )
          })}
        </div>
      </section>

      {/* every tool, grouped by the job it does */}
      <section id="tools" className="mt-16 scroll-mt-20 sm:mt-20">
        <h2 className="display text-[30px] leading-[1.1] sm:text-[38px]">{t('tp.toolsTitle')}</h2>
        <p className="mt-3 max-w-[600px] text-[15px] leading-relaxed text-mut">{t('tp.toolsLead')}</p>
        <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-3 lg:gap-6">
          {GROUPS.map((g, gi) => (
            <div key={g.key}>
              <div className="flex items-baseline gap-2">
                <span className="num text-[13px] text-dim">0{gi + 1}</span>
                <h3 className="text-[16px] font-medium">{t(`tp.g.${g.key}.t`)}</h3>
              </div>
              <p className="mt-1 text-[13.5px] text-mut">{t(`tp.g.${g.key}.d`)}</p>
              <div className="mt-4 divide-y divide-line overflow-hidden rounded-xl border border-line">
                {g.items.map((k) => {
                  const it = item(k)
                  const Icon = it.icon
                  return (
                    <Link key={k} to={it.path} className="group flex gap-3 p-4 transition-colors hover:bg-surface-2">
                      <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line text-mut group-hover:text-ink">
                        <Icon size={15} strokeWidth={1.75} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2 text-[14.5px] font-medium">
                          {t(`nav.items.${k}.t`)}
                          {it.pro ? <Tag pro>Pro</Tag> : <Tag>{t('tp.free')}</Tag>}
                        </span>
                        <span className="mt-1 block text-[13px] leading-relaxed text-mut">{t(`tp.d.${k}`)}</span>
                      </span>
                      <ChevronRight size={16} strokeWidth={1.75} className="mt-1 shrink-0 text-dim group-hover:text-ink" />
                    </Link>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* questions */}
      <section className="mt-16 grid grid-cols-[minmax(0,1fr)] gap-6 sm:mt-20 lg:grid-cols-12 lg:gap-8">
        <h2 className="display text-[26px] leading-[1.1] sm:text-[32px] lg:col-span-4">{t('tp.faqTitle')}</h2>
        <div className="divide-y divide-line border-y border-line lg:col-span-8">
          {FAQ.map((k) => <Question key={k} q={t(`tp.faq.${k}.q`)} a={t(`tp.faq.${k}.a`)} />)}
        </div>
      </section>

      {/* closing call */}
      <section className="mt-16 flex flex-col gap-5 rounded-2xl border border-line bg-surface p-6 sm:mt-20 sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <div>
          <h2 className="text-[20px] font-semibold sm:text-[22px]">{t('tp.endTitle')}</h2>
          <p className="mt-1 text-[14px] text-mut">{t('tp.endLead', { v: PER_MONTH })}</p>
        </div>
        <Link to="/pricing" className={btn('primary', 'lg', 'shrink-0')}>
          {t('tp.cta')} <ArrowRight size={16} strokeWidth={1.75} />
        </Link>
      </section>
    </div>
  )
}

function Question({ q, a }: { q: string; a: string }) {
  const [on, setOn] = useState(false)
  return (
    <div>
      <button type="button" aria-expanded={on} onClick={() => setOn(!on)} className="flex w-full items-center justify-between gap-4 py-4 text-left text-[15px] font-medium">
        {q}
        <ChevronDown size={16} strokeWidth={1.75} className={clsx('shrink-0 text-dim transition-transform', on && 'rotate-180')} />
      </button>
      {on && <p className="-mt-1 pb-4 text-[14px] leading-relaxed text-mut">{a}</p>}
    </div>
  )
}
