import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { EChartsOption } from 'echarts'
import { analysisApi } from '../lib/api'
import { CHART_COLORS, formatNumber, formatPercent } from '../lib/format'
import { useAnalysisFilters, useFilterStore, type DerivativeMetric } from '../store/filters'
import { Chart } from '../components/ui/Chart'
import { DataTable, type ColumnSpec } from '../components/ui/DataTable'
import { ErrorPanel, PageLoading } from '../components/ui/Feedback'
import { RangeField, SelectField } from '../components/ui/Controls'
import { MethodNote, PageHeader, Panel } from '../components/ui/Panel'
import type { DerivativeSummary } from '../types'

interface SummaryRow extends DerivativeSummary {
  ticker: string
}

const metricLabels: Record<DerivativeMetric, string> = {
  smoothed_velocity: 'Smoothed velocity',
  smoothed_acceleration: 'Smoothed acceleration',
  rolling_volatility: 'Rolling volatility',
  rolling_velocity: 'Rolling velocity',
  rolling_acceleration: 'Rolling acceleration',
}

export default function DerivativesPage() {
  const filters = useAnalysisFilters()
  const {
    derivativeMetric,
    setDerivativeMetric,
    lookback,
    setLookback,
    smoothingWindow,
    setSmoothingWindow,
  } = useFilterStore()
  const [selected, setSelected] = useState(filters.tickers[0])
  const query = useQuery({
    queryKey: ['derivatives', filters, derivativeMetric, lookback, smoothingWindow],
    queryFn: ({ signal }) =>
      analysisApi.derivatives(filters, lookback, smoothingWindow, derivativeMetric, signal),
  })
  const selectedRow = query.data?.rows.find((row) => row.ticker === selected) ?? query.data?.rows[0]
  const option = useMemo<EChartsOption>(
    () => ({
      color: CHART_COLORS,
      xAxis: { type: 'time' },
      yAxis: { type: 'value', scale: true },
      dataZoom: [
        { type: 'inside' },
        {
          type: 'slider',
          height: 16,
          bottom: 6,
          fillerColor: 'rgba(50,214,255,.12)',
          borderColor: 'transparent',
        },
      ],
      grid: { left: 58, right: 25, top: 55, bottom: 62 },
      series: (query.data?.rows ?? []).map((row, index) => ({
        name: row.ticker,
        type: 'line',
        showSymbol: false,
        sampling: 'lttb',
        data: row.series.map((point) => [point.date, point[derivativeMetric] ?? null]),
        lineStyle: {
          width: row.ticker === selectedRow?.ticker ? 2.4 : 1.2,
          opacity: row.ticker === selectedRow?.ticker ? 1 : 0.5,
        },
        itemStyle: { color: CHART_COLORS[index % CHART_COLORS.length] },
      })),
    }),
    [derivativeMetric, query.data, selectedRow?.ticker],
  )
  if (query.isLoading) return <PageLoading />
  if (query.isError) return <ErrorPanel error={query.error} retry={() => void query.refetch()} />
  if (!query.data) return null
  const data = query.data
  const summaryRows: SummaryRow[] = data.rows.map((row) => ({ ticker: row.ticker, ...row.summary }))
  const columns: ColumnSpec<SummaryRow>[] = [
    {
      id: 'ticker',
      header: 'Ticker',
      accessor: 'ticker',
      cell: (row) => (
        <button
          className="button button--quiet mono"
          type="button"
          onClick={() => setSelected(row.ticker)}
        >
          {row.ticker}
        </button>
      ),
    },
    {
      id: 'state',
      header: 'Diagnostic state',
      accessor: 'interpretation',
      cell: (row) => (
        <span className="action-badge action-badge--neutral">{row.interpretation}</span>
      ),
    },
    {
      id: 'velocity',
      header: 'Latest velocity',
      accessor: 'latest_velocity',
      cell: (row) => formatPercent(row.latest_velocity, 3),
    },
    {
      id: 'acceleration',
      header: 'Latest acceleration',
      accessor: 'latest_acceleration',
      cell: (row) => formatPercent(row.latest_acceleration, 3),
    },
    {
      id: 'z',
      header: 'Acceleration z',
      accessor: 'acceleration_z_score',
      cell: (row) => formatNumber(row.acceleration_z_score, 2),
    },
    {
      id: 'quality',
      header: 'Trend quality',
      accessor: 'trend_quality',
      cell: (row) => formatPercent(row.trend_quality, 0),
    },
    {
      id: 'jerk',
      header: 'Jerk volatility',
      accessor: 'jerk_volatility',
      cell: (row) => formatNumber(row.jerk_volatility, 5),
    },
    {
      id: 'n',
      header: 'Observations',
      accessor: 'observations',
      cell: (row) => formatNumber(row.observations, 0),
    },
  ]
  return (
    <>
      <PageHeader
        eyebrow="Higher-order price behavior"
        title="Derivative Diagnostics"
        description="Inspect log-price velocity, acceleration, jerk, and rolling stability as descriptive diagnostics—not physical laws, forecasts, or trading signals."
      />
      <div className="stack">
        <Panel title="Diagnostic controls" eyebrow="Recalculate">
          <div className="control-row">
            <SelectField
              label="Displayed metric"
              value={derivativeMetric}
              onChange={(value) => setDerivativeMetric(value as DerivativeMetric)}
            >
              {Object.entries(metricLabels).map(([value, label]) => (
                <option value={value} key={value}>
                  {label}
                </option>
              ))}
            </SelectField>
            <RangeField
              label="Rolling lookback"
              value={lookback}
              min={21}
              max={126}
              step={7}
              onChange={setLookback}
              format={(value) => `${value} sessions`}
            />
            <RangeField
              label="Smoothing window"
              value={smoothingWindow}
              min={5}
              max={126}
              step={2}
              onChange={setSmoothingWindow}
              format={(value) => `${value} sessions`}
            />
          </div>
        </Panel>
        <div className="content-grid content-grid--2">
          <Panel
            title={metricLabels[derivativeMetric]}
            eyebrow="Cross-company diagnostic"
            description={`Highlighted series: ${selectedRow?.ticker}. Click a ticker in the table to highlight it.`}
          >
            <Chart
              option={option}
              label={`${metricLabels[derivativeMetric]} through time`}
              summary={`${metricLabels[derivativeMetric]} for ${data.rows.map((row) => row.ticker).join(', ')} with ${lookback}-session lookback and ${smoothingWindow}-session smoothing.`}
              height={430}
            />
          </Panel>
          <Panel
            title={`${selectedRow?.ticker ?? ''} interpretation`}
            eyebrow="Deterministic label"
          >
            {selectedRow && (
              <>
                <p className="narrative">{selectedRow.summary.interpretation}</p>
                <div className="mini-metric">
                  <span>Velocity</span>
                  <strong>{formatPercent(selectedRow.summary.latest_velocity, 3)}</strong>
                </div>
                <div className="mini-metric">
                  <span>Acceleration z-score</span>
                  <strong>{formatNumber(selectedRow.summary.acceleration_z_score, 2)}</strong>
                </div>
                <div className="mini-metric">
                  <span>Trend quality</span>
                  <strong>{formatPercent(selectedRow.summary.trend_quality, 0)}</strong>
                </div>
                <div className="mini-metric">
                  <span>Jerk volatility</span>
                  <strong>{formatNumber(selectedRow.summary.jerk_volatility, 5)}</strong>
                </div>
              </>
            )}
          </Panel>
        </div>
        <Panel title="Latest diagnostics" eyebrow="Comparable snapshot">
          <DataTable
            data={summaryRows}
            columns={columns}
            label="Derivative diagnostic summaries"
            filename="drpi-derivative-diagnostics.csv"
          />
        </Panel>
        <MethodNote>
          {data.diagnostic_notice} Velocity is the first difference of log price; acceleration and
          jerk are successive differences. Smoothing choices materially affect interpretation.
        </MethodNote>
      </div>
    </>
  )
}
