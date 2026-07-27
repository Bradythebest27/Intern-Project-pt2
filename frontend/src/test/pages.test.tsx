import type { ReactElement } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import BudgetPage from '../pages/BudgetPage'
import CustomResearchPage from '../pages/CustomResearchPage'
import DataQualityPage from '../pages/DataQualityPage'
import DerivativesPage from '../pages/DerivativesPage'
import EventsPage from '../pages/EventsPage'
import MemoPage from '../pages/MemoPage'
import OverviewPage from '../pages/OverviewPage'
import RegimesPage from '../pages/RegimesPage'
import ScenarioPage from '../pages/ScenarioPage'
import ScoresPage from '../pages/ScoresPage'
import ValuationPage from '../pages/ValuationPage'
import { analysisApi, dataApi, reportApi } from '../lib/api'
import {
  customReport,
  derivatives,
  events,
  memo,
  overview,
  quality,
  regimes,
  scenario,
  scores,
} from './fixtures'

vi.mock('../components/ui/Chart', () => ({
  Chart: ({ label, summary }: { label: string; summary: string }) => (
    <figure aria-label={label}>
      <figcaption>{summary}</figcaption>
    </figure>
  ),
}))

vi.mock('../lib/api', () => ({
  analysisApi: {
    overview: vi.fn(),
    scores: vi.fn(),
    regimes: vi.fn(),
    events: vi.fn(),
    derivatives: vi.fn(),
    scenario: vi.fn(),
    valuation: vi.fn(),
  },
  dataApi: { budgets: vi.fn(), fundamentals: vi.fn(), quality: vi.fn(), refresh: vi.fn() },
  reportApi: { custom: vi.fn(), memo: vi.fn() },
}))

function renderPage(page: ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{page}</MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.mocked(analysisApi.overview).mockResolvedValue(overview)
  vi.mocked(analysisApi.scores).mockResolvedValue(scores)
  vi.mocked(analysisApi.regimes).mockResolvedValue(regimes)
  vi.mocked(analysisApi.events).mockResolvedValue(events)
  vi.mocked(analysisApi.derivatives).mockResolvedValue(derivatives)
  vi.mocked(analysisApi.scenario).mockResolvedValue(scenario)
  vi.mocked(analysisApi.valuation).mockResolvedValue({
    ticker: 'LMT',
    rows: [
      {
        fiscal_year: 2024,
        fiscal_date: '2024-12-31',
        price_date: '2024-12-31',
        fiscal_year_end_price: 480,
        raw_quote_price: 480,
        currency: 'USD',
        conversion_note: null,
        market_cap_proxy: 100,
        enterprise_value_proxy: 110,
        share_basis: 'diluted average shares',
        period_method: 'annual',
        revenue: 70,
        ebitda: 10,
        net_income: 6,
        total_debt: 12,
        cash: 2,
        pe: 18,
        ps: 2,
        ev_ebitda: 14,
        source: 'Yahoo test',
      },
    ],
    summaries: {
      pe: { current: 18, median: 16, q1: 14, q3: 19, premium_to_median: 0.125 },
      ps: { current: 2, median: 1.8, q1: 1.6, q3: 2.1, premium_to_median: 0.11 },
      ev_ebitda: { current: 14, median: 13, q1: 11, q3: 15, premium_to_median: 0.077 },
    },
    notice: 'Statement-derived proxy.',
  })
  vi.mocked(dataApi.budgets).mockResolvedValue({
    rows: [
      {
        country: 'United States',
        region: 'North America',
        year: 2025,
        is_estimate: true,
        defense_spending_pct_gdp: 3.4,
        source_url: 'https://example.com/nato',
        notes: 'Estimate',
      },
    ],
  })
  vi.mocked(dataApi.fundamentals).mockResolvedValue({
    rows: [
      {
        ticker: 'LMT',
        company: 'Lockheed Martin',
        fiscal_year: 2024,
        currency: 'USD',
        unit_scale: 'billions',
        revenue: 71,
        operating_income: 7,
        backlog: 176,
        defense_backlog: null,
        book_to_bill: null,
        manual_revenue_growth: null,
        source_url: 'https://example.com/filing',
        source_note: 'Annual report',
        reviewed_at: '2026-07-01',
        backlog_to_revenue: 2.48,
        manual_operating_margin: 0.1,
      },
    ],
  })
  vi.mocked(dataApi.quality).mockResolvedValue(quality)
  vi.mocked(reportApi.custom).mockResolvedValue(customReport)
  vi.mocked(reportApi.memo).mockResolvedValue(memo)
})

