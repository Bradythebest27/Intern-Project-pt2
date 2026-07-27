import type {
  CustomReport,
  DataQualityResponse,
  DerivativeResponse,
  EventResponse,
  MemoResponse,
  OverviewResponse,
  RegimeResponse,
  ScenarioResponse,
  ScoreResponse,
} from '../types'

export const status = {
  mode: 'demo' as const,
  source: 'Audited test snapshot',
  fetched_at: '2026-07-26T00:00:00Z',
  cache_age_seconds: 60,
  warning: 'Test snapshot; no upstream network request was made.',
}

export const metadata = {
  run_id: 'test-run',
  generated_at: '2026-07-27T00:00:00Z',
  code_version: '0.1.0',
  formula_version: '1.0',
  parameters: {},
  sources: [status],
}

export const scoreRow = {
  ticker: 'LMT',
  name: 'Lockheed Martin',
  score: 55,
  action: 'Hold / Fairly Priced',
  coverage: 1,
  available_components: 7,
  base_constant: 10,
  post_2022_return: 0.18,
  post_2022_excess_return: 0.08,
  return_regime_shift: 0.05,
  mean_absolute_terminal_car: 0.03,
  backlog_to_revenue: 2.4,
  latest_velocity: 0.1,
  acceleration_z_score: 0.4,
  momentum_state: 'Momentum improving',
  forward_pe: 18,
  ev_ebitda: 14,
  market_cap: 100_000_000_000,
  currency: 'USD',
  components: {
    return_heat: 60,
    regime_shift_heat: 55,
    valuation_richness: 50,
    event_sensitivity: 45,
    derivative_heat: 60,
    backlog_support: 80,
    quality_support: 70,
  },
  contributions: {
    return_heat: 13.2,
    regime_shift_heat: 7.7,
    valuation_richness: 10,
    event_sensitivity: 6.3,
    derivative_heat: 7.2,
    backlog_support: -8,
    quality_support: -5.6,
  },
  missing_components: [],
  valuation: {
    pe: { current: 18, median: 16, q1: 14, q3: 19, premium_to_median: 0.125 },
    ev_ebitda: { current: 14, median: 13, q1: 11, q3: 15, premium_to_median: 0.077 },
    history: [],
  },
  fundamental: null,
}

const performance = {
  observations: 500,
  years: 2,
  total_return: 0.3,
  annualized_return: 0.14,
  annualized_volatility: 0.2,
  sharpe_proxy: 0.7,
  max_drawdown: -0.18,
}

export const regimes: RegimeResponse = {
  benchmark: 'SPY',
  baseline: { start: '2017-01-01', end: '2019-12-31' },
  post_2022_start: '2022-02-24',
  covid_window: { start: '2020-01-01', end: '2021-12-31', shown: true },
  metrics: [
    {
      ticker: 'LMT',
      pre_covid: { ...performance, annualized_return: 0.08 },
      post_2022: performance,
      return_regime_shift: 0.06,
      volatility_regime_shift: 0.02,
      post_2022_excess_return: 0.08,
    },
  ],
  indexed_series: [
    { date: '2022-02-24', LMT: 100, SPY: 100 },
    { date: '2023-02-24', LMT: 120, SPY: 110 },
  ],
  drawdowns: { LMT: [{ date: '2023-01-01', drawdown: -0.1 }] },
  rolling: { LMT: [{ date: '2023-01-01', beta: 0.8, correlation: 0.6 }] },
  metadata,
}

export const scores: ScoreResponse = {
  rows: [scoreRow],
  median_score: 55,
  aggregate_verdict: 'Hold / Selective Entry Only',
  formula_version: 'drpi-score-v1',
  formula: 'clip(weighted percentiles + 10, 0, 100)',
  peer_universe: ['LMT', 'RTX', 'NOC', 'GD', 'BA.L', 'RHM.DE'],
  benchmark: 'SPY',
  metadata,
}

export const overview: OverviewResponse = {
  aggregate_verdict: scores.aggregate_verdict,
  median_score: 55,
  median_post_2022_excess_return: 0.08,
  narrative: 'Pricing heat is mixed; the selected benchmark remains the comparison anchor.',
  scores: [scoreRow],
  regimes,
  status,
  metadata,
}

