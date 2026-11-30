import { createContext, useContext, useMemo } from 'react';
import ReactEChartsCore from 'echarts-for-react/lib/core';
import * as echarts from 'echarts/core';
import { BarChart, LineChart } from 'echarts/charts';
import { DataZoomComponent, GridComponent, LegendComponent, MarkAreaComponent, MarkLineComponent, TooltipComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import type { EChartsOption } from 'echarts';
import { token, type Theme } from '../lib/theme';
import { chartText } from './chartText';
import { ChartTable } from './ChartTable';

echarts.use([LineChart, BarChart, GridComponent, TooltipComponent, LegendComponent, DataZoomComponent, MarkAreaComponent, MarkLineComponent, CanvasRenderer]);

export const ThemeContext = createContext<Theme>('light');

export interface ChartColors {
  text: string;
  muted: string;
  grid: string;
  surface: string;
  border: string;
  accent: string;
  band: string;
  shutdown: string;
  shutdownLine: string;
  actual: string;
  series: string[];
  success: string;
  danger: string;
}

/** Chart colours come from the design tokens and follow the theme. */
export function useChartColors(): ChartColors {
  const theme = useContext(ThemeContext);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(
    () => ({
      text: token('text'),
      muted: token('text-muted'),
      grid: token('grid-line'),
      surface: token('surface'),
      border: token('border-strong'),
      accent: token('accent'),
      band: token('band'),
      shutdown: token('shutdown'),
      shutdownLine: token('shutdown-line'),
      actual: token('series-actual'),
      success: token('success'),
      danger: token('danger'),
      series: [1, 2, 3, 4, 5, 6].map((i) => token(`series-${i}`)),
    }),
    [theme],
  );
}

export function baseOption(c: ChartColors): EChartsOption {
  return {
    animation: false,
    textStyle: { color: c.muted, fontFamily: token('font-sans') },
    grid: { left: 8, right: 16, top: 36, bottom: 8, containLabel: true },
    tooltip: {
      trigger: 'axis',
      backgroundColor: c.surface,
      borderColor: c.border,
      textStyle: { color: c.text, fontSize: 12 },
      confine: true,
    },
    legend: { top: 0, textStyle: { color: c.muted, fontSize: 12 }, icon: 'roundRect', itemWidth: 12, itemHeight: 4 },
  };
}

export function axisStyle(c: ChartColors) {
  return {
    axisLine: { lineStyle: { color: c.border } },
    axisLabel: { color: c.muted, fontSize: 12 },
    splitLine: { lineStyle: { color: c.grid } },
  };
}

export function Chart({ option, height = 320, label, decorative = false }: { option: EChartsOption; height?: number; label: string; decorative?: boolean }) {
  const text = useMemo(() => chartText(option, label), [option, label]);
  if (decorative) {
    return (
      <div aria-hidden="true" style={{ height }} className="w-full">
        <ReactEChartsCore echarts={echarts} option={option} notMerge lazyUpdate style={{ height: '100%', width: '100%' }} />
      </div>
    );
  }
  return (
    <div>
      <div role="img" aria-label={text.summary} style={{ height }} className="w-full">
        <ReactEChartsCore echarts={echarts} option={option} notMerge lazyUpdate style={{ height: '100%', width: '100%' }} />
      </div>
      <ChartTable text={text} />
    </div>
  );
}
