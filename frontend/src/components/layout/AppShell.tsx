import { useEffect, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import {
  Check,
  ChevronLeft,
  Command,
  Download,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react'
import { clsx } from 'clsx'
import { dataApi } from '../../lib/api'
import { BENCHMARKS, CONTRACTORS, useFilterStore } from '../../store/filters'
import { navItems } from './nav'
import { CommandPalette } from './CommandPalette'

export function AppShell() {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [commandOpen, setCommandOpen] = useState(false)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const {
    tickers,
    benchmark,
    startDate,
    endDate,
    includeCovid,
    setTickers,
    setBenchmark,
    setDates,
    setIncludeCovid,
  } = useFilterStore()
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setCommandOpen((current) => !current)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])
  const refresh = useMutation({
    mutationFn: () => dataApi.refresh([...tickers, benchmark]),
    onSuccess: () => void queryClient.invalidateQueries(),
  })
  const runRefresh = () => refresh.mutate()

  return (
    <div className={clsx('app-shell', collapsed && 'app-shell--collapsed')}>
      <a href="#main-content" className="skip-link">
        Skip to analysis
      </a>
      {mobileOpen && (
        <button
          className="mobile-overlay"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <aside
        className={clsx('sidebar', mobileOpen && 'sidebar--open')}
        aria-label="Primary navigation"
      >
        <div className="brand">
          <span className="brand__mark">D</span>
          <span className="brand__text">
            <strong>DRPI</strong>
            <small>Risk Premium Intelligence</small>
          </span>
          <button
            type="button"
            className="icon-button sidebar__mobile-close"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
          >
            <X size={18} />
          </button>
        </div>
        <nav>
          {navItems.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                to={item.to}
                key={item.to}
                title={collapsed ? item.label : undefined}
                onClick={() => setMobileOpen(false)}
              >
                <Icon size={18} aria-hidden="true" />
                <span>{item.shortLabel}</span>
              </NavLink>
            )
          })}
        </nav>
        <div className="sidebar__footer">
          <div className="research-badge">
            <ShieldCheck size={16} aria-hidden="true" />
            <span>
              Research only<small>Not investment advice</small>
            </span>
          </div>
          <button
            className="sidebar__collapse"
            type="button"
            onClick={() => setCollapsed((current) => !current)}
            aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}
          >
            {collapsed ? (
              <PanelLeftOpen size={17} />
            ) : (
              <>
                <PanelLeftClose size={17} />
                <span>Collapse</span>
              </>
            )}
          </button>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <div className="topbar__leading">
            <button
              className="icon-button mobile-menu"
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={19} />
            </button>
            <button
              className="command-trigger"
              type="button"
              aria-label="Open command palette"
              onClick={() => setCommandOpen(true)}
            >
              <Command size={15} aria-hidden="true" />
              <span>Command</span>
              <kbd>Ctrl K</kbd>
            </button>
          </div>
          <div className="global-context" aria-label="Global research filters">
            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild>
                <button className="context-control" type="button">
                  <span>Universe</span>
                  <strong>{tickers.length} equities</strong>
                </button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  className="menu-content universe-menu"
                  sideOffset={7}
                  align="start"
                >
                  <DropdownMenu.Label className="menu-label">
                    Selected contractors
                  </DropdownMenu.Label>
                  {CONTRACTORS.map((ticker) => (
                    <DropdownMenu.CheckboxItem
                      className="menu-item"
                      key={ticker}
                      checked={tickers.includes(ticker)}
                      onCheckedChange={(checked) => {
                        const next = checked
                          ? [...tickers, ticker]
                          : tickers.filter((item) => item !== ticker)
                        setTickers(next)
                      }}
                      onSelect={(event) => event.preventDefault()}
                    >
                      <DropdownMenu.ItemIndicator>
                        <Check size={13} />
                      </DropdownMenu.ItemIndicator>
                      {ticker}
                    </DropdownMenu.CheckboxItem>
                  ))}
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
            <label className="context-control context-control--select">
              <span>Benchmark</span>
              <select
                value={benchmark}
                onChange={(event) => setBenchmark(event.target.value)}
                aria-label="Selected benchmark"
              >
                {BENCHMARKS.map((item) => (
                  <option value={item} key={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
            <div className="context-dates">
              <label>
                <span>From</span>
                <input
                  aria-label="Analysis start date"
                  type="date"
                  min="2000-01-01"
                  value={startDate}
                  onChange={(event) => setDates(event.target.value, endDate)}
                />
              </label>
              <ChevronLeft size={12} className="context-dates__arrow" aria-hidden="true" />
              <label>
                <span>To</span>
                <input
                  aria-label="Analysis end date"
                  type="date"
                  min={startDate}
                  value={endDate}
                  onChange={(event) => setDates(startDate, event.target.value)}
                />
              </label>
            </div>
            <label className="covid-toggle">
              <input
                type="checkbox"
                checked={includeCovid}
                onChange={(event) => setIncludeCovid(event.target.checked)}
              />
              <span>Show COVID</span>
            </label>
          </div>
          <div className="topbar__actions">
            <span className="top-status" title="Audited seed snapshot">
              <i /> Demo
            </span>
            <button
              className="icon-button"
              type="button"
              onClick={runRefresh}
              disabled={refresh.isPending}
              aria-label="Refresh source data"
            >
              <RefreshCw className={refresh.isPending ? 'spin' : undefined} size={17} />
            </button>
            <button
              className="button button--primary export-button"
              type="button"
              aria-label="Open memo and export center"
              onClick={() => navigate('/memo')}
            >
              <Download size={15} aria-hidden="true" />
              <span>Export</span>
            </button>
          </div>
        </header>
        {refresh.data?.warning && (
          <div className="refresh-notice" role="status">
            {refresh.data.warning}
          </div>
        )}
        {refresh.isError && (
          <div className="refresh-notice refresh-notice--error" role="alert">
            {refresh.error.message}
          </div>
        )}
        <main id="main-content" tabIndex={-1}>
          <Outlet />
        </main>
        <footer className="app-footer">
          <span>DRPI v0.1.0</span>
          <span>For research and educational purposes only. Not investment advice.</span>
          <a href="/api/docs" target="_blank" rel="noreferrer">
            API docs
          </a>
        </footer>
      </div>
      <CommandPalette open={commandOpen} onOpenChange={setCommandOpen} onRefresh={runRefresh} />
    </div>
  )
}
