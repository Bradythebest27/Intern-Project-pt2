/* eslint-disable jsx-a11y-x/no-noninteractive-tabindex -- The horizontally scrollable heatmap must be keyboard-focusable. */
import { useMemo, useState, type CSSProperties, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { EChartsOption } from 'echarts'
import { Plus } from 'lucide-react'
import { analysisApi } from '../lib/api'
import { CHART_COLORS, formatDate, formatPercent, valueTone } from '../lib/format'
import { useAnalysisFilters, useFilterStore } from '../store/filters'
import { Chart } from '../components/ui/Chart'
import { DataTable, type ColumnSpec } from '../components/ui/DataTable'
import { ErrorPanel, PageLoading } from '../components/ui/Feedback'
import { SegmentedControl } from '../components/ui/Controls'
import { MethodNote, PageHeader, Panel } from '../components/ui/Panel'
import { SourceLink } from '../components/ui/SourceLink'

interface HeatmapRow {
  ticker: string
  event: string
  date: string
  terminal_car: number | null
  complete: boolean
}

export default function EventsPage() {
  const filters = useAnalysisFilters()
  const { eventWindow, setEventWindow } = useFilterStore()
  const [selectedTicker, setSelectedTicker] = useState(filters.tickers[0])
  const [customEvent, setCustomEvent] = useState<Record<string, unknown> | undefined>()
  const [showForm, setShowForm] = useState(false)
  const query = useQuery({
    queryKey: ['events', filters, eventWindow, customEvent],
    queryFn: ({ signal }) => analysisApi.events(filters, eventWindow, customEvent, signal),
  })
  const tickerResult =
    query.data?.tickers.find((row) => row.ticker === selectedTicker) ?? query.data?.tickers[0]
  const curveOption = useMemo<EChartsOption>(
    () => ({
      color: CHART_COLORS,
      xAxis: { type: 'value', name: 'Trading-day offset', min: -eventWindow, max: eventWindow },
      yAxis: {
        type: 'value',
        name: 'CAR',
        axisLabel: { formatter: (value: number) => `${(value * 100).toFixed(1)}%` },
      },
      series: (tickerResult?.events ?? []).map((event, index) => ({
        name: event.event,
        type: 'line',
        showSymbol: true,
        symbolSize: 4,
        connectNulls: false,
        data: event.curve.map((point) => [point.offset, point.car]),
        lineStyle: { width: 2 },
        itemStyle: { color: CHART_COLORS[index % CHART_COLORS.length] },
        markLine:
          index === 0
            ? {
                silent: true,
                symbol: 'none',
                lineStyle: { color: '#8499ac', type: 'dashed' },
                data: [{ xAxis: 0, name: 'Event session' }],
              }
            : undefined,
      })),
    }),
    [eventWindow, tickerResult],
  )
  if (query.isLoading) return <PageLoading />
  if (query.isError) return <ErrorPanel error={query.error} retry={() => void query.refetch()} />
  if (!query.data) return null
  const data = query.data
  const eventNames = [...new Set(data.heatmap.map((row) => row.event))]
  const heatmapByTicker = new Map(
    data.tickers.map((row) => [
      row.ticker,
      data.heatmap.filter((item) => item.ticker === row.ticker),
    ]),
  )
  const columns: ColumnSpec<HeatmapRow>[] = [
    {
      id: 'ticker',
      header: 'Ticker',
      accessor: 'ticker',
      cell: (row) => <strong className="mono text-accent">{row.ticker}</strong>,
    },
    { id: 'event', header: 'Event', accessor: 'event' },
    { id: 'date', header: 'Event date', accessor: 'date', cell: (row) => formatDate(row.date) },
    {
      id: 'car',
      header: `CAR ±${eventWindow}`,
      accessor: 'terminal_car',
      cell: (row) => (
        <span className={`text-${valueTone(row.terminal_car)}`}>
          {formatPercent(row.terminal_car, 2)}
        </span>
      ),
    },
    {
      id: 'complete',
      header: 'Window',
      accessor: 'complete',
      cell: (row) => (
        <span className={`status-badge status-badge--${row.complete ? 'fresh' : 'partial'}`}>
          {row.complete ? 'Complete' : 'Incomplete'}
        </span>
      ),
    },
  ]
  const submitCustom = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    setCustomEvent({
      date: fields.get('date'),
      event: fields.get('event'),
      category: fields.get('category') || 'Custom',
      source: fields.get('source') || 'User-provided event',
      source_url: fields.get('source_url') || null,
      notes: fields.get('notes') || '',
    })
    setShowForm(false)
  }

  return (
    <>
      <PageHeader
        eyebrow="Abnormal-return research"
        title="Event Lab"
        description={`Measure contractor returns around sourced geopolitical events after subtracting the active ${data.benchmark} benchmark return on each trading day.`}
        actions={
          <>
            <SegmentedControl
              label="Event window"
              value={String(eventWindow)}
              onChange={(value) => setEventWindow(Number(value) as 3 | 5 | 10 | 20)}
              options={[3, 5, 10, 20].map((value) => ({
                value: String(value),
                label: `±${value}d`,
              }))}
            />
            <button
              className="button button--secondary"
              type="button"
              onClick={() => setShowForm((current) => !current)}
            >
              <Plus size={15} />
              Custom event
            </button>
          </>
        }
      />
      <div className="stack">
        {showForm && (
          <Panel
            title="One-time custom event"
            eyebrow="Local analysis"
            description="The event is evaluated in the current request and is not persisted. Provide a defensible HTTPS source when available."
          >
            <form className="form-row" onSubmit={submitCustom}>
              <label className="text-field">
                <span>Event date</span>
                <input required name="date" type="date" min="2017-01-01" max={filters.end_date} />
              </label>
              <label className="text-field">
                <span>Event name</span>
                <input required name="event" maxLength={120} placeholder="Concise event title" />
              </label>
              <label className="text-field">
                <span>Category</span>
                <input name="category" maxLength={80} placeholder="Geopolitics" />
              </label>
              <label className="text-field">
                <span>Source URL</span>
                <input name="source_url" type="url" pattern="https://.*" placeholder="https://…" />
              </label>
              <label className="text-field">
                <span>Notes</span>
                <input name="notes" maxLength={500} placeholder="Why this event matters" />
              </label>
              <button className="button button--primary" type="submit">
                Run event study
              </button>
            </form>
          </Panel>
        )}
        <div className="content-grid content-grid--2">
          <Panel
            title={`${tickerResult?.ticker ?? ''} cumulative abnormal return`}
            eyebrow={`Window ±${eventWindow} sessions`}
            description="Curves start at the first complete pre-event offset and accumulate daily ticker return minus daily benchmark return."
          >
            <Chart
              option={curveOption}
              label={`${tickerResult?.ticker ?? ''} event cumulative abnormal-return curves`}
              summary={(tickerResult?.events ?? [])
                .map(
                  (event) =>
                    `${event.event}: terminal CAR ${formatPercent(event.terminal_car, 2)}${event.complete ? '' : ' (incomplete)'}`,
                )
                .join('; ')}
              height={390}
            />
          </Panel>
          <Panel
            title="Ticker selector"
            eyebrow="Event summary"
            description="Switch the company shown in the cumulative abnormal-return chart."
          >
            <div className="event-selector">
              {data.tickers.map((row) => (
                <button
                  className={row.ticker === tickerResult?.ticker ? 'is-active' : undefined}
                  type="button"
                  onClick={() => setSelectedTicker(row.ticker)}
                  key={row.ticker}
                >
                  <strong>
                    {row.ticker} · {formatPercent(row.summary.mean_terminal_car, 2)}
                  </strong>
                  <small>
                    {row.summary.complete_events}/{row.summary.total_events} complete · mean |CAR|{' '}
                    {formatPercent(row.summary.mean_absolute_terminal_car, 2)}
                  </small>
                </button>
              ))}
            </div>
          </Panel>
        </div>
        <Panel
          title="Terminal CAR heatmap"
          eyebrow={`Benchmark-relative ±${eventWindow}d`}
          description="Green indicates positive cumulative abnormal return; red indicates negative. Faint cells indicate smaller magnitude."
        >
          <div
            className="heatmap-grid"
            role="table"
            tabIndex={0}
            aria-label="Event terminal cumulative abnormal return heatmap"
          >
            <div
              className="heatmap-row heatmap-header"
              style={{ '--cells': eventNames.length } as CSSProperties}
              role="row"
            >
              <div className="heatmap-cell heatmap-cell--label" role="columnheader">
                Ticker
              </div>
              {eventNames.map((name) => (
                <div className="heatmap-cell" role="columnheader" key={name}>
                  {name}
                </div>
              ))}
            </div>
            {data.tickers.map((ticker) => {
              const rows = heatmapByTicker.get(ticker.ticker) ?? []
              return (
                <div
                  className="heatmap-row"
                  style={{ '--cells': eventNames.length } as CSSProperties}
                  role="row"
                  key={ticker.ticker}
                >
                  <div className="heatmap-cell heatmap-cell--label" role="rowheader">
                    {ticker.ticker}
                  </div>
                  {eventNames.map((name) => {
                    const row = rows.find((item) => item.event === name)
                    const value = row?.terminal_car ?? null
                    const intensity =
                      value === null ? 0 : Math.min(80, Math.max(10, Math.abs(value) * 500))
                    return (
                      <div
                        className="heatmap-cell"
                        role="cell"
                        key={name}
                        title={`${ticker.ticker} · ${name}: ${formatPercent(value, 2)}`}
                        style={
                          {
                            '--cell-color': value !== null && value >= 0 ? '#35d39a' : '#ff6b6b',
                            '--intensity': intensity,
                          } as CSSProperties
                        }
                      >
                        {formatPercent(value, 2)}
                      </div>
                    )
                  })}
                </div>
              )
            })}
          </div>
        </Panel>
        <Panel title="Event observations" eyebrow="Downloadable evidence table">
          <DataTable
            data={data.heatmap}
            columns={columns}
            label="Event study terminal cumulative abnormal returns"
            filename="drpi-event-study.csv"
          />
        </Panel>
        <Panel title="Event registry" eyebrow="Source traceability">
          <ul className="source-list">
            {data.registry.map((event, index) => (
              <li key={`${event.date}-${event.event}-${index}`}>
                <strong>
                  {formatDate(event.date)} · {event.event}
                </strong>
                <br />
                <span>{event.notes}</span>{' '}
                <SourceLink url={event.source_url}>{event.source || 'Event source'}</SourceLink>
              </li>
            ))}
          </ul>
        </Panel>
        <MethodNote>
          Calendar event dates map to the first available market session on or after the event.
          Terminal CAR is emitted only for complete trading-day windows; incomplete observations are
          explicitly labeled.
        </MethodNote>
      </div>
    </>
  )
}
