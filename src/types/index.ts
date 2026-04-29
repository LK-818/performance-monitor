// 性能指标类型定义

export interface PerformanceMetrics {
  // 白屏时间
  whiteScreenTime: number;
  // 首字节时间
  firstByteTime: number;
  // DOM解析完成时间
  domReadyTime: number;
  // 页面完全加载时间
  pageLoadTime: number;
  // 重定向时间
  redirectTime: number;
  // DNS查询时间
  dnsLookupTime: number;
  // TCP连接时间
  tcpConnectionTime: number;
  // SSL握手时间
  sslHandshakeTime: number;
  // 服务器响应时间
  serverResponseTime: number;
  // DOM解析时间
  domParseTime: number;
  // 资源加载时间
  resourceLoadTime: number;
}

export interface WebVitals {
  // 首次内容绘制
  fcp: number;
  // 最大内容绘制
  lcp: number;
  // 累积布局偏移
  cls: number;
  // 首次输入延迟
  fid: number;
  // 交互到下一次绘制
  inp: number;
  // 时间到交互
  tti: number;
}

export interface ResourceMetrics {
  name: string;
  type: string;
  initiatorType: string;
  startTime: number;
  duration: number;
  size: number;
  transferSize: number;
  decodedBodySize: number;
  protocol: string;
  domainLookupEnd: number;
  domainLookupStart: number;
  connectEnd: number;
  connectStart: number;
  requestStart: number;
  responseStart: number;
  responseEnd: number;
  secureConnectionStart: number;
}

export interface HistoryRecord {
  id: string;
  timestamp: number;
  metrics: PerformanceMetrics;
  webVitals: WebVitals;
  resources: ResourceMetrics[];
  performanceScore: number;
  url: string;
  userAgent: string;
}

export interface ScoreBreakdown {
  overall: number;
  loading: {
    score: number;
    weight: number;
    metrics: {
      name: string;
      value: number;
      score: number;
      weight: number;
    }[];
  };
  interactivity: {
    score: number;
    weight: number;
    metrics: {
      name: string;
      value: number;
      score: number;
      weight: number;
    }[];
  };
  visualStability: {
    score: number;
    weight: number;
    metrics: {
      name: string;
      value: number;
      score: number;
      weight: number;
    }[];
  };
}

export type MetricStatus = 'good' | 'needs-improvement' | 'poor';

export interface MetricCardProps {
  title: string;
  value: string;
  unit: string;
  status: MetricStatus;
  description: string;
  trend?: 'up' | 'down' | 'stable';
  trendValue?: string;
}

export interface ChartDataPoint {
  name: string;
  value: number;
  color?: string;
}

export interface LineChartData {
  labels: string[];
  datasets: {
    label: string;
    data: number[];
    color: string;
  }[];
}
