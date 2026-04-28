import ReactECharts from 'echarts-for-react';

export function DepartmentHeatmap({ data = [] }) {
  const departments = [...new Set(data.map((d) => d.department))];
  const riskBands = ['Low', 'Medium', 'High', 'Critical'];

  const values = data.map((item) => [
    departments.indexOf(item.department),
    riskBands.indexOf(item.risk_band),
    item.count,
  ]);

  const option = {
    tooltip: { position: 'top' },
    animationDuration: 500,
    grid: { left: 60, right: 20, top: 20, bottom: 40 },
    xAxis: {
      type: 'category',
      data: departments,
      axisLabel: { color: '#64748b', rotate: 20 },
      axisLine: { lineStyle: { color: '#cbd5e1' } },
    },
    yAxis: {
      type: 'category',
      data: riskBands,
      axisLabel: { color: '#64748b' },
      axisLine: { lineStyle: { color: '#cbd5e1' } },
    },
    visualMap: {
      min: 0,
      max: Math.max(...values.map((v) => v[2]), 1),
      calculable: true,
      orient: 'horizontal',
      left: 'center',
      bottom: 0,
      inRange: {
        color: ['#dbeafe', '#93c5fd', '#6366F1', '#F59E0B'],
      },
    },
    series: [
      {
        type: 'heatmap',
        data: values,
        label: { show: true, color: '#0f172a' },
        emphasis: {
          itemStyle: {
            shadowBlur: 16,
            shadowColor: 'rgba(0,0,0,0.22)',
          },
        },
      },
    ],
  };

  return <ReactECharts option={option} style={{ height: 320 }} />;
}
