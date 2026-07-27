import type { CSSProperties } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { EChartsOption, SeriesOption } from 'echarts'
import { Activity, Gauge, Scale, TrendingUp } from 'lucide-react'
import { analysisApi } from '../lib/api'
import { CHART_COLORS, formatNumber, formatPercent, scoreTone, valueTone } from '../lib/format'
import { useAnalysisFilters } from '../store/filters'
import { Chart } from '../components/ui/Chart'
import { DataTable, type ColumnSpec } from '../components/ui/DataTable'
import { ErrorPanel, PageLoading, StatusBanner } from '../components/ui/Feedback'
import { MetricCard } from '../components/ui/MetricCard'
import { MethodNote, PageHeader, Panel } from '../components/ui/Panel'
import type { ScoreRow } from '../types'

function median(values: Array<number | null | undefined>): number | null {
  const valid = values.filter((value): value is number => value !== null && value !== undefined)
  if (!valid.length) return null
  const sorted = [...valid].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

function gaugeStyle(score: number | null): CSSProperties {
  const tone = scoreTone(score)
  const colors = {
    positive: '#35d39a',
    warning: '#f4b860',
    negative: '#ff6b6b',
    neutral: '#8ea4b8',
  }
  return { '--score': score ?? 0, '--gauge-color': colors[tone] } as CSSProperties
}

export default function OverviewPage() {
  const filters = useAnalysisFilters()
  const query = useQuery({
    queryKey: ['overview', filters],
    queryFn: ({ signal }) => analysisApi.overview(filters, signal),
  })
  if (query.isLoading) return <PageLoading />
  if (query.isError) return <ErrorPanel error={query.error} retry={() => void query.refetch()} />
  if (!query.data) return null
  const data = query.data
  const seriesNames = [...filters.tickers, filters.benchmark]
  const chartSeries: SeriesOption[] = seriesNames.map((name, index) => ({
    name,
    type: 'line',
    showSymbol: false,
    connectNulls: false,
    sampling: 'lttb',
    lineStyle: {
      width: name === filters.benchmark ? 1.4 : 2,
      type: name === filters.benchmark ? 'dashed' : 'solid',
    },
    itemStyle: { color: CHART_COLORS[index % CHART_COLORS.length] },
    data: data.regimes.indexed_series.map((point) => [point.date, point[name] ?? null]),
    endLabel: { show: false },
  }))
  const chartOption: EChartsOption = {
    color: CHART_COLORS,
    xAxis: { type: 'time' },
    yAxis: { type: 'value', name: 'Indexed', scale: true },
    dataZoom: [
      { type: 'inside' },
      {
        type: 'slider',
        height: 16,
        bottom: 7,
        borderColor: 'transparent',
        fillerColor: 'rgba(50,214,255,.12)',
        textStyle: { color: '#8499ac' },
      },
    ],
    grid: { left: 54, right: 24, top: 55, bottom: 62 },
    series: chartSeries,
  }
  const scoreColumns: ColumnSpec<ScoreRow>[] = [
    {
      id: 'ticker',
      header: 'Ticker',
      accessor: 'ticker',
      cell: (row) => <strong className="mono text-accent">{row.ticker}</strong>,
    },
    {
      id: 'score',
      header: 'Priced-In',
      accessor: 'score',
      cell: (row) => (
        <strong className={`mono text-${scoreTone(row.score)}`}>
          {formatNumber(row.score, 1)}
        </strong>
      ),
    },
    {
      id: 'action',
      header: 'Research stance',
      accessor: 'action',
      cell: (row) => (
        <span className={`action-badge action-badge--${scoreTone(row.score)}`}>{row.action}</span>
      ),
    },
    {
      id: 'excess',
      header: `Annual excess vs ${filters.benchmark}`,
      accessor: 'post_2022_excess_return',
      cell: (row) => (
        <span className={`text-${valueTone(row.post_2022_excess_return)}`}>
          {formatPercent(row.post_2022_excess_return)}
        </span>
      ),
    },
    {
      id: 'backlog',
      header: 'Backlog / revenue',
      accessor: 'backlog_to_revenue',
      cell: (row) => formatNumber(row.backlog_to_revenue, 2),
    },
    { id: 'momentum', header: 'Momentum diagnostic', accessor: 'momentum_state' },
    {
      id: 'coverage',
      header: 'Coverage',
      accessor: 'coverage',
      cell: (row) => formatPercent(row.coverage, 0),
    },
  ]
  const medianReturn = median(data.regimes.metrics.map((row) => row.post_2022.total_return))
  const medianVolatility = median(
    data.regimes.metrics.map((row) => row.post_2022.annualized_volatility),
  )

  return (
    <>
      <PageHeader
        eyebrow="Decision dashboard"
        title="Executive Overview"
        description={`A cross-sectional view of whether geopolitical demand support is already reflected in defense equity prices, measured against ${filters.benchmark}.`}
        actions={
          <button className="button button--secondary" type="button" onClick={() => window.print()}>
            Print briefing
          </button>
        }
      />
      <StatusBanner status={data.status} />
      <div className="stack">
        <section className="verdict-card">
          <p className="eyebrow">Aggregate research verdict</p>
          <h2>{data.aggregate_verdict}</h2>
          <p>{data.narrative}</p>
        </section>
        <div className="metric-grid">
          <MetricCard
            label="Median Priced-In Score"
            value={formatNumber(data.median_score, 1)}
            detail="0 = less reflected · 100 = more reflected"
            tone={scoreTone(data.median_score)}
            icon={<Gauge size={18} />}
          />
          <MetricCard
            label={`Median Excess vs ${filters.benchmark}`}
            value={formatPercent(data.median_post_2022_excess_return)}
            detail="Post-24 February 2022 annualized-return spread"
            tone={valueTone(data.median_post_2022_excess_return)}
            icon={<Scale size={18} />}
          />
          <MetricCard
            label="Median Post-2022 Return"
            value={formatPercent(medianReturn)}
            detail="Selected contractor universe"
            tone={valueTone(medianReturn)}
            icon={<TrendingUp size={18} />}
          />
          <MetricCard
            label="Median Annualized Volatility"
            value={formatPercent(medianVolatility)}
            detail="Post-2022 daily-return volatility"
            tone="neutral"
            icon={<Activity size={18} />}
          />
        </div>
        <div className="content-grid content-grid--2">
          <Panel
            title="Indexed market performance"
            eyebrow="Price regime"
            description={`Total-return proxy indexed to 100 at each series' first valid observation. Benchmark: ${filters.benchmark}.`}
          >
            <Chart
              option={chartOption}
              label="Indexed contractor and benchmark performance"
              summary={`Line chart comparing ${seriesNames.join(', ')} from ${filters.start_date} through ${filters.end_date}. The COVID interval may be shown but is always excluded from the pre-COVID baseline.`}
              height={390}
            />
          </Panel>
          <Panel
            title="Company scorecard"
            eyebrow="Cross-sectional rank"
            description="Lower values imply less of the conflict premium appears embedded under the documented model."
          >
            <div
              className="score-gauge"
              style={gaugeStyle(data.median_score)}
              aria-label={`Median priced-in score ${formatNumber(data.median_score, 1)} out of 100`}
            >
              <span className="score-gauge__value">
                {formatNumber(data.median_score, 0)}
                <small>of 100</small>
              </span>
            </div>
            <div style={{ marginTop: 14 }}>
              {data.scores.map((row) => (
                <div className="score-card-row" key={row.ticker}>
                  <div className="score-card-row__ticker">
                    <strong>{row.ticker}</strong>
                    <span>{row.name}</span>
                  </div>
                  <div className="score-bar">
                    <i style={{ width: `${Math.max(0, Math.min(100, row.score))}%` }} />
                  </div>
                  <span className={`mono text-${scoreTone(row.score)}`}>
                    {formatNumber(row.score, 1)}
                  </span>
                </div>
              ))}
            </div>
          </Panel>
        </div>
        <Panel
          title="Research ranking"
          eyebrow="Auditable output"
          description="Every score preserves unavailable components and reports its input coverage."
        >
          <DataTable
            data={data.scores}
            columns={scoreColumns}
            label="Executive priced-in ranking"
            filename="drpi-overview-ranking.csv"
          />
        </Panel>
        <MethodNote>
          The 2017–2019 baseline is fixed. Calendar years 2020–2021 are excluded from baseline
          calculations even when visible in the chart. Post-2022 starts on 24 February 2022, and
          excess return always uses the globally selected benchmark.
        </MethodNote>
      </div>
    </>
  )
}
