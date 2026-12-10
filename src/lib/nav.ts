import {
  Calculator, History, FlaskConical, LineChart, Wallet, PieChart, Users, Sparkles,
  ScanSearch, ShieldAlert, FileBarChart, Landmark, type LucideIcon,
} from 'lucide-react'

export type NavKey =
  | 'calculator' | 'historical' | 'whatif' | 'backtest'
  | 'demo' | 'portfolio' | 'journal'
  | 'earnings' | 'scanners' | 'risk' | 'financials' | 'institutions'

export type NavItem = { key: NavKey; path: string; icon: LucideIcon; pro?: boolean; exclusive?: boolean }
export type NavGroup = { key: 'tools' | 'trading' | 'research'; items: NavItem[] }

/** Regrouped IA: 15 flat menu items → 3 groups + Terminal Pro + Pricing. */
export const NAV: NavGroup[] = [
  {
    key: 'tools',
    items: [
      { key: 'calculator', path: '/calculator', icon: Calculator },
      { key: 'historical', path: '/historical', icon: History, pro: true },
      { key: 'whatif', path: '/what-if', icon: FlaskConical },
      { key: 'backtest', path: '/backtest', icon: LineChart, pro: true },
    ],
  },
  {
    key: 'trading',
    items: [
      { key: 'demo', path: '/demo', icon: Wallet },
      { key: 'portfolio', path: '/portfolio', icon: PieChart },
      { key: 'journal', path: '/journal', icon: Users },
    ],
  },
  {
    key: 'research',
    items: [
      { key: 'earnings', path: '/earnings', icon: Sparkles, pro: true, exclusive: true },
      { key: 'scanners', path: '/scanners', icon: ScanSearch, pro: true },
      { key: 'risk', path: '/risk', icon: ShieldAlert },
      { key: 'financials', path: '/financials', icon: FileBarChart, pro: true },
      { key: 'institutions', path: '/institutions', icon: Landmark, pro: true },
    ],
  },
]

export const ALL_ITEMS = NAV.flatMap((g) => g.items)
