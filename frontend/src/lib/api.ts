import type {
  AnalysisFilters,
  ApiRows,
  BudgetRow,
  CustomReport,
  DataQualityResponse,
  DerivativeResponse,
  EventResponse,
  FundamentalRow,
  MemoResponse,
  OverviewResponse,
  RegimeResponse,
  ScenarioResponse,
  ScoreResponse,
  ValuationRow,
  ValuationSummary,
} from '../types'

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? ''

export class ApiError extends Error {
  readonly status: number
  readonly requestId?: string
  readonly details?: unknown

  constructor(message: string, status: number, requestId?: string, details?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.requestId = requestId
    this.details = details
  }
}

interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      Accept: 'application/json',
      ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...options.headers,
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  })
  const contentType = response.headers.get('content-type') ?? ''
  const payload = contentType.includes('application/json')
    ? await response.json()
    : await response.text()
  if (!response.ok) {
    const error = typeof payload === 'object' && payload !== null ? payload : {}
    throw new ApiError(
      'message' in error ? String(error.message) : `Request failed (${response.status})`,
      response.status,
      'request_id' in error
        ? String(error.request_id)
        : (response.headers.get('X-Request-ID') ?? undefined),
      'details' in error ? error.details : undefined,
    )
  }
  return payload as T
}

export const analysisApi = {
  overview: (filters: AnalysisFilters, signal?: AbortSignal) =>
    apiRequest<OverviewResponse>('/api/analysis/overview', {
      method: 'POST',
      body: filters,
      signal,
    }),
  scores: (filters: AnalysisFilters, signal?: AbortSignal) =>
    apiRequest<ScoreResponse>('/api/analysis/priced-in-score', {
      method: 'POST',
      body: filters,
      signal,
    }),
  regimes: (filters: AnalysisFilters, signal?: AbortSignal) =>
    apiRequest<RegimeResponse>('/api/analysis/regimes', {
      method: 'POST',
      body: filters,
      signal,
    }),
  events: (
    filters: AnalysisFilters,
    window: number,
    customEvent?: Record<string, unknown>,
    signal?: AbortSignal,
  ) =>
    apiRequest<EventResponse>('/api/analysis/event-study', {
      method: 'POST',
      body: { ...filters, window, custom_event: customEvent ?? null, save_custom_event: false },
      signal,
    }),
  derivatives: (
    filters: AnalysisFilters,
    lookback: number,
    smoothingWindow: number,
    metric: string,
    signal?: AbortSignal,
  ) =>
    apiRequest<DerivativeResponse>('/api/analysis/derivatives', {
      method: 'POST',
      body: { ...filters, lookback, smoothing_window: smoothingWindow, metric },
      signal,
    }),
  scenario: (
    filters: AnalysisFilters,
    scenario: string,
    manualAdjustment: number,
    years: number,
    monteCarlo: boolean,
    signal?: AbortSignal,
  ) =>
    apiRequest<ScenarioResponse>('/api/analysis/scenario', {
      method: 'POST',
      body: {
        ...filters,
        scenario,
        manual_adjustment: manualAdjustment,
        years,
        monte_carlo: monteCarlo,
        simulations: 2000,
        seed: 42,
      },
      signal,
    }),
  valuation: (filters: AnalysisFilters, ticker: string, signal?: AbortSignal) =>
    apiRequest<{
      ticker: string
      rows: ValuationRow[]
      summaries: Record<'pe' | 'ps' | 'ev_ebitda', ValuationSummary>
      notice: string
    }>(`/api/analysis/valuation?ticker=${encodeURIComponent(ticker)}`, {
      method: 'POST',
      body: { ...filters, tickers: [ticker] },
      signal,
    }),
}

export const dataApi = {
  budgets: (signal?: AbortSignal) =>
    apiRequest<ApiRows<BudgetRow>>('/api/defense-budgets', { signal }),
  fundamentals: (tickers: string[], signal?: AbortSignal) =>
    apiRequest<ApiRows<FundamentalRow>>(
      `/api/fundamentals?tickers=${encodeURIComponent(tickers.join(','))}`,
      { signal },
    ),
  quality: (tickers: string[], signal?: AbortSignal) =>
    apiRequest<DataQualityResponse>(
      `/api/data-quality?tickers=${encodeURIComponent(tickers.join(','))}`,
      { signal },
    ),
  refresh: (tickers: string[]) =>
    apiRequest<{ status: string; warning?: string }>('/api/refresh', {
      method: 'POST',
      body: { request_types: ['market', 'profiles', 'statements'], tickers },
    }),
}

export const reportApi = {
  custom: (ticker: string, filters: AnalysisFilters, eventWindow: number, signal?: AbortSignal) =>
    apiRequest<CustomReport>('/api/reports/custom-ticker', {
      method: 'POST',
      body: {
        ticker,
        benchmark: filters.benchmark,
        start_date: filters.start_date,
        end_date: filters.end_date,
        event_window: eventWindow,
      },
      signal,
    }),
  memo: (filters: AnalysisFilters, scenario: string, manualAdjustment: number, years: number) =>
    apiRequest<MemoResponse>('/api/reports/memo', {
      method: 'POST',
      body: {
        ...filters,
        scenario,
        manual_adjustment: manualAdjustment,
        years,
      },
    }),
}
