import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { EChartsOption, SeriesOption } from 'echarts'
import { analysisApi } from '../lib/api'
import { CHART_COLORS, formatNumber, formatPercent, valueTone } from '../lib/format'
import { useAnalysisFilters } from '../store/filters'
import { Chart } from '../components/ui/Chart'
import { DataTable, type ColumnSpec } from '../components/ui/DataTable'
import { ErrorPanel, PageLoading } from '../components/ui/Feedback'
import { SegmentedControl } from '../components/ui/Controls'
import { MethodNote, PageHeader, Panel } from '../components/ui/Panel'
import type { RegimeMetric } from '../types'

export default function RegimesPage() {
  const filters = useAnalysisFilters()
  const [view, setView] = useState<'indexed' | 'drawdown' | 'rolling'>('indexed')
  const query = useQuery({
    queryKey: ['regimes', filters],
    queryFn: ({ signal }) => analysisApi.regimes(filters, signal),
  })
  const option = useMemo<EChartsOption>(() => {
    if (!query.data) return {}
    const data = query.data
    const names = [...filters.tickers, filters.benchmark]
    let chartSeries: SeriesOption[]
    if (view === 'indexed') {
      chartSeries = names.map((name, index) => ({
        name,
        type: 'line',
        showSymbol: false,
        sampling: 'lttb',
        data: data.indexed_series.map((point) => [point.date, point[name] ?? null]),
        itemStyle: { color: CHART_COLORS[index % CHART_COLORS.length] },
        lineStyle: {
          width: name === filters.benchmark ? 1.3 : 2,
          type: name === filters.benchmark ? 'dashed' : 'solid',
        },
      }))
    } else if (view === 'drawdown') {
      chartSeries = names.map((name, index) => ({
        name,
        type: 'line',
        showSymbol: false,
        data: (data.drawdowns[name] ?? []).map((point) => [point.date, point.drawdown ?? null]),
        itemStyle: { color: CHART_COLORS[index % CHART_COLORS.length] },
      }))
    } else {
      chartSeries = filters.tickers.flatMap((name, index) => [
        {
          name: `${name} β`,
          type: 'line',
          showSymbol: false,
          data: (data.rolling[name] ?? []).map((point) => [point.date, point.beta ?? null]),
          itemStyle: { color: CHART_COLORS[index % CHART_COLORS.length] },
        } as SeriesOption,
      ])
    }
    return {
      color: CHART_COLORS,
      xAxis: { type: 'time' },
      yAxis: {
        type: 'value',
        scale: view !== 'drawdown',
        axisLabel:
          view === 'drawdown'
            ? { formatter: (value: number) => `${(value * 100).toFixed(0)}%` }
            : undefined,
      },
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
      grid: { left: 56, right: 25, top: 55, bottom: 62 },
      series: chartSeries,
    }
  }, [query.data, filters, view])
  if (query.isLoading) return <PageLoading />
  if (query.isError) return <ErrorPanel error={query.error} retry={() => void query.refetch()} />
  if (!query.data) return null
  const data = query.data
  const columns: ColumnSpec<RegimeMetric>[] = [
    {
      id: 'ticker',
      header: 'Ticker',
      accessor: 'ticker',
      cell: (row) => <strong className="mono text-accent">{row.ticker}</strong>,
    },
    {
      id: 'preReturn',
      header: '2017–19 annual return',
      cell: (row) => formatPercent(row.pre_covid.annualized_return),
    },
    {
      id: 'postReturn',
      header: 'Post-2022 annual return',
      cell: (row) => (
        <span className={`text-${valueTone(row.post_2022.annualized_return)}`}>
          {formatPercent(row.post_2022.annualized_return)}
        </span>
      ),
    },
    {
      id: 'shift',
      header: 'Annual return shift',
      accessor: 'return_regime_shift',
      cell: (row) => formatPercent(row.return_regime_shift),
    },
    {
      id: 'preVol',
      header: '2017–19 volatility',
      cell: (row) => formatPercent(row.pre_covid.annualized_volatility),
    },
    {
      id: 'postVol',
      header: 'Post-2022 volatility',
      cell: (row) => formatPercent(row.post_2022.annualized_volatility),
    },
    {
      id: 'volShift',
      header: 'Volatility shift',
      accessor: 'volatility_regime_shift',
      cell: (row) => formatPercent(row.volatility_regime_shift),
    },
    {
      id: 'excess',
      header: `Annual excess vs ${data.benchmark}`,
      accessor: 'post_2022_excess_return',
      cell: (row) => formatPercent(row.post_2022_excess_return),
    },
    {
      id: 'drawdown',
      header: 'Post-2022 max DD',
      cell: (row) => formatPercent(row.post_2022.max_drawdown),
    },
    {
      id: 'observations',
      header: 'Post observations',
      cell: (row) => formatNumber(row.post_2022.observations, 0),
    },
  ]
  return (
    <>
      <PageHeader
        eyebrow="Structural comparison"
        title="Market Regimes"
        description="Contrast a fixed pre-COVID baseline with the post-invasion structural regime while keeping the disrupted 2020–2021 interval analytically separate."
        actions={
          <SegmentedControl
            label="Chart view"
            value={view}
            onChange={setView}
            options={[
              { value: 'indexed', label: 'Indexed' },
              { value: 'drawdown', label: 'Drawdown' },
              { value: 'rolling', label: 'Rolling β' },
            ]}
          />
        }
      />
      <div className="stack">
        <Panel
          title={
            view === 'indexed'
              ? 'Indexed performance'
              : view === 'drawdown'
                ? 'Drawdown from running peak'
                : `Rolling benchmark beta vs ${data.benchmark}`
          }
          eyebrow={`${data.baseline.start} → ${data.baseline.end} baseline`}
          description={`Post-2022 begins ${data.post_2022_start}. Drag or pinch the lower navigator to change the visible interval.`}
        >
          <Chart
            option={option}
            label={`${view} regime analysis`}
            summary={`${view} chart for ${filters.tickers.join(', ')} using ${data.benchmark} as the active benchmark. The fixed baseline is 2017 through 2019; 2020 and 2021 are not part of baseline statistics.`}
            height={430}
          />
        </Panel>
        <Panel
          title="Regime statistics"
          eyebrow="Comparable metrics"
          description="Annualization uses valid daily observations; values with insufficient history remain unavailable."
        >
          <DataTable
            data={data.metrics}
            columns={columns}
            label="Market regime statistics"
            filename="drpi-market-regimes.csv"
          />
        </Panel>
        <MethodNote>
          COVID visibility affects presentation only. The baseline remains 1 January 2017 through 31
          December 2019, 2020–2021 remain excluded, and the structural break is 24 February 2022.
        </MethodNote>
      </div>
    </>
  )
}
