import { create } from 'zustand'
import type { AnalysisFilters } from '../types'

export const CONTRACTORS = ['LMT', 'RTX', 'NOC', 'GD', 'BA.L', 'RHM.DE'] as const
export const BENCHMARKS = ['SPY', 'ITA', 'XAR'] as const

export type DerivativeMetric =
  | 'smoothed_velocity'
  | 'smoothed_acceleration'
  | 'rolling_volatility'
  | 'rolling_velocity'
  | 'rolling_acceleration'

interface FilterState {
  tickers: string[]
  benchmark: string
  startDate: string
  endDate: string
  includeCovid: boolean
  eventWindow: 3 | 5 | 10 | 20
  derivativeMetric: DerivativeMetric
  lookback: number
  smoothingWindow: number
  scenario: 'de-escalation' | 'base' | 'escalation'
  manualAdjustment: number
  horizon: number
  customTicker: string
  setTickers: (tickers: string[]) => void
  setBenchmark: (benchmark: string) => void
  setDates: (startDate: string, endDate: string) => void
  setIncludeCovid: (includeCovid: boolean) => void
  setEventWindow: (eventWindow: 3 | 5 | 10 | 20) => void
  setDerivativeMetric: (metric: DerivativeMetric) => void
  setLookback: (lookback: number) => void
  setSmoothingWindow: (window: number) => void
  setScenario: (scenario: 'de-escalation' | 'base' | 'escalation') => void
  setManualAdjustment: (adjustment: number) => void
  setHorizon: (horizon: number) => void
  setCustomTicker: (ticker: string) => void
}

type PersistedFilters = Omit<
  FilterState,
  | 'setTickers'
  | 'setBenchmark'
  | 'setDates'
  | 'setIncludeCovid'
  | 'setEventWindow'
  | 'setDerivativeMetric'
  | 'setLookback'
  | 'setSmoothingWindow'
  | 'setScenario'
  | 'setManualAdjustment'
  | 'setHorizon'
  | 'setCustomTicker'
>

const defaultEnd = new Date().toISOString().slice(0, 10)
const defaults: PersistedFilters = {
  tickers: [...CONTRACTORS],
  benchmark: 'SPY',
  startDate: '2017-01-01',
  endDate: defaultEnd,
  includeCovid: true,
  eventWindow: 5,
  derivativeMetric: 'smoothed_velocity',
  lookback: 63,
  smoothingWindow: 63,
  scenario: 'base',
  manualAdjustment: 0,
  horizon: 3,
  customTicker: 'LMT',
}

function boundedNumber(value: string | null, fallback: number, min: number, max: number): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? Math.min(max, Math.max(min, parsed)) : fallback
}

function loadInitial(): PersistedFilters {
  let stored: Partial<PersistedFilters>
  try {
    stored = JSON.parse(
      localStorage.getItem('drpi.filters.v1') ?? '{}',
    ) as Partial<PersistedFilters>
  } catch {
    stored = {}
  }
  const params = new URLSearchParams(window.location.search)
  const urlTickers = params
    .get('tickers')
    ?.split(',')
    .filter((ticker) => CONTRACTORS.includes(ticker as (typeof CONTRACTORS)[number]))
  const benchmark = params.get('benchmark') ?? stored.benchmark ?? defaults.benchmark
  const eventWindow = boundedNumber(params.get('eventWindow'), stored.eventWindow ?? 5, 3, 20)
  const validEventWindow = [3, 5, 10, 20].includes(eventWindow) ? eventWindow : 5
  const metric = params.get('metric') ?? stored.derivativeMetric ?? defaults.derivativeMetric
  const metrics: DerivativeMetric[] = [
    'smoothed_velocity',
    'smoothed_acceleration',
    'rolling_volatility',
    'rolling_velocity',
    'rolling_acceleration',
  ]
  const scenario = params.get('scenario') ?? stored.scenario ?? defaults.scenario
  return {
    ...defaults,
    ...stored,
    tickers: urlTickers?.length
      ? urlTickers
      : stored.tickers?.length
        ? stored.tickers
        : defaults.tickers,
    benchmark: BENCHMARKS.includes(benchmark as (typeof BENCHMARKS)[number]) ? benchmark : 'SPY',
    startDate: params.get('start') ?? stored.startDate ?? defaults.startDate,
    endDate: params.get('end') ?? stored.endDate ?? defaults.endDate,
    includeCovid: params.has('covid') ? params.get('covid') !== '0' : (stored.includeCovid ?? true),
    eventWindow: validEventWindow as 3 | 5 | 10 | 20,
    derivativeMetric: metrics.includes(metric as DerivativeMetric)
      ? (metric as DerivativeMetric)
      : defaults.derivativeMetric,
    lookback: boundedNumber(params.get('lookback'), stored.lookback ?? 63, 21, 126),
    smoothingWindow: boundedNumber(params.get('smooth'), stored.smoothingWindow ?? 63, 5, 126),
    scenario: ['de-escalation', 'base', 'escalation'].includes(scenario)
      ? (scenario as PersistedFilters['scenario'])
      : 'base',
    manualAdjustment: boundedNumber(params.get('premium'), stored.manualAdjustment ?? 0, -0.1, 0.1),
    horizon: boundedNumber(params.get('years'), stored.horizon ?? 3, 1, 10),
    customTicker: (params.get('ticker') ?? stored.customTicker ?? 'LMT').toUpperCase(),
  }
}

