export type DataMode = 'fresh' | 'cached' | 'stale' | 'demo' | 'partial' | 'error'

export interface SourceStatus {
  mode: DataMode
  source: string
  fetched_at: string | null
  cache_age_seconds: number | null
  warning: string | null
}

export interface CalculationMetadata {
  run_id: string
  generated_at: string
  code_version: string
  formula_version: string
  parameters: Record<string, unknown>
  sources: SourceStatus[]
}

export interface AnalysisFilters {
  tickers: string[]
  benchmark: string
  start_date: string
  end_date: string
  include_covid: boolean
}

export interface PerformanceMetrics {
  observations: number
  years: number | null
  total_return: number | null
  annualized_return: number | null
  annualized_volatility: number | null
  sharpe_proxy: number | null
  max_drawdown: number | null
}

export interface RegimeMetric {
  ticker: string
  pre_covid: PerformanceMetrics
  post_2022: PerformanceMetrics
  return_regime_shift: number | null
  volatility_regime_shift: number | null
  post_2022_excess_return: number | null
}

export interface TimePoint {
  date: string
  [series: string]: string | number | null
}

export interface RegimeResponse {
  benchmark: string
  baseline: { start: string; end: string }
  post_2022_start: string
  covid_window: { start: string; end: string; shown: boolean }
  metrics: RegimeMetric[]
  indexed_series: TimePoint[]
  drawdowns: Record<string, TimePoint[]>
  rolling: Record<string, TimePoint[]>
  metadata: CalculationMetadata
}

export interface ValuationSummary {
  current: number | null
  median: number | null
  q1: number | null
  q3: number | null
  premium_to_median: number | null
}

export interface ValuationRow {
  fiscal_year: number
  fiscal_date: string
  price_date: string
  fiscal_year_end_price: number
  raw_quote_price: number
  currency: string
  conversion_note: string | null
  market_cap_proxy: number | null
  enterprise_value_proxy: number | null
  share_basis: string | null
  period_method: string
  revenue: number | null
  ebitda: number | null
  net_income: number | null
  total_debt: number
  cash: number
  pe: number | null
  ps: number | null
  ev_ebitda: number | null
  source: string
}

export interface FundamentalRow {
  ticker: string
  company: string
  fiscal_year: number
  currency: string
  unit_scale: string
  revenue: number | null
  operating_income: number | null
  backlog: number | null
  defense_backlog: number | null
  book_to_bill: number | null
  manual_revenue_growth: number | null
  source_url: string
  source_note: string
  reviewed_at: string
  backlog_to_revenue: number | null
  manual_operating_margin: number | null
}

export interface ScoreRow {
  ticker: string
  name: string
  score: number
  action: string
  coverage: number
  available_components: number
  base_constant: number
  post_2022_return: number | null
  post_2022_excess_return: number | null
  return_regime_shift: number | null
  mean_absolute_terminal_car: number | null
  backlog_to_revenue: number | null
  latest_velocity: number | null
  acceleration_z_score: number | null
  momentum_state: string
  forward_pe: number | null
  ev_ebitda: number | null
  market_cap: number | null
  currency: string | null
  components: Record<string, number>
  contributions: Record<string, number>
  missing_components: string[]
  valuation: {
    pe: ValuationSummary
    ev_ebitda: ValuationSummary
    history: ValuationRow[]
  }
  fundamental: FundamentalRow | null
}

export interface ScoreResponse {
  rows: ScoreRow[]
  median_score: number | null
  aggregate_verdict: string
  formula_version: string
  formula: string
  peer_universe: string[]
  benchmark: string
  metadata: CalculationMetadata
}

export interface OverviewResponse {
  aggregate_verdict: string
  median_score: number | null
  median_post_2022_excess_return: number | null
  narrative: string
  scores: ScoreRow[]
  regimes: RegimeResponse
  status: SourceStatus
  metadata: CalculationMetadata
}

export interface EventCurvePoint {
  offset: number
  date: string
  abnormal_return: number
  car: number
}

export interface EventResult {
  date: string
  event: string
  category: string
  source: string
  source_url: string | null
  notes: string
  mapped_session: string | null
  complete: boolean
  warning: string | null
  terminal_car: number | null
  curve: EventCurvePoint[]
}

export interface EventTickerResult {
  ticker: string
  events: EventResult[]
  summary: {
    complete_events: number
    total_events: number
    mean_terminal_car: number | null
    mean_absolute_terminal_car: number | null
    positive_event_hit_rate: number | null
  }
}

export interface EventResponse {
  benchmark: string
  window: number
  tickers: EventTickerResult[]
  heatmap: Array<{
    ticker: string
    event: string
    date: string
    terminal_car: number | null
    complete: boolean
  }>
  registry: EventResult[]
  metadata: CalculationMetadata
}

export interface DerivativeSummary {
  latest_velocity: number | null
  latest_acceleration: number | null
  acceleration_z_score: number | null
  trend_quality: number | null
  jerk_volatility: number | null
  interpretation: string
  observations: number
}

export interface DerivativeResponse {
  lookback: number
  smoothing_window: number
  metric: string
  rows: Array<{ ticker: string; summary: DerivativeSummary; series: TimePoint[] }>
  diagnostic_notice: string
  metadata: CalculationMetadata
}

export interface BudgetRow {
  country: string
  region: string
  year: number
  is_estimate: boolean
  defense_spending_pct_gdp: number
  source_url: string
  notes: string
}

export interface ScenarioValue {
  adjustment: number
  annual_return: number | null
  indexed_outcome: number | null
}

export interface ScenarioResponse {
  selected_scenario: string
  manual_adjustment: number
  years: number
  rows: Array<{
    ticker: string
    base_annual_return: number | null
    scenarios: Record<string, ScenarioValue>
    monte_carlo?: {
      seed: number
      simulations: number
      assumption: string
      p05: number
      p25: number
      p50: number
      p75: number
      p95: number
    } | null
  }>
  disclaimer: string
  metadata: CalculationMetadata
}

export interface DataQualityRow {
  ticker: string
  quote_type: string
  coverage: number
  grade: string
  price_rows: number
  date_start: string | null
  date_end: string | null
  missing_sessions_estimate: number | null
  profile_completeness: number
  profile_fields_available: string[]
  statement_years: number[]
  manual_fundamental_available: boolean | null
  backlog_required: boolean
  source_age_days: number | null
  status: DataMode
}

export interface DataQualityResponse {
  rows: DataQualityRow[]
  calculation_runs: Array<Record<string, unknown>>
  status: SourceStatus
  methodology: Record<string, string>
}

export interface CustomReport {
  ticker: string
  benchmark: string
  quote_type: string
  coverage: number
  coverage_grade: string
  recommendation: string
  score: number | null
  post_2022_return: number | null
  post_2022_excess_return: number | null
  event_sensitivity: number | null
  backlog_to_revenue: number | null
  momentum_state: string
  positives: string[]
  risks: string[]
  caveats: string[]
  sources: string[]
  valuation?: { pe: ValuationSummary; ev_ebitda: ValuationSummary; history: ValuationRow[] }
  metadata: CalculationMetadata
  exports: { markdown: string; json: string; csv: string }
}

export interface MemoResponse {
  generated_at: string
  narrative: string
  disclaimer: string
  markdown: string
  json: string
  csv: string
  score: ScoreResponse
  scenario: ScenarioResponse
}

export interface ApiRows<T> {
  rows: T[]
  count?: number
  unit?: string
}
