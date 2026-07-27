import { useQuery } from '@tanstack/react-query'
import type { EChartsOption } from 'echarts'
import { dataApi } from '../lib/api'
import { CHART_COLORS, formatNumber, formatPercent } from '../lib/format'
import { useFilterStore } from '../store/filters'
import { Chart } from '../components/ui/Chart'
import { DataTable, type ColumnSpec } from '../components/ui/DataTable'
import { ErrorPanel, PageLoading } from '../components/ui/Feedback'
import { MethodNote, PageHeader, Panel } from '../components/ui/Panel'
import { SourceLink } from '../components/ui/SourceLink'
import type { BudgetRow, FundamentalRow } from '../types'

export default function BudgetPage() {
  const tickers = useFilterStore((state) => state.tickers)
  const budgetQuery = useQuery({
    queryKey: ['budgets'],
    queryFn: ({ signal }) => dataApi.budgets(signal),
  })
  const fundamentalQuery = useQuery({
    queryKey: ['fundamentals', tickers],
    queryFn: ({ signal }) => dataApi.fundamentals(tickers, signal),
  })
  if (budgetQuery.isLoading || fundamentalQuery.isLoading) return <PageLoading />
  if (budgetQuery.isError)
    return <ErrorPanel error={budgetQuery.error} retry={() => void budgetQuery.refetch()} />
  if (fundamentalQuery.isError)
    return (
      <ErrorPanel error={fundamentalQuery.error} retry={() => void fundamentalQuery.refetch()} />
    )
  const budgets = budgetQuery.data?.rows ?? []
  const fundamentals = fundamentalQuery.data?.rows ?? []
  const countries = [...new Set(budgets.map((row) => row.country))]
  const years = [...new Set(budgets.map((row) => row.year))].sort()
  const budgetOption: EChartsOption = {
    color: CHART_COLORS,
    xAxis: { type: 'category', data: years },
    yAxis: { type: 'value', name: '% of GDP', axisLabel: { formatter: '{value}%' } },
    series: countries.map((country, index) => ({
      name: country,
      type: 'line',
      symbolSize: 6,
      connectNulls: false,
      data: years.map(
        (year) =>
          budgets.find((row) => row.country === country && row.year === year)
            ?.defense_spending_pct_gdp ?? null,
      ),
      itemStyle: { color: CHART_COLORS[index % CHART_COLORS.length] },
    })),
  }
  const backlogOption: EChartsOption = {
    color: CHART_COLORS,
    grid: { left: 70, right: 25, top: 35, bottom: 45 },
    xAxis: { type: 'category', data: fundamentals.map((row) => row.ticker) },
    yAxis: {
      type: 'value',
      name: 'Backlog / revenue',
      axisLabel: { formatter: (value: number) => `${value.toFixed(1)}×` },
    },
    series: [
      {
        type: 'bar',
        barMaxWidth: 30,
        data: fundamentals.map((row, index) => ({
          value: row.backlog_to_revenue,
          itemStyle: { color: CHART_COLORS[index % CHART_COLORS.length] },
        })),
        label: {
          show: true,
          position: 'top',
          color: '#b6c6d6',
          formatter: ({ value }: { value?: unknown }) =>
            value === null ? 'N/A' : `${Number(value).toFixed(1)}×`,
        },
      },
    ],
  }
  const budgetColumns: ColumnSpec<BudgetRow>[] = [
    { id: 'country', header: 'Country / aggregate', accessor: 'country' },
    { id: 'region', header: 'Region', accessor: 'region' },
    { id: 'year', header: 'Year', accessor: 'year' },
    {
      id: 'spending',
      header: 'Defense spending / GDP',
      accessor: 'defense_spending_pct_gdp',
      cell: (row) => formatPercent(row.defense_spending_pct_gdp / 100, 2),
    },
    {
      id: 'estimate',
      header: 'Status',
      accessor: 'is_estimate',
      cell: (row) => (
        <span className={`status-badge status-badge--${row.is_estimate ? 'partial' : 'fresh'}`}>
          {row.is_estimate ? 'Estimate' : 'Reported'}
        </span>
      ),
    },
    {
      id: 'source',
      header: 'Evidence',
      cell: (row) => <SourceLink url={row.source_url}>NATO source</SourceLink>,
      sortable: false,
    },
  ]
  const fundamentalColumns: ColumnSpec<FundamentalRow>[] = [
    {
      id: 'ticker',
      header: 'Ticker',
      accessor: 'ticker',
      cell: (row) => <strong className="mono text-accent">{row.ticker}</strong>,
    },
    { id: 'company', header: 'Company', accessor: 'company' },
    { id: 'fy', header: 'Fiscal year', accessor: 'fiscal_year' },
    {
      id: 'currency',
      header: 'Currency / unit',
      cell: (row) => `${row.currency} ${row.unit_scale}`,
    },
    {
      id: 'revenue',
      header: 'Revenue',
      accessor: 'revenue',
      cell: (row) => formatNumber(row.revenue, 3),
    },
    {
      id: 'backlog',
      header: 'Backlog',
      accessor: 'backlog',
      cell: (row) => formatNumber(row.backlog, 3),
    },
    {
      id: 'ratio',
      header: 'Backlog / revenue',
      accessor: 'backlog_to_revenue',
      cell: (row) => formatNumber(row.backlog_to_revenue, 2),
    },
    {
      id: 'margin',
      header: 'Operating margin',
      accessor: 'manual_operating_margin',
      cell: (row) => formatPercent(row.manual_operating_margin),
    },
    {
      id: 'btb',
      header: 'Book-to-bill',
      accessor: 'book_to_bill',
      cell: (row) => formatNumber(row.book_to_bill, 2),
    },
    {
      id: 'growth',
      header: 'Reported revenue growth',
      accessor: 'manual_revenue_growth',
      cell: (row) => formatPercent(row.manual_revenue_growth),
    },
    {
      id: 'source',
      header: 'Evidence',
      cell: (row) => <SourceLink url={row.source_url}>FY{row.fiscal_year} filing</SourceLink>,
      sortable: false,
    },
  ]
  return (
    <>
      <PageHeader
        eyebrow="Demand support"
        title="Budget & Backlog"
        description="Connect NATO defense-spending intensity with contractor-specific order support while preserving fiscal periods, units, currencies, estimates, and source caveats."
      />
      <div className="stack">
        <div className="content-grid content-grid--equal">
          <Panel
            title="NATO defense spending intensity"
            eyebrow="Percent of GDP"
            description="Official NATO Table 3 observations. Dashed continuity is not fabricated; missing published cells remain gaps."
          >
            <Chart
              option={budgetOption}
              label="NATO defense spending as a share of GDP"
              summary={`${countries.length} country or aggregate series across ${years.join(', ')}. Estimate flags are available in the evidence table.`}
              height={390}
            />
          </Panel>
          <Panel
            title="Contractor backlog support"
            eyebrow="Same-company ratio"
            description="Backlog divided by revenue for a consistent company, fiscal year, currency, and unit. Ratios are comparable; raw mixed-currency values are not."
          >
            <Chart
              option={backlogOption}
              label="Contractor backlog-to-revenue ratios"
              summary={fundamentals
                .map((row) => `${row.ticker}: ${formatNumber(row.backlog_to_revenue, 2)} times`)
                .join('; ')}
              height={390}
            />
          </Panel>
        </div>
        <Panel
          title="Contractor filing evidence"
          eyebrow="Manual audited seed"
          description="Raw values are presented with their native currencies and units. Do not sum or rank those raw values across currencies."
        >
          <DataTable
            data={fundamentals}
            columns={fundamentalColumns}
            label="Contractor backlog and operating fundamentals"
            filename="drpi-contractor-fundamentals.csv"
          />
        </Panel>
        <Panel title="Defense budget evidence" eyebrow="Official NATO table">
          <DataTable
            data={budgets}
            columns={budgetColumns}
            label="NATO defense spending observations"
            filename="drpi-defense-budgets.csv"
          />
        </Panel>
        <MethodNote>
          Book-to-bill is retained only when explicitly reported by the company; it is not
          substituted with backlog/revenue. ETFs are excluded from contractor backlog requirements.
          Germany 2025 is unavailable in the source and remains unavailable.
        </MethodNote>
      </div>
    </>
  )
}
