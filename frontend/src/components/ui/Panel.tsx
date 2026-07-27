import type { ReactNode } from 'react'
import { clsx } from 'clsx'
import { Info } from 'lucide-react'
import * as Tooltip from '@radix-ui/react-tooltip'

interface PanelProps {
  children: ReactNode
  className?: string
  title?: string
  eyebrow?: string
  description?: string
  action?: ReactNode
}

export function Panel({ children, className, title, eyebrow, description, action }: PanelProps) {
  return (
    <section className={clsx('panel', className)}>
      {(title || eyebrow || action) && (
        <header className="panel__header">
          <div>
            {eyebrow && <p className="eyebrow">{eyebrow}</p>}
            {title && <h2>{title}</h2>}
            {description && <p className="panel__description">{description}</p>}
          </div>
          {action && <div className="panel__action">{action}</div>}
        </header>
      )}
      {children}
    </section>
  )
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow: string
  title: string
  description: string
  actions?: ReactNode
}) {
  return (
    <header className="page-header">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {actions && <div className="page-header__actions">{actions}</div>}
    </header>
  )
}

export function DefinitionTooltip({ term, children }: { term: string; children: ReactNode }) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>
        <button className="definition-trigger" type="button" aria-label={`Define ${term}`}>
          <Info aria-hidden="true" size={14} />
        </button>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content className="tooltip" sideOffset={7}>
          <strong>{term}</strong>
          <span>{children}</span>
          <Tooltip.Arrow className="tooltip__arrow" />
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  )
}

export function MethodNote({ children }: { children: ReactNode }) {
  return (
    <aside className="method-note">
      <Info size={16} aria-hidden="true" />
      <p>{children}</p>
    </aside>
  )
}
