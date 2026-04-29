import { PerformanceMetrics, WebVitals, ScoreBreakdown, MetricStatus } from '../types';

// 性能评分计算器
export class ScoreCalculator {
  // 默认中性评分（当指标未收集到时使用）
  private readonly DEFAULT_NEUTRAL_SCORE = 75;
  // 当某类别没有有效指标时的权重分配策略
  private readonly REDISTRIBUTE_WEIGHT = true;

  // 计算综合性能评分 (0-100)
  public calculateOverallScore(
    metrics: PerformanceMetrics,
    webVitals: WebVitals
  ): number {
    const scoreBreakdown = this.calculateScoreBreakdown(metrics, webVitals);
    return scoreBreakdown.overall;
  }

  // 计算详细的评分分解
  public calculateScoreBreakdown(
    metrics: PerformanceMetrics,
    webVitals: WebVitals
  ): ScoreBreakdown {
    // 计算各个维度的评分
    const loadingScore = this.calculateLoadingScore(metrics, webVitals);
    const interactivityScore = this.calculateInteractivityScore(webVitals);
    const visualStabilityScore = this.calculateVisualStabilityScore(webVitals);

    // 重新分配权重（如果某些类别没有有效数据）
    let loadingWeight = loadingScore.weight;
    let interactivityWeight = interactivityScore.weight;
    let visualStabilityWeight = visualStabilityScore.weight;

    // 检查哪些类别有有效数据
    const hasLoadingData = loadingScore.metrics.some(m => this.isValidMetricValue(m.value, 'loading'));
    const hasInteractivityData = interactivityScore.metrics.some(m => this.isValidMetricValue(m.value, 'interactivity'));
    const hasVisualStabilityData = visualStabilityScore.metrics.some(m => this.isValidMetricValue(m.value, 'visualStability'));

    // 如果启用权重重新分配
    if (this.REDISTRIBUTE_WEIGHT) {
      const activeCategories = [hasLoadingData, hasInteractivityData, hasVisualStabilityData].filter(Boolean).length;
      
      if (activeCategories > 0 && activeCategories < 3) {
        // 计算可用的总权重
        let totalAvailableWeight = 0;
        if (hasLoadingData) totalAvailableWeight += loadingWeight;
        if (hasInteractivityData) totalAvailableWeight += interactivityWeight;
        if (hasVisualStabilityData) totalAvailableWeight += visualStabilityWeight;

        // 如果有至少一个有效类别，重新归一化权重
        if (totalAvailableWeight > 0) {
          if (hasLoadingData) loadingWeight = loadingWeight / totalAvailableWeight;
          if (hasInteractivityData) interactivityWeight = interactivityWeight / totalAvailableWeight;
          if (hasVisualStabilityData) visualStabilityWeight = visualStabilityWeight / totalAvailableWeight;
        }
      }
    }

    // 计算综合评分 (加权平均)
    let overallScore = 0;
    let totalWeight = 0;

    if (hasLoadingData) {
      overallScore += loadingScore.score * loadingWeight;
      totalWeight += loadingWeight;
    }
    if (hasInteractivityData) {
      overallScore += interactivityScore.score * interactivityWeight;
      totalWeight += interactivityWeight;
    }
    if (hasVisualStabilityData) {
      overallScore += visualStabilityScore.score * visualStabilityWeight;
      totalWeight += visualStabilityWeight;
    }

    // 如果没有任何有效数据，使用默认分数
    if (totalWeight === 0) {
      overallScore = this.DEFAULT_NEUTRAL_SCORE;
    } else {
      overallScore = Math.round(overallScore / totalWeight);
    }

    return {
      overall: Math.min(100, Math.max(0, overallScore)),
      loading: loadingScore,
      interactivity: interactivityScore,
      visualStability: visualStabilityScore
    };
  }

  // 检查指标值是否有效（已收集到数据）
  private isValidMetricValue(value: number, category: string): boolean {
    // CLS 为 0 是有效的（完美）
    if (category === 'visualStability') {
      return true; // CLS 始终有效，0 表示完美
    }
    
    // 交互指标：0 表示用户还没有交互，不算有效数据
    if (category === 'interactivity') {
      return value > 0;
    }
    
    // 加载指标：0 可能表示还没收集到
    return value > 0;
  }

