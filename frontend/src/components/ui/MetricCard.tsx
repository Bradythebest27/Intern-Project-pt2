import type { ReactNode } from 'react'
import { clsx } from 'clsx'

interface MetricCardProps {
  label: string
  value: string
  detail?: string
  tone?: 'positive' | 'warning' | 'negative' | 'neutral' | 'accent'
  icon?: ReactNode
  children?: ReactNode
}

export function MetricCard({
  label,
  value,
  detail,
  tone = 'neutral',
  icon,
  children,
}: MetricCardProps) {
  return (
    <article className={clsx('metric-card', `metric-card--${tone}`)}>
      <div className="metric-card__top">
        <p>{label}</p>
        {icon && <span aria-hidden="true">{icon}</span>}
      </div>
      <strong className="metric-card__value">{value}</strong>
      {detail && <p className="metric-card__detail">{detail}</p>}
      {children}
    </article>
  )
}

export function MiniMetric({
  label,
  value,
  tone = 'neutral',
}: {
  label: string
  value: string
  tone?: 'positive' | 'warning' | 'negative' | 'neutral'
}) {
  return (
    <div className={clsx('mini-metric', `text-${tone}`)}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}
