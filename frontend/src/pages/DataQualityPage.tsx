import { useQuery } from '@tanstack/react-query'
import { Database, FileCheck2, History, ShieldCheck } from 'lucide-react'
import { dataApi } from '../lib/api'
import { formatDate, formatNumber, formatPercent } from '../lib/format'
import { useFilterStore } from '../store/filters'
import { DataTable, type ColumnSpec } from '../components/ui/DataTable'
import { ErrorPanel, PageLoading, StatusBanner } from '../components/ui/Feedback'
import { MetricCard } from '../components/ui/MetricCard'
import { MethodNote, PageHeader, Panel } from '../components/ui/Panel'
import type { DataQualityRow } from '../types'

export default function DataQualityPage() {
  const { tickers, benchmark } = useFilterStore()
  const universe = [...new Set([...tickers, benchmark])]
  const query = useQuery({
    queryKey: ['quality', universe],
    queryFn: ({ signal }) => dataApi.quality(universe, signal),
  })
  if (query.isLoading) return <PageLoading />
  if (query.isError) return <ErrorPanel error={query.error} retry={() => void query.refetch()} />
  if (!query.data) return null
  const data = query.data
  const averageCoverage = data.rows.length
    ? data.rows.reduce((sum, row) => sum + row.coverage, 0) / data.rows.length
    : null
  const staleCount = data.rows.filter(
    (row) => row.status === 'stale' || row.status === 'partial',
  ).length
  const columns: ColumnSpec<DataQualityRow>[] = [
    {
      id: 'ticker',
      header: 'Ticker',
      accessor: 'ticker',
      cell: (row) => <strong className="mono text-accent">{row.ticker}</strong>,
    },
    { id: 'type', header: 'Instrument', accessor: 'quote_type' },
    {
      id: 'grade',
      header: 'Grade',
      accessor: 'grade',
      cell: (row) => <span className="grade-badge">{row.grade}</span>,
    },
    {
      id: 'coverage',
      header: 'Coverage',
      accessor: 'coverage',
      cell: (row) => (
        <>
          <span className="quality-meter">
            <i style={{ width: `${row.coverage * 100}%` }} />
          </span>{' '}
          {formatPercent(row.coverage, 0)}
        </>
      ),
    },
    {
      id: 'rows',
      header: 'Price rows',
      accessor: 'price_rows',
      cell: (row) => formatNumber(row.price_rows, 0),
    },
    {
      id: 'start',
      header: 'Start',
      accessor: 'date_start',
      cell: (row) => formatDate(row.date_start),
    },
    { id: 'end', header: 'End', accessor: 'date_end', cell: (row) => formatDate(row.date_end) },
    {
      id: 'missing',
      header: 'Missing sessions est.',
      accessor: 'missing_sessions_estimate',
      cell: (row) => formatNumber(row.missing_sessions_estimate, 0),
    },
    {
      id: 'profile',
      header: 'Profile fields',
      accessor: 'profile_completeness',
      cell: (row) => formatPercent(row.profile_completeness, 0),
    },
    {
      id: 'years',
      header: 'Statement years',
      accessor: 'statement_years',
      cell: (row) => (row.statement_years.length ? row.statement_years.join(', ') : 'Unavailable'),
    },
    {
      id: 'fundamental',
      header: 'Manual filing',
      accessor: 'manual_fundamental_available',
      cell: (row) =>
        row.backlog_required
          ? row.manual_fundamental_available
            ? 'Available'
            : 'Unavailable'
          : 'Not required (ETF)',
    },
    {
      id: 'age',
      header: 'Source age',
      accessor: 'source_age_days',
      cell: (row) =>
        row.source_age_days === null ? 'Unavailable' : `${formatNumber(row.source_age_days, 0)}d`,
    },
    {
      id: 'status',
      header: 'Status',
      accessor: 'status',
      cell: (row) => (
        <span className={`status-badge status-badge--${row.status}`}>{row.status}</span>
      ),
    },
  ]
  return (
    <>
      <PageHeader
        eyebrow="Evidence ledger"
        title="Data Quality & Methodology"
        description="Inspect field-level coverage, market history, provider freshness, ETF exceptions, deterministic calculation runs, and the methodology used to avoid false precision."
      />
      <StatusBanner status={data.status} />
      <div className="stack">
        <div className="metric-grid">
          <MetricCard
            label="Average coverage"
            value={formatPercent(averageCoverage, 0)}
            detail={`${data.rows.length} selected instruments`}
            tone="accent"
            icon={<ShieldCheck size={18} />}
          />
          <MetricCard
            label="Market observations"
            value={formatNumber(
              data.rows.reduce((sum, row) => sum + row.price_rows, 0),
              0,
              true,
            )}
            detail="Valid adjusted-price rows"
            icon={<Database size={18} />}
          />
          <MetricCard
            label="Partial / stale"
            value={formatNumber(staleCount, 0)}
            detail="Explicitly labeled instruments"
            tone={staleCount ? 'warning' : 'positive'}
            icon={<History size={18} />}
          />
          <MetricCard
            label="Calculation runs"
            value={formatNumber(data.calculation_runs.length, 0)}
            detail="Recent reproducibility records"
            icon={<FileCheck2 size={18} />}
          />
        </div>
        <Panel
          title="Instrument coverage"
          eyebrow="Missingness is evidence"
          description="ETF completeness is evaluated against ETF-appropriate fields; backlog is not incorrectly required for funds."
        >
          <DataTable
            data={data.rows}
            columns={columns}
            label="Instrument data quality"
            filename="drpi-data-quality.csv"
          />
        </Panel>
        <div className="content-grid content-grid--equal">
          <Panel title="Methodology ledger" eyebrow="Current formula rules">
            <dl className="metadata-grid">
              {Object.entries(data.methodology).map(([key, value]) => (
                <div key={key}>
                  <dt>{key.replaceAll('_', ' ')}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </Panel>
          <Panel title="Recent calculation runs" eyebrow="Reproducibility">
            <div className="formula-box">
              {data.calculation_runs.length
                ? JSON.stringify(data.calculation_runs.slice(0, 12), null, 2)
                : 'No calculation runs have been persisted yet.'}
            </div>
          </Panel>
        </div>
        <MethodNote>
          Coverage is not confidence in an investment conclusion. It indicates whether expected
          inputs exist. Unavailable values remain null, stale data is labeled, and source age is
          measured from retained source metadata.
        </MethodNote>
      </div>
    </>
  )
}
