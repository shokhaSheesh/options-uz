/* Mock assistant: scripted answers with fixed example numbers. No model, no network.
   Text lives in i18n under ai.a.<id> ({ intro, list, outro }); numbers and cards live here. */
import type { TFunction } from 'i18next'
import { getTicker, nearExp, quote, dteOf } from '../market'
import type { OLeg } from '../../pages/demo/core'
import type { Answer, Block, Question, Stat } from './types'

export type Page = 'calc' | 'demo' | 'pf' | 'bt' | 'acad' | 'other'
export const pageOf = (path: string): Page => (path.startsWith('/calculator') ? 'calc' : path.startsWith('/demo') ? 'demo' : path.startsWith('/portfolio') ? 'pf' : path.startsWith('/backtest') ? 'bt' : path.startsWith('/academy') ? 'acad' : 'other')

type Spec = {
  steps: string[]
  stats?: [string, string, ('pos' | 'neg')?][]
  card?: 'ic' | 'bcs' | 'hedge'
  act?: [string, string]
  follow: string[]
  kw: string[]
}

const SPECS: Record<string, Spec> = {
  calcReview: { steps: ['calc', 'prices'], stats: [['maxProfit', '+$612', 'pos'], ['maxLoss', '−$388', 'neg'], ['be', '$233.88'], ['pop', '41%']], card: 'bcs', follow: ['calcDrop', 'calcLegs'], kw: ['review', 'trade', 'оцен', 'сделк', 'baho', 'savdo', 'tahlil'] },
  calcDrop: { steps: ['calc', 'prices'], stats: [['tomorrow', '−$241', 'neg'], ['expiry', '−$388', 'neg']], follow: ['calcReview', 'greeks'], kw: ['fall', 'drop', '10', 'пад', 'tush', 'qula'] },
  calcLegs: { steps: ['calc'], follow: ['calcReview', 'greeks'], kw: ['leg', 'part', 'explain', 'нога', 'част', 'qism', 'tushuntir', 'объясн'] },
  demoHold: { steps: ['demo', 'prices'], stats: [['now', '+$146', 'pos'], ['closeGet', '$534'], ['maxLoss', '−$388', 'neg'], ['days', '9']], act: ['positions', '/demo?tab=positions'], follow: ['demoReview', 'crush'], kw: ['hold', 'keep', 'close', 'держ', 'закры', 'ushla', 'yop', 'saqla'] },
  demoReview: { steps: ['demo'], stats: [['winRate', '58%'], ['avgWin', '+$182', 'pos'], ['avgLoss', '−$247', 'neg'], ['comm', '$41']], act: ['results', '/demo?tab=results'], follow: ['demoHold', 'demoStart'], kw: ['learn', 'mistake', 'closed', 'ошиб', 'урок', 'xato', 'sabo', 'yopilgan'] },
  demoStart: { steps: ['learn'], act: ['trade', '/demo?tab=trade'], follow: ['ic', 'greeks'], kw: ['start', 'first', 'plan', 'начать', 'перв', 'план', 'bosh', 'birinchi', 'reja'] },
  pfRisk: { steps: ['pf', 'risk'], stats: [['score', '42 / 100'], ['top', '82 / 100', 'neg']], act: ['risk', '/demo?tab=portfolio&view=risk'], follow: ['pfCrash', 'pfHedge'], kw: ['risk', 'риск', 'xavf', 'risk'] },
  pfCrash: { steps: ['pf', 'stress'], stats: [['change', '−$8,420', 'neg'], ['share', '−16.3%', 'neg'], ['after', '$43,390']], act: ['risk', '/demo?tab=portfolio&view=risk'], follow: ['pfHedge', 'pfRisk'], kw: ['crash', 'fall', 'market', '15', 'пад', 'обвал', 'рын', 'qula', 'tush', 'bozor'] },
  pfHedge: { steps: ['pf', 'stress', 'hedge'], card: 'hedge', act: ['protect', '/demo?tab=portfolio&view=protect'], follow: ['pfCrash', 'crush'], kw: ['protect', 'hedge', 'insur', 'хедж', 'защит', 'страх', 'himoya', 'xedj', 'sug'] },
  pfTheta: { steps: ['pf', 'risk'], stats: [['perDay', '−$38', 'neg'], ['perWeek', '−$266', 'neg']], act: ['positions', '/demo?tab=positions'], follow: ['greeks', 'pfRisk'], kw: ['time', 'theta', 'day', 'врем', 'тета', 'день', 'vaqt', 'teta', 'kun'] },
  btStart: { steps: ['learn'], follow: ['btExplain', 'ic'], kw: ['start', 'set', 'which', 'first', 'начать', 'настро', 'boshla', 'sozla'] },
  btExplain: { steps: ['bt', 'risk'], stats: [['worstMonth', '−4.1%', 'neg'], ['stopShare', '61%']], follow: ['btStart', 'greeks'], kw: ['why', 'lose', 'lost', 'month', 'почему', 'потер', 'месяц', 'nega', 'yoʻqot', 'oy'] },
  ic: { steps: ['learn'], card: 'ic', act: ['calc', '/calculator'], follow: ['crush', 'greeks'], kw: ['condor', 'кондор', 'kondor'] },
  crush: { steps: ['learn'], act: ['earnings', '/earnings'], follow: ['ic', 'greeks'], kw: ['crush', 'iv', 'краш', 'волатил', 'volatil', 'earning', 'отчет', 'отчёт', 'hisobot'] },
  greeks: { steps: ['learn'], follow: ['ic', 'crush'], kw: ['greek', 'delta', 'gamma', 'vega', 'грек', 'дельт', 'грек', 'grek'] },
  // answers to attachments (not matched from text)
  acadLesson: { steps: ['lesson', 'learn'], card: 'bcs', act: ['calc', '/calculator'], follow: ['acadPath', 'greeks'], kw: ['lesson', 'explain', 'simpl', 'урок', 'объясн', 'проще', 'dars', 'tushuntir', 'oddiy'] },
  acadPath: { steps: ['course'], act: ['academy', '/academy'], follow: ['acadLesson', 'crush'], kw: ['course', 'start', 'order', 'курс', 'порядок', 'kurs', 'qaysi', 'tartib'] },
  img: { steps: ['image', 'calc'], stats: [['maxProfit', '+$612', 'pos'], ['maxLoss', '−$388', 'neg'], ['be', '$233.88'], ['pop', '41%']], card: 'bcs', follow: ['calcDrop', 'greeks'], kw: [] },
  file: { steps: ['file'], stats: [['rows', '24'], ['wins', '15 / 24'], ['net', '+$1,240', 'pos'], ['comm', '$87']], act: ['results', '/demo?tab=results'], follow: ['demoReview', 'demoStart'], kw: [] },
}

