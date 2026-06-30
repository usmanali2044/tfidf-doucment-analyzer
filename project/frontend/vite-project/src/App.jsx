import { Routes, Route, Link, NavLink, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Logo, LayoutDashboard, History, Trophy } from './components/icons.jsx'
import Dashboard from './pages/Dashboard.jsx'
import PCDetail from './pages/PCDetail.jsx'
import Results from './pages/Results.jsx'
import HistoryPage from './pages/History.jsx'
import Insights from './pages/Insights.jsx'
import ThemeToggle from './components/ThemeToggle.jsx'
import { useTheme } from './useTheme.js'

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/insights', label: 'Insights', icon: Trophy, end: false },
  { to: '/history', label: 'History', icon: History, end: false },
]

// A nav pill that slides smoothly between items using a shared layoutId.
function NavBar() {
  return (
    <nav className="hidden items-center gap-1 sm:flex">
      {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className="relative inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
        >
          {({ isActive }) => (
            <>
              {isActive && (
                <motion.span
                  layoutId="nav-active-pill"
                  className="absolute inset-0 -z-10 rounded-md bg-army-100 dark:bg-army-500/20"
                  transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                />
              )}
              <Icon size={15} />
              <span>{label}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  )
}

function App() {
  const { theme, toggle } = useTheme()
  const location = useLocation()

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
          <Link to="/" className="group flex items-center gap-3">
            <motion.span
              whileHover={{ rotate: -6, scale: 1.05 }}
              transition={{ type: 'spring', stiffness: 400, damping: 18 }}
              className="grid h-9 w-9 place-items-center rounded-md border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800"
            >
              <Logo size={26} />
            </motion.span>
            <div className="leading-tight">
              <h1 className="text-[15px] font-semibold tracking-tight">
                Document Intelligence
              </h1>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Enterprise Document Scanner
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            <NavBar />
            <ThemeToggle theme={theme} onToggle={toggle} />
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl px-6 py-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            <Routes location={location}>
              <Route path="/" element={<Dashboard />} />
              <Route path="/insights" element={<Insights />} />
              <Route path="/history" element={<HistoryPage />} />
              <Route path="/pc/:pcId" element={<PCDetail />} />
              <Route path="/pc/:pcId/results/:sessionId" element={<Results />} />
            </Routes>
          </motion.div>
        </AnimatePresence>
      </main>

      
    </div>
  )
}

export default App
