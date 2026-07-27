import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { DataTable, type ColumnSpec } from '../components/ui/DataTable'
import { StatusBanner } from '../components/ui/Feedback'
import { MetricCard } from '../components/ui/MetricCard'

describe('shared research components', () => {
  it('announces explicit stale-cache status', () => {
    render(
      <StatusBanner
        status={{
          mode: 'stale',
          source: 'Cached provider response',
          fetched_at: '2026-01-01',
          cache_age_seconds: 90000,
          warning: 'Upstream failed; stale cache used.',
        }}
      />,
    )
    expect(screen.getByText('Stale fallback')).toBeInTheDocument()
    expect(screen.getByText(/stale cache used/i)).toBeInTheDocument()
  })

  it('renders metric context without relying on color alone', () => {
    render(
      <MetricCard
        label="Median score"
        value="55.0"
        detail="0 to 100 modeled range"
        tone="warning"
      />,
    )
    expect(screen.getByText('Median score')).toBeInTheDocument()
    expect(screen.getByText('55.0')).toBeInTheDocument()
    expect(screen.getByText(/modeled range/i)).toBeInTheDocument()
  })

  it('filters and sorts an accessible data table', async () => {
    const user = userEvent.setup()
    const rows = [
      { ticker: 'LMT', score: 55 },
      { ticker: 'RTX', score: 42 },
    ]
    const columns: ColumnSpec<(typeof rows)[number]>[] = [
      { id: 'ticker', header: 'Ticker', accessor: 'ticker' },
      { id: 'score', header: 'Score', accessor: 'score' },
    ]
    render(<DataTable data={rows} columns={columns} label="Test ranking" />)
    expect(screen.getByRole('table', { name: 'Test ranking' })).toBeInTheDocument()
    await user.type(screen.getByPlaceholderText('Filter rows…'), 'RTX')
    expect(screen.getByText('RTX')).toBeInTheDocument()
    expect(screen.queryByText('LMT')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /score/i }))
    expect(screen.getByText('1 of 2 rows')).toBeInTheDocument()
  })
})
