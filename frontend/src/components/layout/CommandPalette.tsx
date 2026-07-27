import { useMemo, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { Command, Download, RefreshCw, Search, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { navItems } from './nav'

export function CommandPalette({
  open,
  onOpenChange,
  onRefresh,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onRefresh: () => void
}) {
  const [query, setQuery] = useState('')
  const navigate = useNavigate()
  const filtered = useMemo(() => {
    const term = query.toLowerCase()
    return navItems.filter((item) =>
      `${item.label} ${item.description}`.toLowerCase().includes(term),
    )
  }, [query])
  const act = (action: () => void) => {
    action()
    setQuery('')
    onOpenChange(false)
  }
  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) setQuery('')
    onOpenChange(nextOpen)
  }
  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="command-dialog" aria-describedby="command-description">
          <Dialog.Title className="sr-only">DRPI command palette</Dialog.Title>
          <Dialog.Description id="command-description" className="sr-only">
            Navigate, refresh data, or open export actions.
          </Dialog.Description>
          <div className="command-search">
            <Search size={18} aria-hidden="true" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Navigate or run a command…"
              aria-label="Command search"
            />
            <Dialog.Close className="icon-button" aria-label="Close command palette">
              <X size={17} />
            </Dialog.Close>
          </div>
          <div className="command-list">
            <p className="command-group-label">Navigate</p>
            {filtered.map((item) => {
              const Icon = item.icon
              return (
                <button
                  type="button"
                  className="command-item"
                  onClick={() => act(() => navigate(item.to))}
                  key={item.to}
                >
                  <Icon size={17} aria-hidden="true" />
                  <span>
                    <strong>{item.label}</strong>
                    <small>{item.description}</small>
                  </span>
                </button>
              )
            })}
            <p className="command-group-label">Actions</p>
            <button type="button" className="command-item" onClick={() => act(onRefresh)}>
              <RefreshCw size={17} aria-hidden="true" />
              <span>
                <strong>Refresh source data</strong>
                <small>Respects demo-mode network lock</small>
              </span>
            </button>
            <button
              type="button"
              className="command-item"
              onClick={() => act(() => navigate('/memo'))}
            >
              <Download size={17} aria-hidden="true" />
              <span>
                <strong>Open export center</strong>
                <small>Memo, Markdown, CSV, JSON, and print/PDF</small>
              </span>
            </button>
          </div>
          <footer className="command-footer">
            <Command size={13} /> Type to filter · Esc to close
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