  // 计算加载性能评分
  private calculateLoadingScore(
    metrics: PerformanceMetrics,
    webVitals: WebVitals
  ): ScoreBreakdown['loading'] {
    const metricsList = [
      {
        name: 'LCP (最大内容绘制)',
        value: webVitals.lcp,
        score: this.calculateLCPScore(webVitals.lcp),
        weight: 0.35
      },
      {
        name: 'FCP (首次内容绘制)',
        value: webVitals.fcp,
        score: this.calculateFCPScore(webVitals.fcp),
        weight: 0.15
      },
      {
        name: '白屏时间',
        value: metrics.whiteScreenTime,
        score: this.calculateWhiteScreenScore(metrics.whiteScreenTime),
        weight: 0.10
      },
      {
        name: '首字节时间',
        value: metrics.firstByteTime,
        score: this.calculateTTFBScore(metrics.firstByteTime),
        weight: 0.15
      },
      {
        name: '页面加载时间',
        value: metrics.pageLoadTime,
        score: this.calculatePageLoadScore(metrics.pageLoadTime),
        weight: 0.15
      },
      {
        name: 'DOM解析时间',
        value: metrics.domReadyTime,
        score: this.calculateDOMReadyScore(metrics.domReadyTime),
        weight: 0.10
      }
    ];

    // 计算加权平均 - 只包含有效指标
    let totalScore = 0;
    let totalWeight = 0;
    let validMetricCount = 0;

    for (const metric of metricsList) {
      if (this.isValidMetricValue(metric.value, 'loading')) {
        totalScore += metric.score * metric.weight;
        totalWeight += metric.weight;
        validMetricCount++;
      }
    }

    // 如果没有有效指标，使用中性评分
    let finalScore: number;
    if (validMetricCount === 0) {
      finalScore = this.DEFAULT_NEUTRAL_SCORE;
    } else {
      // 重新归一化权重
      finalScore = totalWeight > 0 ? Math.round(totalScore / totalWeight) : this.DEFAULT_NEUTRAL_SCORE;
    }

    return {
      score: Math.min(100, Math.max(0, finalScore)),
      weight: 0.55, // 加载性能占总评分的 55%
      metrics: metricsList
    };
  }

  // 计算交互性能评分
  private calculateInteractivityScore(
    webVitals: WebVitals
  ): ScoreBreakdown['interactivity'] {
    const metricsList = [
      {
        name: 'FID (首次输入延迟)',
        value: webVitals.fid,
        score: this.calculateFIDScore(webVitals.fid),
        weight: 0.30
      },
      {
        name: 'INP (交互到下一次绘制)',
        value: webVitals.inp,
        score: this.calculateINPScore(webVitals.inp),
        weight: 0.40
      },
      {
        name: 'TTI (交互时间)',
        value: webVitals.tti,
        score: this.calculateTTIScore(webVitals.tti),
        weight: 0.30
      }
    ];

    // 计算加权平均 - 只包含有效指标
    let totalScore = 0;
    let totalWeight = 0;
    let validMetricCount = 0;

    for (const metric of metricsList) {
      if (this.isValidMetricValue(metric.value, 'interactivity')) {
        totalScore += metric.score * metric.weight;
        totalWeight += metric.weight;
        validMetricCount++;
      }
    }

    // 如果没有有效指标（用户还没有交互），使用中性评分
    let finalScore: number;
    if (validMetricCount === 0) {
      finalScore = this.DEFAULT_NEUTRAL_SCORE;
    } else {
      finalScore = totalWeight > 0 ? Math.round(totalScore / totalWeight) : this.DEFAULT_NEUTRAL_SCORE;
    }

    return {
      score: Math.min(100, Math.max(0, finalScore)),
      weight: 0.35, // 交互性能占总评分的 35%
      metrics: metricsList
    };
  }

