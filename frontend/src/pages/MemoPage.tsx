import { useMutation } from '@tanstack/react-query'
import ReactMarkdown from 'react-markdown'
import rehypeSanitize from 'rehype-sanitize'
import { Download, FileJson, FileText, Printer, RefreshCw, Sheet } from 'lucide-react'
import { reportApi } from '../lib/api'
import { downloadText, formatDate } from '../lib/format'
import { useAnalysisFilters, useFilterStore } from '../store/filters'
import { ErrorPanel, InlineLoading } from '../components/ui/Feedback'
import { MethodNote, PageHeader, Panel } from '../components/ui/Panel'

export default function MemoPage() {
  const filters = useAnalysisFilters()
  const { scenario, manualAdjustment, horizon } = useFilterStore()
  const mutation = useMutation({
    mutationFn: () => reportApi.memo(filters, scenario, manualAdjustment, horizon),
  })
  const data = mutation.data
  return (
    <>
      <PageHeader
        eyebrow="Research deliverable"
        title="Memo & Export Center"
        description="Generate a deterministic, filter-aware research memo with score, scenario, methodology, provenance, and required risk language. No generative model is used to invent conclusions."
        actions={
          <button
            className="button button--primary"
            type="button"
            onClick={() => mutation.mutate()}
            disabled={mutation.isPending}
          >
            {mutation.isPending ? <RefreshCw className="spin" size={15} /> : <FileText size={15} />}
            Generate current memo
          </button>
        }
      />
      <div className="stack">
        <Panel
          title="Memo context"
          eyebrow="Current global filters"
          description="Changing global controls changes the memo request; regenerate to lock a new output."
        >
          <dl className="metadata-grid">
            <div>
              <dt>Universe</dt>
              <dd>{filters.tickers.join(', ')}</dd>
            </div>
            <div>
              <dt>Benchmark</dt>
              <dd>{filters.benchmark}</dd>
            </div>
            <div>
              <dt>Analysis interval</dt>
              <dd>
                {filters.start_date} → {filters.end_date}
              </dd>
            </div>
            <div>
              <dt>Scenario</dt>
              <dd>
                {scenario} · {(manualAdjustment * 100).toFixed(1)}% manual · {horizon}y
              </dd>
            </div>
          </dl>
        </Panel>
        {mutation.isPending && (
          <InlineLoading label="Building reproducible memo and export bundle" />
        )}
        {mutation.isError && <ErrorPanel error={mutation.error} retry={() => mutation.mutate()} />}
        {!data && !mutation.isPending && !mutation.isError && (
          <Panel>
            <div className="empty-state">
              <FileText size={30} />
              <h3>No memo generated in this session</h3>
              <p>
                Generate the current memo to create Markdown, JSON, CSV, and print-ready outputs
                from the active research context.
              </p>
            </div>
          </Panel>
        )}
        {data && (
          <>
            <Panel
              title="Export bundle"
              eyebrow={`Generated ${formatDate(data.generated_at)}`}
              description="Downloads are generated client-side from the server response. CSV cells receive spreadsheet formula-injection protection on the server."
              action={
                <div className="control-row">
                  <button
                    className="button button--quiet"
                    type="button"
                    onClick={() =>
                      downloadText('drpi-research-memo.md', data.markdown, 'text/markdown')
                    }
                  >
                    <Download size={14} />
                    Markdown
                  </button>
                  <button
                    className="button button--quiet"
                    type="button"
                    onClick={() =>
                      downloadText('drpi-research-memo.json', data.json, 'application/json')
                    }
                  >
                    <FileJson size={14} />
                    JSON
                  </button>
                  <button
                    className="button button--quiet"
                    type="button"
                    onClick={() => downloadText('drpi-research-memo.csv', data.csv, 'text/csv')}
                  >
                    <Sheet size={14} />
                    CSV
                  </button>
                  <button
                    className="button button--quiet"
                    type="button"
                    onClick={() => window.print()}
                  >
                    <Printer size={14} />
                    Print / PDF
                  </button>
                </div>
              }
            >
              <p className="narrative">{data.narrative}</p>
            </Panel>
            <Panel title="Research memo preview" eyebrow="Sanitized Markdown">
              <article className="memo-preview">
                <ReactMarkdown rehypePlugins={[rehypeSanitize]}>{data.markdown}</ReactMarkdown>
              </article>
            </Panel>
            <MethodNote>
              {data.disclaimer} Exported content preserves the selected benchmark, calculation
              assumptions, source metadata, and missing-data caveats.
            </MethodNote>
          </>
        )}
      </div>
    </>
  )
}