describe('analytical routes', () => {
  it('renders the executive decision view', async () => {
    renderPage(<OverviewPage />)
    expect(await screen.findByRole('heading', { name: 'Executive Overview' })).toBeInTheDocument()
    expect(screen.getByText('Hold / Selective Entry Only')).toBeInTheDocument()
  })

  it('renders score decomposition and methodology', async () => {
    renderPage(<ScoresPage />)
    expect(await screen.findByRole('heading', { name: 'Priced-In Score' })).toBeInTheDocument()
    expect(screen.getByText(/clip\(weighted percentiles/i)).toBeInTheDocument()
  })

  it('renders fixed market regimes', async () => {
    renderPage(<RegimesPage />)
    expect(await screen.findByRole('heading', { name: 'Market Regimes' })).toBeInTheDocument()
    expect(screen.getByText(/2020–2021 remain excluded/i)).toBeInTheDocument()
  })

  it('renders event study source evidence', async () => {
    renderPage(<EventsPage />)
    expect(await screen.findByRole('heading', { name: 'Event Lab' })).toBeInTheDocument()
    expect(screen.getAllByText('Russia invades Ukraine').length).toBeGreaterThan(0)
  })

  it('labels derivatives as diagnostics', async () => {
    renderPage(<DerivativesPage />)
    expect(
      await screen.findByRole('heading', { name: 'Derivative Diagnostics' }),
    ).toBeInTheDocument()
    expect(screen.getByText(/Diagnostic only/i)).toBeInTheDocument()
  })

  it('keeps budget currencies and sources visible', async () => {
    renderPage(<BudgetPage />)
    expect(await screen.findByRole('heading', { name: 'Budget & Backlog' })).toBeInTheDocument()
    expect(screen.getByText('USD billions')).toBeInTheDocument()
  })

  it('renders statement-derived valuation context', async () => {
    renderPage(<ValuationPage />)
    expect(await screen.findByRole('heading', { name: 'Historical Valuation' })).toBeInTheDocument()
    expect(screen.getByText(/Statement-derived proxy/i)).toBeInTheDocument()
  })

  it('renders a custom report with caveats', async () => {
    renderPage(<CustomResearchPage />)
    expect(
      await screen.findByRole('heading', { name: 'Custom Ticker Research' }),
    ).toBeInTheDocument()
    expect(await screen.findByText('Free-provider data can be revised.')).toBeInTheDocument()
  })

  it('renders transparent scenario adjustments', async () => {
    renderPage(<ScenarioPage />)
    expect(await screen.findByRole('heading', { name: 'Scenario Studio' })).toBeInTheDocument()
    expect(screen.getByText('−4.0% annual adjustment')).toBeInTheDocument()
  })

  it('renders quality and calculation provenance', async () => {
    renderPage(<DataQualityPage />)
    expect(
      await screen.findByRole('heading', { name: 'Data Quality & Methodology' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Audited test snapshot')).toBeInTheDocument()
  })

  it('generates a sanitized memo preview', async () => {
    const user = userEvent.setup()
    renderPage(<MemoPage />)
    await user.click(screen.getByRole('button', { name: /generate current memo/i }))
    expect(await screen.findByRole('heading', { name: 'DRPI Research Memo' })).toBeInTheDocument()
    expect(screen.getAllByText(/Not investment advice/i).length).toBeGreaterThanOrEqual(2)
  })
})
