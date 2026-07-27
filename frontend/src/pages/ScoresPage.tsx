import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { EChartsOption } from 'echarts'
import { analysisApi } from '../lib/api'
import { CHART_COLORS, formatNumber, formatPercent, scoreTone, valueTone } from '../lib/format'
import { useAnalysisFilters } from '../store/filters'
import { Chart } from '../components/ui/Chart'
import { DataTable, type ColumnSpec } from '../components/ui/DataTable'
import { ErrorPanel, PageLoading } from '../components/ui/Feedback'
import { MethodNote, PageHeader, Panel } from '../components/ui/Panel'
import type { ScoreRow } from '../types'

const componentLabels: Record<string, string> = {
  return_heat: 'Benchmark excess',
  regime_shift_heat: 'Regime shift',
  valuation_richness: 'Valuation',
  event_sensitivity: 'Event sensitivity',
  backlog_support: 'Backlog support',
  derivative_heat: 'Momentum',
  quality_support: 'Operating quality',
}

export default function ScoresPage() {
  const filters = useAnalysisFilters()
  const [selected, setSelected] = useState(filters.tickers[0])
  const query = useQuery({
    queryKey: ['scores', filters],
    queryFn: ({ signal }) => analysisApi.scores(filters, signal),
  })
  const selectedRow = useMemo(
    () => query.data?.rows.find((row) => row.ticker === selected) ?? query.data?.rows[0],
    [query.data, selected],
  )
  if (query.isLoading) return <PageLoading />
  if (query.isError) return <ErrorPanel error={query.error} retry={() => void query.refetch()} />
  if (!query.data) return null
  const data = query.data
  const scoreOption: EChartsOption = {
    color: data.rows.map((row) =>
      scoreTone(row.score) === 'positive'
        ? '#35d39a'
        : scoreTone(row.score) === 'warning'
          ? '#f4b860'
          : '#ff6b6b',
    ),
    grid: { left: 55, right: 28, top: 25, bottom: 36 },
    xAxis: { type: 'value', min: 0, max: 100, name: 'More priced in →' },
    yAxis: { type: 'category', data: data.rows.map((row) => row.ticker), inverse: true },
    series: [
      {
        type: 'bar',
        data: data.rows.map((row) => ({
          value: row.score,
          itemStyle: {
            color:
              scoreTone(row.score) === 'positive'
                ? '#35d39a'
                : scoreTone(row.score) === 'warning'
                  ? '#f4b860'
                  : '#ff6b6b',
          },
        })),
        barMaxWidth: 18,
        label: {
          show: true,
          position: 'right',
          color: '#dce8f1',
          formatter: ({ value }: { value?: unknown }) => formatNumber(Number(value), 1),
        },
        markLine: {
          silent: true,
          symbol: 'none',
          lineStyle: { color: '#8499ac', type: 'dashed' },
          data: [
            { xAxis: 42, name: 'Monitor' },
            { xAxis: 68, name: 'Priced-in' },
          ],
        },
      },
    ],
  }
  const componentOption: EChartsOption = {
    color: CHART_COLORS,
    grid: { left: 115, right: 30, top: 25, bottom: 35 },
    xAxis: { type: 'value', name: 'Weighted points' },
    yAxis: {
      type: 'category',
      inverse: true,
      data: Object.keys(selectedRow?.contributions ?? {}).map((key) => componentLabels[key] ?? key),
    },
    series: [
      {
        type: 'bar',
        barMaxWidth: 16,
        data: Object.values(selectedRow?.contributions ?? {}).map((value, index) => ({
          value,
          itemStyle: { color: CHART_COLORS[index % CHART_COLORS.length] },
        })),
        label: {
          show: true,
          position: 'right',
          color: '#b6c6d6',
          formatter: ({ value }: { value?: unknown }) => formatNumber(Number(value), 1),
        },
      },
    ],
  }
  const columns: ColumnSpec<ScoreRow>[] = [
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
      id: 'score',
      header: 'Score',
      accessor: 'score',
      cell: (row) => (
        <strong className={`mono text-${scoreTone(row.score)}`}>
          {formatNumber(row.score, 1)}
        </strong>
      ),
    },
    {
      id: 'action',
      header: 'Rule-based action',
      accessor: 'action',
      cell: (row) => (
        <span className={`action-badge action-badge--${scoreTone(row.score)}`}>{row.action}</span>
      ),
    },
    {
      id: 'postReturn',
      header: 'Post-2022 annual return',
      accessor: 'post_2022_return',
      cell: (row) => (
        <span className={`text-${valueTone(row.post_2022_return)}`}>
          {formatPercent(row.post_2022_return)}
        </span>
      ),
    },
    {
      id: 'excess',
      header: `Annual excess vs ${filters.benchmark}`,
      accessor: 'post_2022_excess_return',
      cell: (row) => formatPercent(row.post_2022_excess_return),
    },
    {
      id: 'regime',
      header: 'Return regime shift',
      accessor: 'return_regime_shift',
      cell: (row) => formatPercent(row.return_regime_shift),
    },
    {
      id: 'event',
      header: 'Mean |event CAR|',
      accessor: 'mean_absolute_terminal_car',
      cell: (row) => formatPercent(row.mean_absolute_terminal_car),
    },
    {
      id: 'backlog',
      header: 'Backlog / revenue',
      accessor: 'backlog_to_revenue',
      cell: (row) => formatNumber(row.backlog_to_revenue, 2),
    },
    {
      id: 'forwardPe',
      header: 'Forward P/E',
      accessor: 'forward_pe',
      cell: (row) => formatNumber(row.forward_pe, 1),
    },
    {
      id: 'coverage',
      header: 'Coverage',
      accessor: 'coverage',
      cell: (row) => formatPercent(row.coverage, 0),
    },
  ]

  return (
    <>
      <PageHeader
        eyebrow="Composite model"
        title="Priced-In Score"
        description="An explainable 0–100 cross-sectional indicator of how much geopolitical demand, market performance, event sensitivity, momentum, and valuation appear reflected in each equity."
      />
      <div className="stack">
        <div className="content-grid content-grid--2">
          <Panel
            title="Universe ranking"
            eyebrow={`Median ${formatNumber(data.median_score, 1)}`}
            description={data.aggregate_verdict}
          >
            <Chart
              option={scoreOption}
              label="Priced-in score ranking"
              summary={`Horizontal ranking for ${data.rows.map((row) => `${row.ticker} ${formatNumber(row.score, 1)}`).join(', ')}. Lower values indicate relatively less pricing under this model.`}
              height={350}
            />
          </Panel>
          <Panel
            title={`${selectedRow?.ticker ?? ''} score decomposition`}
            eyebrow="Weighted contributions"
            description="Select a ticker in the table to inspect its point contribution."
          >
            {selectedRow ? (
              <Chart
                option={componentOption}
                label={`${selectedRow.ticker} weighted score contributions`}
                summary={Object.entries(selectedRow.contributions)
                  .map(
                    ([key, value]) =>
                      `${componentLabels[key] ?? key}: ${formatNumber(value, 1)} points`,
                  )
                  .join('; ')}
                height={350}
              />
            ) : null}
          </Panel>
        </div>
        <Panel
          title="Explainable ranking table"
          eyebrow={data.formula_version}
          description="Missing components are not silently imputed; available weights are normalized and coverage is shown."
        >
          <DataTable
            data={data.rows}
            columns={columns}
            label="Priced-in score components"
            filename="drpi-priced-in-score.csv"
          />
        </Panel>
        <div className="content-grid content-grid--equal">
          <Panel title="Formula" eyebrow="Deterministic specification">
            <div className="formula-box">{data.formula}</div>
          </Panel>
          <Panel title="Selected-name caveats" eyebrow={selectedRow?.ticker ?? 'No selection'}>
            {selectedRow?.missing_components.length ? (
              <ul className="callout-list callout-list--negative">
                {selectedRow.missing_components.map((component) => (
                  <li key={component}>Unavailable: {componentLabels[component] ?? component}</li>
                ))}
              </ul>
            ) : (
              <ul className="callout-list callout-list--positive">
                <li>All modeled components are available for this observation.</li>
              </ul>
            )}
          </Panel>
        </div>
        <MethodNote>
          The score is a research ranking, not a price target, forecast, or recommendation.
          Percentiles are calculated within the documented peer universe:{' '}
          {data.peer_universe.join(', ')}.
        </MethodNote>
      </div>
    </>
  )
}
