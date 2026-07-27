import { describe, expect, it, vi } from 'vitest'
import {
  downloadText,
  formatAge,
  formatDate,
  formatNumber,
  formatPercent,
  safeExternalUrl,
  scoreTone,
  valueTone,
} from '../lib/format'

describe('formatting and safe exports', () => {
  it('preserves unavailable values instead of rendering zero', () => {
    expect(formatNumber(null)).toBe('Unavailable')
    expect(formatPercent(undefined)).toBe('Unavailable')
  })

  it('formats numbers, percentages, dates, and ages', () => {
    expect(formatNumber(1250, 1, true)).toMatch(/1\.3K/i)
    expect(formatPercent(0.125, 1)).toBe('12.5%')
    expect(formatDate('2022-02-24')).toContain('2022')
    expect(formatAge(3700)).toBe('1h old')
  })

  it('assigns deterministic score and value tones', () => {
    expect(scoreTone(20)).toBe('positive')
    expect(scoreTone(50)).toBe('warning')
    expect(scoreTone(80)).toBe('negative')
    expect(valueTone(-0.1)).toBe('negative')
  })

  it('accepts only HTTPS external links', () => {
    expect(safeExternalUrl('https://example.com/a')).toBe('https://example.com/a')
    expect(safeExternalUrl('http://example.com')).toBeNull()
    expect(safeExternalUrl('javascript:alert(1)')).toBeNull()
  })

  it('creates and revokes a text download URL', () => {
    const create = vi.fn(() => 'blob:test')
    const revoke = vi.fn()
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: create })
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revoke })
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)
    downloadText('unsafe name?.csv', 'a,b', 'text/csv')
    expect(create).toHaveBeenCalledOnce()
    expect(click).toHaveBeenCalledOnce()
    expect(revoke).toHaveBeenCalledWith('blob:test')
  })
})
