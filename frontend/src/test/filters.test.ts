import { afterEach, describe, expect, it } from 'vitest'
import { CONTRACTORS, useFilterStore } from '../store/filters'

afterEach(() => {
  useFilterStore.getState().setTickers([...CONTRACTORS])
  useFilterStore.getState().setBenchmark('SPY')
  window.history.replaceState({}, '', '/')
})

describe('persistent global research context', () => {
  it('persists benchmark and universe in local storage and the URL', () => {
    useFilterStore.getState().setTickers(['LMT', 'RTX'])
    useFilterStore.getState().setBenchmark('ITA')
    const saved = JSON.parse(localStorage.getItem('drpi.filters.v1') ?? '{}') as {
      benchmark: string
      tickers: string[]
    }
    expect(saved.benchmark).toBe('ITA')
    expect(saved.tickers).toEqual(['LMT', 'RTX'])
    expect(window.location.search).toContain('benchmark=ITA')
    expect(window.location.search).toContain('tickers=LMT%2CRTX')
  })

  it('never allows an empty contractor universe', () => {
    useFilterStore.getState().setTickers([])
    expect(useFilterStore.getState().tickers).toEqual(['LMT'])
  })
})
