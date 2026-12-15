import {
  Calculator, History, FlaskConical, LineChart, Wallet, Users, Sparkles,
  ScanSearch, ShieldAlert, FileBarChart, Landmark, GraduationCap, type LucideIcon,
} from 'lucide-react'

export type NavKey =
  | 'academy' | 'calculator' | 'demo' | 'earnings' | 'journal'
  | 'scanners' | 'risk' | 'financials' | 'institutions' | 'historical' | 'backtest' | 'whatif'

/** top: shown as a direct link in the desktop header */
export type NavItem = { key: NavKey; path: string; icon: LucideIcon; pro?: boolean; exclusive?: boolean; top?: boolean }
export type NavGroup = { key: 'main' | 'terminal'; items: NavItem[] }

/**
 * First release (client, meeting 10 Dec, 01:51): Academy, Calculator, Demo trading and the AI teacher
 * (header button) up front; Terminal Pro holds the research tools, earnings reports included (01:52).
 * Traders journal (student rating) stays reachable from More and the footer until the gamification work.
 */
export const NAV: NavGroup[] = [
  {
    key: 'main',
    items: [
      { key: 'academy', path: '/academy', icon: GraduationCap, top: true },
      { key: 'calculator', path: '/calculator', icon: Calculator, top: true },
      // the historical calculator is a mode of the Calculator (Hozir | Tarixda), not a Terminal tool
      { key: 'historical', path: '/historical', icon: History, pro: true },
      { key: 'demo', path: '/demo', icon: Wallet, top: true },
      { key: 'journal', path: '/journal', icon: Users },
    ],
  },
  {
    key: 'terminal',
    items: [
      { key: 'earnings', path: '/earnings', icon: Sparkles, pro: true, exclusive: true },
      { key: 'scanners', path: '/scanners', icon: ScanSearch, pro: true },
      { key: 'risk', path: '/risk', icon: ShieldAlert },
      { key: 'financials', path: '/financials', icon: FileBarChart, pro: true },
      { key: 'institutions', path: '/institutions', icon: Landmark, pro: true },
      { key: 'backtest', path: '/backtest', icon: LineChart, pro: true },
      { key: 'whatif', path: '/what-if', icon: FlaskConical },
    ],
  },
]

export const ALL_ITEMS = NAV.flatMap((g) => g.items)
export const TOP_ITEMS = NAV[0].items.filter((i) => i.top)
export const TERMINAL_TOOLS = NAV[1].items
