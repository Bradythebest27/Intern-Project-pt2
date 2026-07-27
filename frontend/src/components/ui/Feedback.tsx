import { AlertTriangle, DatabaseZap, LoaderCircle, RotateCcw } from 'lucide-react'
import { clsx } from 'clsx'
import type { DataMode, SourceStatus } from '../../types'
import { formatAge, formatDate } from '../../lib/format'

export function PageLoading() {
  return (
    <div className="page-loading" role="status" aria-live="polite">
      <div className="skeleton skeleton--title" />
      <div className="metric-grid">
        {[0, 1, 2, 3].map((item) => (
          <div className="skeleton skeleton--card" key={item} />
        ))}
      </div>
      <div className="skeleton skeleton--chart" />
      <span className="sr-only">Loading research analysis</span>
    </div>
  )
}

export function InlineLoading({ label = 'Calculating analysis' }: { label?: string }) {
  return (
    <div className="inline-loading" role="status">
      <LoaderCircle className="spin" size={18} aria-hidden="true" />
      <span>{label}</span>
    </div>
  )
}

export function ErrorPanel({ error, retry }: { error: Error; retry?: () => void }) {
  return (
    <section className="error-panel" role="alert">
      <AlertTriangle aria-hidden="true" />
      <div>
        <h2>Analysis could not be loaded</h2>
        <p>{error.message || 'An unexpected request error occurred.'}</p>
      </div>
      {retry && (
        <button className="button button--secondary" type="button" onClick={retry}>
          <RotateCcw size={15} aria-hidden="true" /> Retry
        </button>
      )}
    </section>
  )
}

export function EmptyState({
  title = 'No defensible data available',
  description = 'Change the selected ticker or date range. Missing values are never converted to zero.',
}: {
  title?: string
  description?: string
}) {
  return (
    <div className="empty-state">
      <DatabaseZap size={28} aria-hidden="true" />
      <h3>{title}</h3>
      <p>{description}</p>
    </div>
  )
}

const modeLabels: Record<DataMode, string> = {
  fresh: 'Live / fresh',
  cached: 'Cached',
  stale: 'Stale fallback',
  demo: 'Audited demo snapshot',
  partial: 'Partial coverage',
  error: 'Source error',
}

export function StatusBadge({ mode }: { mode: DataMode }) {
  return <span className={clsx('status-badge', `status-badge--${mode}`)}>{modeLabels[mode]}</span>
}

export function StatusBanner({ status }: { status: SourceStatus }) {
  return (
    <aside
      className={clsx('status-banner', `status-banner--${status.mode}`)}
      aria-label="Data status"
    >
      <div>
        <StatusBadge mode={status.mode} />
        <strong>{status.source}</strong>
      </div>
      <p>
        {status.warning ??
          `Fetched ${formatDate(status.fetched_at)} · ${formatAge(status.cache_age_seconds)}`}
      </p>
    </aside>
  )
}
