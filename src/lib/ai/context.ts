import { createContext, useContext } from 'react'

export type AssistantApi = {
  open: () => void
  /** open the panel and ask one of the scripted questions (ids in lib/ai/script.ts) */
  ask: (id: string) => void
}
export const AssistantCtx = createContext<AssistantApi>({ open: () => {}, ask: () => {} })
export const useAssistant = () => useContext(AssistantCtx)