function persist(state: PersistedFilters): void {
  localStorage.setItem('drpi.filters.v1', JSON.stringify(state))
  const url = new URL(window.location.href)
  const params = url.searchParams
  params.set('tickers', state.tickers.join(','))
  params.set('benchmark', state.benchmark)
  params.set('start', state.startDate)
  params.set('end', state.endDate)
  params.set('covid', state.includeCovid ? '1' : '0')
  params.set('eventWindow', String(state.eventWindow))
  params.set('metric', state.derivativeMetric)
  params.set('lookback', String(state.lookback))
  params.set('smooth', String(state.smoothingWindow))
  params.set('scenario', state.scenario)
  params.set('premium', String(state.manualAdjustment))
  params.set('years', String(state.horizon))
  params.set('ticker', state.customTicker)
  window.history.replaceState({}, '', `${url.pathname}?${params.toString()}${url.hash}`)
}

function values(state: FilterState): PersistedFilters {
  const {
    tickers,
    benchmark,
    startDate,
    endDate,
    includeCovid,
    eventWindow,
    derivativeMetric,
    lookback,
    smoothingWindow,
    scenario,
    manualAdjustment,
    horizon,
    customTicker,
  } = state
  return {
    tickers,
    benchmark,
    startDate,
    endDate,
    includeCovid,
    eventWindow,
    derivativeMetric,
    lookback,
    smoothingWindow,
    scenario,
    manualAdjustment,
    horizon,
    customTicker,
  }
}

export const useFilterStore = create<FilterState>((set) => ({
  ...loadInitial(),
  setTickers: (tickers) =>
    set((state) => {
      const next = { ...values(state), tickers: tickers.length ? tickers : [CONTRACTORS[0]] }
      persist(next)
      return next
    }),
  setBenchmark: (benchmark) =>
    set((state) => {
      const next = { ...values(state), benchmark }
      persist(next)
      return next
    }),
  setDates: (startDate, endDate) =>
    set((state) => {
      const next = { ...values(state), startDate, endDate }
      persist(next)
      return next
    }),
  setIncludeCovid: (includeCovid) =>
    set((state) => {
      const next = { ...values(state), includeCovid }
      persist(next)
      return next
    }),
  setEventWindow: (eventWindow) =>
    set((state) => {
      const next = { ...values(state), eventWindow }
      persist(next)
      return next
    }),
  setDerivativeMetric: (derivativeMetric) =>
    set((state) => {
      const next = { ...values(state), derivativeMetric }
      persist(next)
      return next
    }),
  setLookback: (lookback) =>
    set((state) => {
      const next = { ...values(state), lookback }
      persist(next)
      return next
    }),
  setSmoothingWindow: (smoothingWindow) =>
    set((state) => {
      const next = { ...values(state), smoothingWindow }
      persist(next)
      return next
    }),
  setScenario: (scenario) =>
    set((state) => {
      const next = { ...values(state), scenario }
      persist(next)
      return next
    }),
  setManualAdjustment: (manualAdjustment) =>
    set((state) => {
      const next = { ...values(state), manualAdjustment }
      persist(next)
      return next
    }),
  setHorizon: (horizon) =>
    set((state) => {
      const next = { ...values(state), horizon }
      persist(next)
      return next
    }),
  setCustomTicker: (customTicker) =>
    set((state) => {
      const next = { ...values(state), customTicker: customTicker.toUpperCase() }
      persist(next)
      return next
    }),
}))

export function useAnalysisFilters(): AnalysisFilters {
  const { tickers, benchmark, startDate, endDate, includeCovid } = useFilterStore()
  return {
    tickers,
    benchmark,
    start_date: startDate,
    end_date: endDate,
    include_covid: includeCovid,
  }
}
