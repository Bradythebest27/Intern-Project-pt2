import ReactEChartsCore from 'echarts-for-react/esm/core'
import { useMemo, useState } from 'react'
import { BarChart, LineChart } from 'echarts/charts'
import {
  AriaComponent,
  DataZoomComponent,
  GridComponent,
  LegendComponent,
  MarkLineComponent,
  TooltipComponent,
} from 'echarts/components'
import * as echarts from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import type { EChartsOption } from 'echarts'

echarts.use([
  LineChart,
  BarChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  DataZoomComponent,
  MarkLineComponent,
  AriaComponent,
  CanvasRenderer,
])

export default function EChartCore({ option, height }: { option: EChartsOption; height: number }) {
  const [ready, setReady] = useState(false)
  const events = useMemo(() => ({ finished: () => setReady(true) }), [])

  return (
    <div data-chart-ready={ready}>
      <ReactEChartsCore
        echarts={echarts}
        option={option}
        notMerge
        lazyUpdate
        onEvents={events}
        style={{ height, width: '100%' }}
        opts={{ renderer: 'canvas', devicePixelRatio: Math.min(window.devicePixelRatio || 1, 2) }}
      />
    </div>
  )
}