  // 计算视觉稳定性评分
  private calculateVisualStabilityScore(
    webVitals: WebVitals
  ): ScoreBreakdown['visualStability'] {
    const metricsList = [
      {
        name: 'CLS (累积布局偏移)',
        value: webVitals.cls,
        score: this.calculateCLSScore(webVitals.cls),
        weight: 1.0
      }
    ];

    return {
      score: metricsList[0].score,
      weight: 0.10, // 视觉稳定性占总评分的 10%
      metrics: metricsList
    };
  }

  // LCP 评分计算
  // 良好: <= 2.5s (75-100分)
  // 需要改进: <= 4.0s (50-75分)
  // 较差: > 4.0s (0-50分)
  private calculateLCPScore(value: number): number {
    // 如果值为 0（还没收集到），返回中性评分
    if (value === 0) return this.DEFAULT_NEUTRAL_SCORE;
    
    const seconds = value / 1000;
    
    if (seconds <= 2.5) {
      return Math.round(75 + (2.5 - seconds) * 10); // 75-100
    } else if (seconds <= 4.0) {
      return Math.round(50 + (4.0 - seconds) * 16.67); // 50-75
    } else {
      return Math.round(Math.max(0, 50 - (seconds - 4.0) * 10)); // 0-50
    }
  }

  // FCP 评分计算
  // 良好: <= 1.8s (75-100分)
  // 需要改进: <= 3.0s (50-75分)
  // 较差: > 3.0s (0-50分)
  private calculateFCPScore(value: number): number {
    if (value === 0) return this.DEFAULT_NEUTRAL_SCORE;
    
    const seconds = value / 1000;
    
    if (seconds <= 1.8) {
      return Math.round(75 + (1.8 - seconds) * 13.89); // 75-100
    } else if (seconds <= 3.0) {
      return Math.round(50 + (3.0 - seconds) * 20.83); // 50-75
    } else {
      return Math.round(Math.max(0, 50 - (seconds - 3.0) * 10)); // 0-50
    }
  }

  // 白屏时间评分计算
  // 良好: <= 1.0s (75-100分)
  // 需要改进: <= 2.0s (50-75分)
  // 较差: > 2.0s (0-50分)
  private calculateWhiteScreenScore(value: number): number {
    if (value === 0) return this.DEFAULT_NEUTRAL_SCORE;
    
    const seconds = value / 1000;
    
    if (seconds <= 1.0) {
      return Math.round(75 + (1.0 - seconds) * 25); // 75-100
    } else if (seconds <= 2.0) {
      return Math.round(50 + (2.0 - seconds) * 25); // 50-75
    } else {
      return Math.round(Math.max(0, 50 - (seconds - 2.0) * 10)); // 0-50
    }
  }

  // TTFB 评分计算
  // 良好: <= 0.2s (75-100分)
  // 需要改进: <= 0.4s (50-75分)
  // 较差: > 0.4s (0-50分)
  private calculateTTFBScore(value: number): number {
    if (value === 0) return this.DEFAULT_NEUTRAL_SCORE;
    
    const seconds = value / 1000;
    
    if (seconds <= 0.2) {
      return Math.round(75 + (0.2 - seconds) * 125); // 75-100
    } else if (seconds <= 0.4) {
      return Math.round(50 + (0.4 - seconds) * 125); // 50-75
    } else {
      return Math.round(Math.max(0, 50 - (seconds - 0.4) * 50)); // 0-50
    }
  }

  // 页面加载时间评分计算
  // 良好: <= 3.0s (75-100分)
  // 需要改进: <= 5.0s (50-75分)
  // 较差: > 5.0s (0-50分)
  private calculatePageLoadScore(value: number): number {
    if (value === 0) return this.DEFAULT_NEUTRAL_SCORE;
    
    const seconds = value / 1000;
    
    if (seconds <= 3.0) {
      return Math.round(75 + (3.0 - seconds) * 8.33); // 75-100
    } else if (seconds <= 5.0) {
      return Math.round(50 + (5.0 - seconds) * 12.5); // 50-75
    } else {
      return Math.round(Math.max(0, 50 - (seconds - 5.0) * 5)); // 0-50
    }
  }