const eventRecord = {
  date: '2022-02-24',
  event: 'Russia invades Ukraine',
  category: 'Geopolitics',
  source: 'Official source',
  source_url: 'https://example.com/source',
  notes: 'Structural-break event.',
  mapped_session: '2022-02-24',
  complete: true,
  warning: null,
  terminal_car: 0.04,
  curve: [
    { offset: -1, date: '2022-02-23', abnormal_return: 0.01, car: 0.01 },
    { offset: 0, date: '2022-02-24', abnormal_return: 0.03, car: 0.04 },
  ],
}

export const events: EventResponse = {
  benchmark: 'SPY',
  window: 5,
  tickers: [
    {
      ticker: 'LMT',
      events: [eventRecord],
      summary: {
        complete_events: 1,
        total_events: 1,
        mean_terminal_car: 0.04,
        mean_absolute_terminal_car: 0.04,
        positive_event_hit_rate: 1,
      },
    },
  ],
  heatmap: [
    {
      ticker: 'LMT',
      event: eventRecord.event,
      date: eventRecord.date,
      terminal_car: 0.04,
      complete: true,
    },
  ],
  registry: [eventRecord],
  metadata,
}

export const derivatives: DerivativeResponse = {
  lookback: 63,
  smoothing_window: 63,
  metric: 'smoothed_velocity',
  rows: [
    {
      ticker: 'LMT',
      summary: {
        latest_velocity: 0.1,
        latest_acceleration: 0.01,
        acceleration_z_score: 0.4,
        trend_quality: 0.5,
        jerk_volatility: 0.02,
        interpretation: 'Momentum improving',
        observations: 800,
      },
      series: [{ date: '2023-01-01', smoothed_velocity: 0.1 }],
    },
  ],
  diagnostic_notice: 'Diagnostic only.',
  metadata,
}

export const scenario: ScenarioResponse = {
  selected_scenario: 'base',
  manual_adjustment: 0,
  years: 3,
  rows: [
    {
      ticker: 'LMT',
      base_annual_return: 0.1,
      scenarios: {
        'de-escalation': { adjustment: -0.04, annual_return: 0.06, indexed_outcome: 119.1 },
        base: { adjustment: 0, annual_return: 0.1, indexed_outcome: 133.1 },
        escalation: { adjustment: 0.04, annual_return: 0.14, indexed_outcome: 148.2 },
      },
      monte_carlo: null,
    },
  ],
  disclaimer: 'Sensitivity analysis, not a forecast.',
  metadata,
}

export const quality: DataQualityResponse = {
  rows: [
    {
      ticker: 'LMT',
      quote_type: 'equity',
      coverage: 0.92,
      grade: 'A',
      price_rows: 2200,
      date_start: '2017-01-03',
      date_end: '2026-07-24',
      missing_sessions_estimate: 3,
      profile_completeness: 1,
      profile_fields_available: ['market_cap'],
      statement_years: [2022, 2023, 2024],
      manual_fundamental_available: true,
      backlog_required: true,
      source_age_days: 1,
      status: 'demo',
    },
  ],
  calculation_runs: [{ id: 'test-run' }],
  status,
  methodology: { missing_sessions: 'An estimate, not an exchange calendar.' },
}

export const customReport: CustomReport = {
  ticker: 'LMT',
  benchmark: 'SPY',
  quote_type: 'equity',
  coverage: 0.92,
  coverage_grade: 'A',
  recommendation: 'Hold',
  score: 55,
  post_2022_return: 0.18,
  post_2022_excess_return: 0.08,
  event_sensitivity: 0.04,
  backlog_to_revenue: 2.4,
  momentum_state: 'Momentum improving',
  positives: ['Benchmark-relative return is positive.'],
  risks: ['Valuation is above its historical median.'],
  caveats: ['Free-provider data can be revised.'],
  sources: ['https://example.com/source'],
  metadata,
  exports: {
    markdown: '# LMT\n\nNot investment advice.',
    json: '{"ticker":"LMT"}',
    csv: 'ticker\nLMT',
  },
}

export const memo: MemoResponse = {
  generated_at: '2026-07-27T00:00:00Z',
  narrative: 'Current-filter memo narrative.',
  disclaimer: 'For research and educational purposes only. Not investment advice.',
  markdown:
    '# DRPI Research Memo\n\n## Thesis\n\nEvidence-led analysis.\n\n> Not investment advice.',
  json: '{}',
  csv: 'ticker,score\nLMT,55',
  score: scores,
  scenario,
}
