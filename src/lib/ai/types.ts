import type { OLeg } from '../../pages/demo/core'

export type Stat = { label: string; value: string; tone?: 'pos' | 'neg' }
export type Block =
  | { k: 'p'; text: string }
  | { k: 'h'; text: string }
  | { k: 'list'; items: string[]; ordered?: boolean }
  | { k: 'stats'; items: Stat[] }
  | { k: 'card'; title: string; sub?: string; legs: OLeg[]; cost: number; spot: number; stats: Stat[] }
  | { k: 'actions'; items: { label: string; to: string; run?: () => void }[] }

/** steps: short "what I did" lines shown before the answer, like tool calls */
export type Answer = { steps: string[]; blocks: Block[]; follow?: string[] }
export type Question = { id: string; label: string; kw?: string[] }
/** what a page tells the assistant: its own questions and how to answer them from the page's data */
export type Brain = { key: string; questions: Question[]; answer: (id: string) => Answer | null }