  // DOM解析时间评分计算
  // 良好: <= 2.0s (75-100分)
  // 需要改进: <= 4.0s (50-75分)
  // 较差: > 4.0s (0-50分)
  private calculateDOMReadyScore(value: number): number {
    if (value === 0) return this.DEFAULT_NEUTRAL_SCORE;
    
    const seconds = value / 1000;
    
    if (seconds <= 2.0) {
      return Math.round(75 + (2.0 - seconds) * 12.5); // 75-100
    } else if (seconds <= 4.0) {
      return Math.round(50 + (4.0 - seconds) * 12.5); // 50-75
    } else {
      return Math.round(Math.max(0, 50 - (seconds - 4.0) * 5)); // 0-50
    }
  }

  // FID 评分计算
  // 良好: <= 100ms (75-100分)
  // 需要改进: <= 300ms (50-75分)
  // 较差: > 300ms (0-50分)
  private calculateFIDScore(value: number): number {
    // 如果值为 0（用户还没交互），返回中性评分
    if (value === 0) return this.DEFAULT_NEUTRAL_SCORE;
    
    const ms = value;
    
    if (ms <= 100) {
      return Math.round(75 + (100 - ms) * 0.25); // 75-100
    } else if (ms <= 300) {
      return Math.round(50 + (300 - ms) * 0.125); // 50-75
    } else {
      return Math.round(Math.max(0, 50 - (ms - 300) * 0.1)); // 0-50
    }
  }

  // INP 评分计算
  // 良好: <= 200ms (75-100分)
  // 需要改进: <= 500ms (50-75分)
  // 较差: > 500ms (0-50分)
  private calculateINPScore(value: number): number {
    if (value === 0) return this.DEFAULT_NEUTRAL_SCORE;
    
    const ms = value;
    
    if (ms <= 200) {
      return Math.round(75 + (200 - ms) * 0.125); // 75-100
    } else if (ms <= 500) {
      return Math.round(50 + (500 - ms) * 0.0833); // 50-75
    } else {
      return Math.round(Math.max(0, 50 - (ms - 500) * 0.05)); // 0-50
    }
  }

  // TTI 评分计算
  // 良好: <= 3.8s (75-100分)
  // 需要改进: <= 7.3s (50-75分)
  // 较差: > 7.3s (0-50分)
  private calculateTTIScore(value: number): number {
    if (value === 0) return this.DEFAULT_NEUTRAL_SCORE;
    
    const seconds = value / 1000;
    
    if (seconds <= 3.8) {
      return Math.round(75 + (3.8 - seconds) * 6.58); // 75-100
    } else if (seconds <= 7.3) {
      return Math.round(50 + (7.3 - seconds) * 7.14); // 50-75
    } else {
      return Math.round(Math.max(0, 50 - (seconds - 7.3) * 3)); // 0-50
    }
  }

  // CLS 评分计算
  // 良好: <= 0.1 (75-100分)
  // 需要改进: <= 0.25 (50-75分)
  // 较差: > 0.25 (0-50分)
  private calculateCLSScore(value: number): number {
    // CLS 为 0 是完美的，返回 100 分
    if (value === 0) return 100;
    
    const cls = value;
    
    if (cls <= 0.1) {
      return Math.round(75 + (0.1 - cls) * 250); // 75-100
    } else if (cls <= 0.25) {
      return Math.round(50 + (0.25 - cls) * 166.67); // 50-75
    } else {
      return Math.round(Math.max(0, 50 - (cls - 0.25) * 100)); // 0-50
    }
  }

  // 根据分数获取状态
  public getScoreStatus(score: number): MetricStatus {
    if (score >= 90) {
      return 'good';
    } else if (score >= 50) {
      return 'needs-improvement';
    } else {
      return 'poor';
    }
  }

