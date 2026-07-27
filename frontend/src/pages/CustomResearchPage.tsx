import { useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Download, Search } from 'lucide-react'
import { reportApi } from '../lib/api'
import { downloadText, formatNumber, formatPercent, scoreTone, valueTone } from '../lib/format'
import { useAnalysisFilters, useFilterStore } from '../store/filters'
import { ErrorPanel, PageLoading } from '../components/ui/Feedback'
import { MetricCard } from '../components/ui/MetricCard'
import { MethodNote, PageHeader, Panel } from '../components/ui/Panel'

export default function CustomResearchPage() {
  const filters = useAnalysisFilters()
  const { customTicker, setCustomTicker, eventWindow } = useFilterStore()
  const [draft, setDraft] = useState(customTicker)
  const [submitted, setSubmitted] = useState(customTicker)
  const query = useQuery({
    queryKey: ['custom-report', submitted, filters, eventWindow],
    queryFn: ({ signal }) => reportApi.custom(submitted, filters, eventWindow, signal),
    enabled: Boolean(submitted),
  })
  const submit = (event: FormEvent) => {
    event.preventDefault()
    const ticker = draft.trim().toUpperCase()
    if (!/^[A-Z0-9.^=-]{1,15}$/.test(ticker)) return
    setCustomTicker(ticker)
    setSubmitted(ticker)
  }
  return (
    <>
      <PageHeader
        eyebrow="Single-name workflow"
        title="Custom Ticker Research"
        description="Run the same benchmark-aware regime, event, derivative, valuation, and quality workflow for a Yahoo-compatible symbol. Demo mode can only analyze symbols present in the local snapshot."
      />
      <div className="stack">
        <Panel
          title="Research symbol"
          eyebrow="Yahoo-compatible ticker"
          description="Examples: LMT, BA.L, RHM.DE, ITA. Symbols are validated and never interpolated into executable queries."
        >
          <form className="form-row" onSubmit={submit}>
            <label className="text-field">
              <span>Ticker</span>
              <input
                value={draft}
                onChange={(event) => setDraft(event.target.value.toUpperCase())}
                required
                maxLength={15}
                pattern="[A-Za-z0-9.^=\-]{1,15}"
                aria-label="Custom research ticker"
              />
            </label>
            <button className="button button--primary" type="submit">
              <Search size={15} />
              Run research
            </button>
          </form>
        </Panel>
        {query.isLoading && <PageLoading />}
        {query.isError && <ErrorPanel error={query.error} retry={() => void query.refetch()} />}
        {query.data && (
          <>
            <section className="verdict-card">
              <p className="eyebrow">
                {query.data.ticker} · {query.data.quote_type}
              </p>
              <h2>{query.data.recommendation}</h2>
              <p>
                This deterministic report compares {query.data.ticker} with {query.data.benchmark},
                preserving explicit data gaps and a {formatPercent(query.data.coverage, 0)} coverage
                grade of {query.data.coverage_grade}.
              </p>
            </section>
            <div className="metric-grid">
              <MetricCard
                label="Priced-In Score"
                value={formatNumber(query.data.score, 1)}
                detail="Peer-relative composite"
                tone={scoreTone(query.data.score)}
              />
              <MetricCard
                label="Post-2022 Annual Return"
                value={formatPercent(query.data.post_2022_return)}
                detail="Annualized from the structural break"
                tone={valueTone(query.data.post_2022_return)}
              />
              <MetricCard
                label={`Excess vs ${query.data.benchmark}`}
                value={formatPercent(query.data.post_2022_excess_return)}
                detail="Annualized active benchmark spread"
                tone={valueTone(query.data.post_2022_excess_return)}
              />
              <MetricCard
                label="Mean |Event CAR|"
                value={formatPercent(query.data.event_sensitivity)}
                detail={`Sourced ±${eventWindow}-session windows`}
              />
            </div>
            <div className="content-grid content-grid--3">
              <Panel title="Positive evidence" eyebrow="Model observations">
                <ul className="callout-list callout-list--positive">
                  {query.data.positives.length ? (
                    query.data.positives.map((item) => <li key={item}>{item}</li>)
                  ) : (
                    <li>No positive claim is supported by available fields.</li>
                  )}
                </ul>
              </Panel>
              <Panel title="Risk evidence" eyebrow="Model observations">
                <ul className="callout-list callout-list--negative">
                  {query.data.risks.length ? (
                    query.data.risks.map((item) => <li key={item}>{item}</li>)
                  ) : (
                    <li>No negative claim is supported by available fields.</li>
                  )}
                </ul>
              </Panel>
              <Panel title="Coverage caveats" eyebrow={`Grade ${query.data.coverage_grade}`}>
                <ul className="callout-list">
                  {query.data.caveats.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </Panel>
            </div>
            <Panel
              title="Portable report"
              eyebrow="Export current result"
              action={
                <div className="control-row">
                  <button
                    className="button button--quiet"
                    type="button"
                    onClick={() =>
                      downloadText(
                        `${query.data.ticker}-research.md`,
                        query.data.exports.markdown,
                        'text/markdown',
                      )
                    }
                  >
                    <Download size={14} />
                    Markdown
                  </button>
                  <button
                    className="button button--quiet"
                    type="button"
                    onClick={() =>
                      downloadText(
                        `${query.data.ticker}-research.json`,
                        query.data.exports.json,
                        'application/json',
                      )
                    }
                  >
                    JSON
                  </button>
                  <button
                    className="button button--quiet"
                    type="button"
                    onClick={() =>
                      downloadText(
                        `${query.data.ticker}-research.csv`,
                        query.data.exports.csv,
                        'text/csv',
                      )
                    }
                  >
                    CSV
                  </button>
                </div>
              }
            >
              <div className="formula-box">{query.data.exports.markdown}</div>
            </Panel>
            <MethodNote>
              Custom ticker coverage depends on available local or provider data. A single-company
              score is evaluated against the documented contractor peer universe; unsupported fields
              remain unavailable and reduce coverage.
            </MethodNote>
          </>
        )}
      </div>
    </>
  )
}
