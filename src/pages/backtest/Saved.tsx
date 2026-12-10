import { clsx } from 'clsx'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { Trash2 } from 'lucide-react'
import { btn } from '../../components/ui'
import { TODAY, fmtDate } from '../../lib/market'
import { DEFAULT, run, type Config, type Report } from './mock'
import { money, pct, tone } from './Results'

type Item = { id: string; at: string; config: Config; s: { net: number; ret: number; dd: number; win: number; n: number } }
const KEY = 'ouz_bt_saved'

const brief = (R: Report): Item['s'] => ({ net: R.m.net, ret: R.m.ret, dd: R.m.dd, win: R.m.win, n: R.m.n })

function seed(): Item[] {
  const a: Config = { ...DEFAULT, tickers: ['SPY'], years: 3 }
  const b: Config = { ...DEFAULT, strat: 'bup', tickers: ['AAPL', 'MSFT'], years: 1, delta: 20, entry: 'ivr', ivr: 40 }
  return [
    { id: 's1', at: '2026-12-02', config: a, s: brief(run(a)) },
    { id: 's2', at: '2026-11-24', config: b, s: brief(run(b)) },
  ]
}
function load(): Item[] {
  try {
    const x = JSON.parse(localStorage.getItem(KEY) || 'null')
    if (Array.isArray(x)) return x
  } catch {
    /* ignore */
  }
  return seed()
}
function store(x: Item[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(x))
  } catch {
    /* ignore */
  }
}

const nameFor = (c: Config, t: TFunction) => `${c.tickers.join(' + ')} · ${t(`bt.s.${c.strat}.n`)}`

export function saveReport(R: Report) {
  store([{ id: Date.now().toString(36), at: TODAY.toISOString().slice(0, 10), config: R.config, s: brief(R) }, ...load()].slice(0, 30))
}

export default function Saved({ onOpen }: { onOpen: (c: Config) => void }) {
  const { t, i18n } = useTranslation()
  const [items, setItems] = useState<Item[]>(load)
  const remove = (id: string) => {
    const x = items.filter((i) => i.id !== id)
    setItems(x)
    store(x)
  }
  if (!items.length)
    return (
      <div className="rounded-xl border border-dashed border-line-strong px-5 py-12 text-center">
        <p className="text-[15px] font-medium">{t('bt.sv.emptyH')}</p>
        <p className="mx-auto mt-1.5 max-w-[360px] text-[13.5px] text-mut">{t('bt.sv.emptyP')}</p>
      </div>
    )
  return (
    <ul className="grid gap-3">
      {items.map((x) => (
        <li key={x.id} className="rounded-xl border border-line bg-surface p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[15px] font-medium">{nameFor(x.config, t)}</p>
              <p className="mt-0.5 text-[12.5px] text-dim">
                {t(`bt.entry.${x.config.entry}.t`)} · {t('bt.b.years', { n: x.config.years })} · {t('bt.sv.at', { d: fmtDate(x.at, i18n.language, true) })}
              </p>
            </div>
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => onOpen(x.config)} className={btn('secondary', 'sm')}>{t('bt.sv.open')}</button>
              <button type="button" onClick={() => remove(x.id)} aria-label={t('bt.sv.del')} title={t('bt.sv.del')} className="grid h-8 w-8 place-items-center rounded-md text-dim hover:text-neg">
                <Trash2 size={15} strokeWidth={1.75} />
              </button>
            </div>
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 text-[13px] sm:grid-cols-5">
            {[
              [t('bt.r.net'), money(x.s.net), tone(x.s.net)],
              [t('bt.r.ret'), pct(x.s.ret), tone(x.s.ret)],
              [t('bt.r.dd'), pct(-x.s.dd), 'text-neg'],
              [t('bt.r.win'), pct(x.s.win, 0, false), ''],
              [t('bt.r.tradesN'), String(x.s.n), ''],
            ].map(([l, v, cl]) => (
              <div key={l}>
                <dt className="text-[11.5px] text-dim">{l}</dt>
                <dd className={clsx('num mt-0.5 text-[15px]', cl)}>{v}</dd>
              </div>
            ))}
          </dl>
        </li>
      ))}
    </ul>
  )
}
