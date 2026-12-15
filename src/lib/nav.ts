import {
  Calculator, History, FlaskConical, LineChart, Wallet, PieChart, Users, Sparkles,
  ScanSearch, ShieldAlert, FileBarChart, Landmark, GraduationCap, type LucideIcon,
} from 'lucide-react'

export type NavKey =
  | 'academy' | 'calculator' | 'demo' | 'portfolio' | 'earnings' | 'journal'
  | 'scanners' | 'risk' | 'financials' | 'institutions' | 'historical' | 'backtest' | 'whatif'

/** top: shown as a direct link in the desktop header */
export type NavItem = { key: NavKey; path: string; icon: LucideIcon; pro?: boolean; exclusive?: boolean; top?: boolean }
export type NavGroup = { key: 'main' | 'terminal'; items: NavItem[] }

/**
 * Client's module list (meeting 10 Dec): Academy, Calculator, Demo trading, Terminal Pro,
 * Earnings reports, Traders journal (student rating), AI teacher (header button).
 * The other research tools live inside Terminal Pro.
 */
export const NAV: NavGroup[] = [
  {
    key: 'main',
    items: [
      { key: 'academy', path: '/academy', icon: GraduationCap, top: true },
      { key: 'calculator', path: '/calculator', icon: Calculator, top: true },
      { key: 'demo', path: '/demo', icon: Wallet, top: true },
      { key: 'portfolio', path: '/portfolio', icon: PieChart },
      { key: 'earnings', path: '/earnings', icon: Sparkles, pro: true, exclusive: true, top: true },
      { key: 'journal', path: '/journal', icon: Users, top: true },
    ],
  },
  {
    key: 'terminal',
    items: [
      { key: 'scanners', path: '/scanners', icon: ScanSearch, pro: true },
      { key: 'risk', path: '/risk', icon: ShieldAlert },
      { key: 'financials', path: '/financials', icon: FileBarChart, pro: true },
      { key: 'institutions', path: '/institutions', icon: Landmark, pro: true },
      { key: 'historical', path: '/historical', icon: History, pro: true },
      { key: 'backtest', path: '/backtest', icon: LineChart, pro: true },
      { key: 'whatif', path: '/what-if', icon: FlaskConical },
    ],
  },
]

export const ALL_ITEMS = NAV.flatMap((g) => g.items)
export const TOP_ITEMS = NAV[0].items.filter((i) => i.top)
export const TERMINAL_TOOLS = NAV[1].items
