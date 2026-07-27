import { lazy, Suspense } from 'react'
import type { EChartsOption } from 'echarts'
import { InlineLoading } from './Feedback'

const EChartCore = lazy(() => import('./EChartCore'))

const baseOption: EChartsOption = {
  backgroundColor: 'transparent',
  animationDuration: 350,
  animationDurationUpdate: 250,
  textStyle: { color: '#B8C7D9', fontFamily: 'Inter Variable, sans-serif' },
  legend: {
    type: 'scroll',
    textStyle: { color: '#B8C7D9', fontSize: 11 },
    icon: 'roundRect',
    itemWidth: 16,
    itemHeight: 3,
    top: 2,
    left: 8,
    right: 8,
  },
  tooltip: {
    trigger: 'axis',
    backgroundColor: 'rgba(7, 16, 25, .96)',
    borderColor: '#294057',
    textStyle: { color: '#F3F7FB', fontSize: 12 },
    extraCssText: 'box-shadow: 0 12px 32px rgba(0,0,0,.35); border-radius: 8px;',
  },
  grid: { left: 54, right: 24, top: 52, bottom: 44, containLabel: false },
  xAxis: {
    axisLine: { lineStyle: { color: '#294057' } },
    axisTick: { show: false },
    axisLabel: { color: '#8EA4B8', fontSize: 10, hideOverlap: true },
    splitLine: { show: false },
  },
  yAxis: {
    axisLine: { show: false },
    axisTick: { show: false },
    axisLabel: { color: '#8EA4B8', fontSize: 10 },
    splitLine: { lineStyle: { color: 'rgba(142, 164, 184, .10)' } },
  },
  aria: { enabled: true, decal: { show: true } },
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function mergeChartOptions(base: unknown, override: unknown): unknown {
  if (override === undefined) return base
  if (!isRecord(base) || !isRecord(override)) return override
  const merged: Record<string, unknown> = { ...base }
  for (const [key, value] of Object.entries(override)) {
    merged[key] = mergeChartOptions(base[key], value)
  }
  return merged
}

export function Chart({
  option,
  label,
  summary,
  height = 360,
}: {
  option: EChartsOption
  label: string
  summary: string
  height?: number
}) {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const mergedOption = mergeChartOptions(baseOption, {
    ...option,
    ...(reduceMotion ? { animation: false } : {}),
  }) as EChartsOption
  return (
    <figure className="chart" aria-label={label}>
      <Suspense fallback={<InlineLoading label="Loading interactive chart" />}>
        <EChartCore option={mergedOption} height={height} />
      </Suspense>
      <figcaption className="chart__caption">
        <span>{label}</span>
        <details>
          <summary>Accessible chart summary</summary>
          <p>{summary}</p>
        </details>
      </figcaption>
    </figure>
  )
}