const BY_PAGE: Record<Page, string[]> = {
  calc: ['calcReview', 'calcDrop', 'calcLegs'],
  demo: ['demoHold', 'demoReview', 'demoStart'],
  pf: ['pfRisk', 'pfCrash', 'pfHedge', 'pfTheta'],
  bt: ['btExplain', 'btStart'],
  acad: ['acadLesson', 'acadPath'],
  other: [],
}
const GENERAL = ['ic', 'crush', 'greeks']

export function questions(t: TFunction, page: Page): { page: Question[]; general: Question[] } {
  const q = (id: string): Question => ({ id, label: t(`ai.q.${id}`), kw: SPECS[id].kw })
  return { page: BY_PAGE[page].map(q), general: GENERAL.map(q) }
}

/** free text → the closest scripted question, or null */
export function match(text: string, page: Page): string | null {
  const s = text.toLowerCase()
  const order = [...BY_PAGE[page], ...GENERAL, ...Object.keys(SPECS)]
  let best: string | null = null
  let score = 0
  for (const id of order) {
    const n = SPECS[id].kw.filter((k) => s.includes(k)).length
    if (n > score) (best = id), (score = n)
  }
  return best
}

/* example cards, priced with the same sample model as the rest of the app */
function card(t: TFunction, kind: 'ic' | 'bcs' | 'hedge'): Block {
  const tk = kind === 'bcs' ? 'AAPL' : 'SPY'
  const tt = getTicker(tk)!
  const S = tt.S
  const exp = nearExp(kind === 'hedge' ? 45 : 35)
  const step = S > 300 ? 5 : 1
  const k = (f: number) => Math.round((S * f) / step) * step
  const legs: OLeg[] =
    kind === 'ic'
      ? [{ type: 'P', K: k(0.92), exp, qty: 1 }, { type: 'P', K: k(0.95), exp, qty: -1 }, { type: 'C', K: k(1.05), exp, qty: -1 }, { type: 'C', K: k(1.08), exp, qty: 1 }]
      : kind === 'bcs'
        ? [{ type: 'C', K: k(1), exp, qty: 1 }, { type: 'C', K: k(1) + 10, exp, qty: -1 }]
        : [{ type: 'P', K: k(0.97), exp, qty: 2 }, { type: 'P', K: k(0.87), exp, qty: -2 }]
  const cost = legs.reduce((a, l) => a + l.qty * (quote(tt, l.type, l.K, dteOf(l.exp))?.mid ?? 0) * 100, 0)
  const m = (v: number) => `$${Math.round(Math.abs(v)).toLocaleString('en-US')}`
  const stats: Stat[] =
    cost < 0
      ? [{ label: t('ai.s.receive'), value: m(cost), tone: 'pos' }]
      : [{ label: t('ai.s.pay'), value: m(cost) }]
  return {
    k: 'card',
    title: `${tk} · ${t(`ai.card.${kind}`)}`,
    sub: legs.map((l) => `${l.qty > 0 ? '+' : '−'}${Math.abs(l.qty)} ${l.K}${l.type}`).join('  '),
    legs,
    cost,
    spot: S,
    stats,
  }
}

export function answer(t: TFunction, id: string, vars: Record<string, string> = {}): Answer {
  const sp = SPECS[id]
  const a = t(`ai.a.${id}`, { returnObjects: true, ...vars }) as { intro: string; list: string[]; outro: string }
  const blocks: Block[] = [{ k: 'p', text: a.intro }]
  if (sp.stats) blocks.push({ k: 'stats', items: sp.stats.map(([l, v, tone]) => ({ label: t(`ai.s.${l}`), value: v, tone })) })
  if (sp.card) blocks.push(card(t, sp.card))
  if (a.list.length) blocks.push({ k: 'list', items: a.list })
  if (a.outro) blocks.push({ k: 'p', text: a.outro })
  if (sp.act) blocks.push({ k: 'actions', items: [{ label: t(`ai.act.${sp.act[0]}`), to: sp.act[1] }] })
  return { steps: sp.steps.map((s) => t(`ai.steps.${s}`)), blocks, follow: sp.follow }
}

export function fallback(t: TFunction): Answer {
  return { steps: [], blocks: [{ k: 'p', text: t('ai.fallback') }], follow: [] }
}

/** a message with attachments: images get the screenshot reading, other files the file reading */
export function attachAnswer(t: TFunction, files: { name: string; image: boolean }[]): Answer {
  const img = files.find((f) => f.image)
  const doc = files.find((f) => !f.image)
  return doc && !img ? answer(t, 'file', { name: doc.name }) : answer(t, 'img')
}