  // 根据指标值和类型获取状态（用于 UI 显示）
  public getMetricStatus(value: number, metricType: string): MetricStatus {
    // 定义各指标的阈值
    const thresholds: Record<string, { good: number; poor: number }> = {
      'lcp': { good: 2500, poor: 4000 },
      'fcp': { good: 1800, poor: 3000 },
      'whiteScreen': { good: 1000, poor: 2000 },
      'ttfb': { good: 200, poor: 400 },
      'pageLoad': { good: 3000, poor: 5000 },
      'domReady': { good: 2000, poor: 4000 },
      'fid': { good: 100, poor: 300 },
      'inp': { good: 200, poor: 500 },
      'cls': { good: 0.1, poor: 0.25 }
    };

    const threshold = thresholds[metricType];
    
    // 如果没有找到阈值或者值为 0（未收集到），返回中性状态
    if (!threshold || value === 0) {
      return 'needs-improvement';
    }

    // CLS 是反向指标
    if (metricType === 'cls') {
      if (value <= threshold.good) return 'good';
      if (value <= threshold.poor) return 'needs-improvement';
      return 'poor';
    }

    // 其他指标是正向指标（越小越好）
    if (value <= threshold.good) return 'good';
    if (value <= threshold.poor) return 'needs-improvement';
    return 'poor';
  }

  // 格式化时间显示（优化版）
  public formatTime(ms: number): string {
    // 处理 NaN 或无效值
    if (!ms || isNaN(ms) || ms < 0) return '0';
    
    // 小数部分处理
    if (ms < 100) {
      // 小于 100ms，保留一位小数（如果需要）
      if (ms % 1 === 0) return `${ms.toFixed(0)}`;
      return `${ms.toFixed(1)}`;
    } else if (ms < 1000) {
      // 100ms - 1s，整数显示
      return `${ms.toFixed(0)}`;
    } else if (ms < 10000) {
      // 1s - 10s，保留两位小数
      const seconds = ms / 1000;
      return `${seconds.toFixed(2)}`;
    } else if (ms < 60000) {
      // 10s - 1min，保留一位小数
      const seconds = ms / 1000;
      return `${seconds.toFixed(1)}`;
    } else {
      // 大于 1min，显示 分钟:秒
      const minutes = Math.floor(ms / 60000);
      const seconds = Math.floor((ms % 60000) / 1000);
      return `${minutes}:${seconds.toString().padStart(2, '0')}`;
    }
  }

  // 获取时间单位（优化版）
  public getTimeUnit(ms: number): string {
    if (!ms || isNaN(ms)) return 'ms';
    if (ms < 1000) return 'ms';
    if (ms < 60000) return 's';
    return 'min';
  }

  // 格式化 CLS 显示
  public formatCLS(cls: number): string {
    if (!cls || isNaN(cls) || cls < 0) return '0';
    if (cls === 0) return '0';
    if (cls < 0.001) return cls.toExponential(2);
    if (cls < 0.01) return cls.toFixed(4);
    if (cls < 0.1) return cls.toFixed(3);
    return cls.toFixed(2);
  }

  // 格式化文件大小（优化版）
  public formatFileSize(bytes: number): { value: string; unit: string } {
    // 处理 NaN 或无效值
    if (!bytes || isNaN(bytes) || bytes < 0) {
      return { value: '0', unit: 'B' };
    }
    
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    
    // 特殊处理小数值
    if (bytes < k) {
      return { value: bytes.toFixed(0), unit: 'B' };
    }
    
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    const safeIndex = Math.min(i, sizes.length - 1);
    const value = bytes / Math.pow(k, safeIndex);
    
    // 根据大小决定小数位数
    let formattedValue: string;
    if (value < 10) {
      formattedValue = value.toFixed(2);
    } else if (value < 100) {
      formattedValue = value.toFixed(1);
    } else {
      formattedValue = value.toFixed(0);
    }
    
    // 去掉末尾的 .0
    if (formattedValue.includes('.') && !formattedValue.includes('e')) {
      formattedValue = parseFloat(formattedValue).toString();
    }
    
    return {
      value: formattedValue,
      unit: sizes[safeIndex]
    };
  }

  // 格式化持续时间（更友好的显示）
  public formatDuration(ms: number): string {
    if (!ms || isNaN(ms) || ms < 0) return '0ms';
    
    if (ms < 1000) {
      return `${this.formatTime(ms)}ms`;
    } else if (ms < 60000) {
      return `${this.formatTime(ms)}s`;
    } else {
      const minutes = Math.floor(ms / 60000);
      const seconds = Math.floor((ms % 60000) / 1000);
      return `${minutes}m ${seconds}s`;
    }
  }
}

// 创建单例实例
export const scoreCalculator = new ScoreCalculator();
