import { useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation, useSearchParams } from 'react-router-dom'
import Header from './components/Header'
import Footer from './components/Footer'
import { AssistantProvider } from './components/Assistant'
import Landing from './pages/landing/Landing'
import PricingPage from './pages/PricingPage'
import Placeholder from './pages/Placeholder'
import Calculator from './pages/calculator/Calculator'
import Scanner from './pages/earnings/Scanner'
import Demo from './pages/demo/Demo'
import EarningsAnalysis from './pages/earnings/EarningsAnalysis'
import States from './pages/states/States'
import Backtest from './pages/backtest/Backtest'
import Historical from './pages/historical/Historical'
import Scanners from './pages/scanners/Scanners'
import Journal from './pages/journal/Journal'
import Profile from './pages/journal/Profile'
import Risk from './pages/risk/Risk'
import WhatIf from './pages/whatif/WhatIf'
import Financials from './pages/financials/Financials'
import Institutions from './pages/institutions/Institutions'
import Terminal from './pages/terminal/Terminal'
import Academy from './pages/academy/Academy'
import Login from './pages/auth/Login'
import ProfilePage from './pages/auth/Profile'
import AddCard from './pages/billing/AddCard'
import Checkout from './pages/billing/Checkout'
import LessonPage, { CourseRedirect } from './pages/academy/Lesson'

/** Portfolio now lives inside Demo savdo; old links (and their tabs) still land in the right place */
function PortfolioRedirect() {
  const [sp] = useSearchParams()
  const tab = sp.get('tab')
  const to = tab === 'positions' ? '/demo?tab=positions' : tab === 'journal' ? '/demo?tab=results' : tab === 'risk' || tab === 'protect' ? `/demo?tab=portfolio&view=${tab}` : '/demo?tab=portfolio'
  return <Navigate to={to} replace />
}

function ScrollTop() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (!hash) window.scrollTo(0, 0)
  }, [pathname, hash])
  return null
}

/** On phones the app has no marketing footer except on home and pricing */
function FooterSlot() {
  const { pathname } = useLocation()
  const full = pathname === '/' || pathname === '/pricing'
  return (
    <>
      <div className={full ? undefined : 'max-md:hidden'}>
        <Footer />
      </div>
      {/* room for the tab bar */}
      <div className="h-[calc(58px+env(safe-area-inset-bottom))] md:hidden" aria-hidden />
    </>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollTop />
      <AssistantProvider>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-accent focus:px-4 focus:py-2 focus:text-accent-ink">
        Skip to content
      </a>
      <div className="flex min-h-screen flex-col">
        <Header />
        <main id="main" className="flex-1">
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/pricing" element={<PricingPage />} />
            <Route path="/login" element={<Login />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/profile/cards/new" element={<AddCard />} />
            <Route path="/checkout" element={<Checkout />} />
            <Route path="/academy" element={<Academy />} />
            <Route path="/academy/:course" element={<CourseRedirect />} />
            <Route path="/academy/:course/:item" element={<LessonPage />} />
            <Route path="/calculator" element={<Calculator />} />
            <Route path="/earnings" element={<Scanner />} />
            <Route path="/earnings/:tk" element={<EarningsAnalysis />} />
            <Route path="/demo" element={<Demo />} />
            <Route path="/portfolio" element={<PortfolioRedirect />} />
            <Route path="/historical" element={<Historical />} />
            <Route path="/scanners" element={<Scanners />} />
            <Route path="/journal" element={<Journal />} />
            <Route path="/journal/:handle" element={<Profile />} />
            <Route path="/what-if" element={<WhatIf />} />
            <Route path="/risk" element={<Risk />} />
            <Route path="/risk/:tk" element={<Risk />} />
            <Route path="/financials" element={<Financials />} />
            <Route path="/financials/:tk" element={<Financials />} />
            <Route path="/institutions" element={<Institutions />} />
            <Route path="/institutions/:tk" element={<Institutions />} />
            <Route path="/terminal" element={<Terminal />} />
            <Route path="/backtest" element={<Backtest />} />
            <Route path="/states" element={<States />} />
            <Route path="*" element={<Placeholder />} />
          </Routes>
        </main>
        <FooterSlot />
      </div>
      </AssistantProvider>
    </BrowserRouter>
  )
}
