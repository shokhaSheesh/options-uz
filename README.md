# options.uz — redesign (React + TypeScript)

Rebuild of the options.uz client project in a new design system. Built phase by phase.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check + production build into dist/
```

## Stack
Vite · React 19 · TypeScript · Tailwind CSS v4 · React Router · i18next (UZ / RU / EN) · lucide-react

## Structure
- `src/index.css` — design tokens (dark + light themes), base styles
- `src/i18n/` — `uz.ts` is the source of truth; `ru.ts` / `en.ts` are typed against it (a missing key fails the build)
- `src/lib/nav.ts` — information architecture: 3 groups (Tools / Trading / Research) + Terminal Pro + Pricing
- `src/lib/theme.tsx` — light/dark theme (saved in localStorage, follows the OS on first visit)
- `src/components/` — Header (desktop dropdowns + mobile sheet), Footer, shared UI
- `src/pages/landing/` — landing page sections
- `src/pages/Placeholder.tsx` — sections not yet redesigned

## Roadmap
1. ✅ Foundation + landing page
2. Options calculator
3. Earnings Scanner
4. Demo trading
5. Portfolio
6. Smart Backtest
7. Remaining sections (Historical, Risk, Scanners, Financials, 13F, Journal, Help, Account, Admin, Terminal Pro)
