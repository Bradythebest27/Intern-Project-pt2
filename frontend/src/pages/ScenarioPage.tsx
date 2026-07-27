import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { EChartsOption } from 'echarts'
import { analysisApi } from '../lib/api'
import { formatNumber, formatPercent } from '../lib/format'
import { useAnalysisFilters, useFilterStore } from '../store/filters'
import { Chart } from '../components/ui/Chart'
import { DataTable, type ColumnSpec } from '../components/ui/DataTable'
import { ErrorPanel, PageLoading } from '../components/ui/Feedback'
import { RangeField, SegmentedControl } from '../components/ui/Controls'
import { MethodNote, PageHeader, Panel } from '../components/ui/Panel'
import type { ScenarioResponse } from '../types'

type ScenarioRow = ScenarioResponse['rows'][number]

export default function ScenarioPage() {
  const filters = useAnalysisFilters()
  const { scenario, setScenario, manualAdjustment, setManualAdjustment, horizon, setHorizon } =
    useFilterStore()
  const [monteCarlo, setMonteCarlo] = useState(false)
  const query = useQuery({
    queryKey: ['scenario', filters, scenario, manualAdjustment, horizon, monteCarlo],
    queryFn: ({ signal }) =>
      analysisApi.scenario(filters, scenario, manualAdjustment, horizon, monteCarlo, signal),
  })
  const option = useMemo<EChartsOption>(() => {
    const rows = query.data?.rows ?? []
    const scenarios = ['de-escalation', 'base', 'escalation']
    return {
      color: ['#7c83ff', '#32d6ff', '#f4b860'],
      xAxis: { type: 'category', data: rows.map((row) => row.ticker) },
      yAxis: {
        type: 'value',
        name: `Indexed outcome in ${horizon}y`,
        axisLabel: { formatter: (value: number) => value.toFixed(0) },
      },
      tooltip: { trigger: 'axis' },
      series: scenarios.map((name) => ({
        name,
        type: 'bar',
        barMaxWidth: 20,
        data: rows.map((row) => row.scenarios[name]?.indexed_outcome ?? null),
      })),
    }
  }, [horizon, query.data])
  if (query.isLoading) return <PageLoading />
  if (query.isError) return <ErrorPanel error={query.error} retry={() => void query.refetch()} />
  if (!query.data) return null
  const data = query.data
  const columns: ColumnSpec<ScenarioRow>[] = [
    {
      id: 'ticker',
      header: 'Ticker',
      accessor: 'ticker',
      cell: (row) => <strong className="mono text-accent">{row.ticker}</strong>,
    },
    {
      id: 'baseReturn',
      header: 'Historical base return',
      accessor: 'base_annual_return',
      cell: (row) => formatPercent(row.base_annual_return),
    },
    {
      id: 'deEscReturn',
      header: 'De-escalation annual',
      cell: (row) => formatPercent(row.scenarios['de-escalation']?.annual_return),
    },
    {
      id: 'deEscOutcome',
      header: `De-escalation ${horizon}y`,
      cell: (row) => formatNumber(row.scenarios['de-escalation']?.indexed_outcome, 1),
    },
    {
      id: 'baseOutcome',
      header: `Base ${horizon}y`,
      cell: (row) => formatNumber(row.scenarios.base?.indexed_outcome, 1),
    },
    {
      id: 'escReturn',
      header: 'Escalation annual',
      cell: (row) => formatPercent(row.scenarios.escalation?.annual_return),
    },
    {
      id: 'escOutcome',
      header: `Escalation ${horizon}y`,
      cell: (row) => formatNumber(row.scenarios.escalation?.indexed_outcome, 1),
    },
    {
      id: 'p05',
      header: 'MC p05',
      cell: (row) => formatNumber(row.monte_carlo?.p05, 1),
      hidden: !monteCarlo,
    },
    {
      id: 'p50',
      header: 'MC p50',
      cell: (row) => formatNumber(row.monte_carlo?.p50, 1),
      hidden: !monteCarlo,
    },
    {
      id: 'p95',
      header: 'MC p95',
      cell: (row) => formatNumber(row.monte_carlo?.p95, 1),
      hidden: !monteCarlo,
    },
  ]
  return (
    <>
      <PageHeader
        eyebrow="Transparent sensitivity"
        title="Scenario Studio"
        description="Stress a post-2022 historical annual-return anchor with explicit geopolitical premium adjustments. This is sensitivity analysis, not a forecast."
      />
      <div className="stack">
        <Panel title="Scenario assumptions" eyebrow="User-controlled">
          <div className="control-row">
            <SegmentedControl
              label="Scenario"
              value={scenario}
              onChange={setScenario}
              options={[
                { value: 'de-escalation', label: 'De-escalation' },
                { value: 'base', label: 'Base' },
                { value: 'escalation', label: 'Escalation' },
              ]}
            />
            <RangeField
              label="Manual annual premium"
              value={manualAdjustment}
              min={-0.1}
              max={0.1}
              step={0.005}
              onChange={setManualAdjustment}
              format={(value) => formatPercent(value, 1)}
            />
            <RangeField
              label="Horizon"
              value={horizon}
              min={1}
              max={10}
              step={1}
              onChange={setHorizon}
              format={(value) => `${value} years`}
            />
            <label className="checkbox-field">
              <input
                type="checkbox"
                checked={monteCarlo}
                onChange={(event) => setMonteCarlo(event.target.checked)}
              />
              Deterministic Monte Carlo bands
            </label>
          </div>
        </Panel>
        <div className="scenario-cards">
          <article className={`scenario-card ${scenario === 'de-escalation' ? 'is-active' : ''}`}>
            <h3>De-escalation</h3>
            <strong className="text-negative">−4.0% annual adjustment</strong>
            <p>Tests premium normalization against the historical anchor.</p>
          </article>
          <article className={`scenario-card ${scenario === 'base' ? 'is-active' : ''}`}>
            <h3>Base</h3>
            <strong className="text-accent">0.0% model adjustment</strong>
            <p>Carries forward the observed post-2022 annualized return.</p>
          </article>
          <article className={`scenario-card ${scenario === 'escalation' ? 'is-active' : ''}`}>
            <h3>Escalation</h3>
            <strong className="text-warning">+4.0% annual adjustment</strong>
            <p>Tests sustained premium expansion against the historical anchor.</p>
          </article>
        </div>
        <Panel
          title="Indexed scenario outcomes"
          eyebrow={`100 initial · ${horizon}-year horizon`}
          description={`Manual adjustment of ${formatPercent(manualAdjustment, 1)} is added to each named scenario.`}
        >
          <Chart
            option={option}
            label="Indexed scenario outcomes by ticker"
            summary={data.rows
              .map(
                (row) =>
                  `${row.ticker}: de-escalation ${formatNumber(row.scenarios['de-escalation']?.indexed_outcome, 1)}, base ${formatNumber(row.scenarios.base?.indexed_outcome, 1)}, escalation ${formatNumber(row.scenarios.escalation?.indexed_outcome, 1)}`,
              )
              .join('; ')}
            height={390}
          />
        </Panel>
        <Panel title="Scenario detail" eyebrow="Reproducible output">
          <DataTable
            data={data.rows}
            columns={columns}
            label="Scenario sensitivity outcomes"
            filename="drpi-scenario-analysis.csv"
          />
        </Panel>
        <MethodNote>
          {data.disclaimer} Outcomes compound a historical return anchor and scenario adjustment
          with a −95% annual floor. Monte Carlo uses a fixed seed and distributional assumptions
          shown in exported metadata.
        </MethodNote>
      </div>
    </>
  )
}
