import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { EChartsOption } from 'echarts'
import { analysisApi } from '../lib/api'
import { CHART_COLORS, formatDate, formatNumber, formatPercent, valueTone } from '../lib/format'
import { CONTRACTORS, useAnalysisFilters } from '../store/filters'
import { Chart } from '../components/ui/Chart'
import { DataTable, type ColumnSpec } from '../components/ui/DataTable'
import { ErrorPanel, PageLoading } from '../components/ui/Feedback'
import { MetricCard } from '../components/ui/MetricCard'
import { SegmentedControl, SelectField } from '../components/ui/Controls'
import { MethodNote, PageHeader, Panel } from '../components/ui/Panel'
import type { ValuationRow } from '../types'

type Multiple = 'pe' | 'ps' | 'ev_ebitda'
const labels: Record<Multiple, string> = {
  pe: 'P/E proxy',
  ps: 'P/S proxy',
  ev_ebitda: 'EV / EBITDA proxy',
}

export default function ValuationPage() {
  const filters = useAnalysisFilters()
  const [ticker, setTicker] = useState(filters.tickers[0] ?? CONTRACTORS[0])
  const [multiple, setMultiple] = useState<Multiple>('pe')
  const query = useQuery({
    queryKey: ['valuation', filters, ticker],
    queryFn: ({ signal }) => analysisApi.valuation(filters, ticker, signal),
  })
  const summary = query.data?.summaries[multiple]
  const option = useMemo<EChartsOption>(
    () => ({
      color: CHART_COLORS,
      xAxis: { type: 'category', data: query.data?.rows.map((row) => row.fiscal_year) ?? [] },
      yAxis: { type: 'value', name: labels[multiple], min: 0 },
      series: [
        {
          name: labels[multiple],
          type: 'bar',
          barMaxWidth: 34,
          data: query.data?.rows.map((row) => row[multiple]) ?? [],
          itemStyle: { color: '#32d6ff', borderRadius: [4, 4, 0, 0] },
        },
        {
          name: 'Historical median',
          type: 'line',
          symbol: 'none',
          data: query.data?.rows.map(() => summary?.median ?? null) ?? [],
          lineStyle: { color: '#f4b860', type: 'dashed', width: 1.5 },
        },
      ],
    }),
    [multiple, query.data, summary?.median],
  )
  if (query.isLoading) return <PageLoading />
  if (query.isError) return <ErrorPanel error={query.error} retry={() => void query.refetch()} />
  if (!query.data) return null
  const data = query.data
  const columns: ColumnSpec<ValuationRow>[] = [
    { id: 'year', header: 'Fiscal year', accessor: 'fiscal_year' },
    {
      id: 'fiscalDate',
      header: 'Fiscal date',
      accessor: 'fiscal_date',
      cell: (row) => formatDate(row.fiscal_date),
    },
    {
      id: 'priceDate',
      header: 'Price observation',
      accessor: 'price_date',
      cell: (row) => formatDate(row.price_date),
    },
    {
      id: 'price',
      header: 'Normalized price',
      accessor: 'fiscal_year_end_price',
      cell: (row) => `${row.currency} ${formatNumber(row.fiscal_year_end_price, 2)}`,
    },
    { id: 'pe', header: 'P/E', accessor: 'pe', cell: (row) => formatNumber(row.pe, 1) },
    { id: 'ps', header: 'P/S', accessor: 'ps', cell: (row) => formatNumber(row.ps, 1) },
    {
      id: 'evEbitda',
      header: 'EV / EBITDA',
      accessor: 'ev_ebitda',
      cell: (row) => formatNumber(row.ev_ebitda, 1),
    },
    {
      id: 'revenue',
      header: 'Revenue',
      accessor: 'revenue',
      cell: (row) => formatNumber(row.revenue, 0, true),
    },
    {
      id: 'ebitda',
      header: 'EBITDA',
      accessor: 'ebitda',
      cell: (row) => formatNumber(row.ebitda, 0, true),
    },
    { id: 'basis', header: 'Share basis', accessor: 'share_basis' },
    { id: 'method', header: 'Period method', accessor: 'period_method' },
    { id: 'source', header: 'Provider', accessor: 'source' },
  ]
  return (
    <>
      <PageHeader
        eyebrow="Fundamental context"
        title="Historical Valuation"
        description="Reconstruct defensible annual valuation proxies from provider statements and the last available market price on or before each fiscal year end."
        actions={
          <>
            <SelectField compact label="Company" value={ticker} onChange={setTicker}>
              {CONTRACTORS.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </SelectField>
            <SegmentedControl
              label="Valuation multiple"
              value={multiple}
              onChange={setMultiple}
              options={(Object.keys(labels) as Multiple[]).map((value) => ({
                value,
                label: labels[value],
              }))}
            />
          </>
        }
      />
      <div className="stack">
        <div className="metric-grid metric-grid--3">
          <MetricCard
            label={`Current ${labels[multiple]}`}
            value={formatNumber(summary?.current, 1)}
            detail="Most recent usable fiscal observation"
            tone="accent"
          />
          <MetricCard
            label="Historical median"
            value={formatNumber(summary?.median, 1)}
            detail={`Interquartile range ${formatNumber(summary?.q1, 1)}–${formatNumber(summary?.q3, 1)}`}
          />
          <MetricCard
            label="Premium to median"
            value={formatPercent(summary?.premium_to_median)}
            detail="Positive indicates above own-history median"
            tone={
              valueTone(summary?.premium_to_median) === 'positive'
                ? 'warning'
                : valueTone(summary?.premium_to_median)
            }
          />
        </div>
        <Panel
          title={`${ticker} ${labels[multiple]} history`}
          eyebrow="Annual proxy"
          description="Only observations with valid denominators are plotted; unavailable statement values remain gaps."
        >
          <Chart
            option={option}
            label={`${ticker} historical ${labels[multiple]}`}
            summary={`${ticker} annual ${labels[multiple]} observations: ${data.rows.map((row) => `${row.fiscal_year} ${formatNumber(row[multiple], 1)}`).join(', ')}.`}
            height={390}
          />
        </Panel>
        <Panel
          title="Valuation reconstruction"
          eyebrow="Auditable inputs"
          description="Raw quote and normalized price are retained alongside fiscal dates and period methods."
        >
          <DataTable
            data={data.rows}
            columns={columns}
            label={`${ticker} historical valuation reconstruction`}
            filename={`drpi-${ticker}-valuation.csv`}
          />
        </Panel>
        <MethodNote>
          {data.notice} London-listed price quotes are normalized from pence to pounds where
          required. Annual flow statements are summed when quarterly periods are used; balance-sheet
          stocks use the latest period. Negative or zero denominators are rejected.
        </MethodNote>
      </div>
    </>
  )
}
