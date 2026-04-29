import { PerformanceMetrics, WebVitals, ScoreBreakdown, MetricStatus } from '../types';

// 性能评分计算器
export class ScoreCalculator {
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

    // 计算综合评分 (加权平均)
    const overallScore = Math.round(
      loadingScore.score * loadingScore.weight +
      interactivityScore.score * interactivityScore.weight +
      visualStabilityScore.score * visualStabilityScore.weight
    );

    return {
      overall: Math.min(100, Math.max(0, overallScore)),
      loading: loadingScore,
      interactivity: interactivityScore,
      visualStability: visualStabilityScore
    };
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

    // 计算加权平均
    let totalScore = 0;
    let totalWeight = 0;

    for (const metric of metricsList) {
      if (metric.value > 0) {
        totalScore += metric.score * metric.weight;
        totalWeight += metric.weight;
      }
    }

    const finalScore = totalWeight > 0 ? Math.round(totalScore / totalWeight) : 0;

    return {
      score: finalScore,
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

    // 计算加权平均
    let totalScore = 0;
    let totalWeight = 0;

    for (const metric of metricsList) {
      if (metric.value > 0) {
        totalScore += metric.score * metric.weight;
        totalWeight += metric.weight;
      }
    }

    const finalScore = totalWeight > 0 ? Math.round(totalScore / totalWeight) : 0;

    return {
      score: finalScore,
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
    if (value === 0) return 0;
    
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
    if (value === 0) return 0;
    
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
    if (value === 0) return 0;
    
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
    if (value === 0) return 0;
    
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
    if (value === 0) return 0;
    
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
    if (value === 0) return 0;
    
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
    if (value === 0) return 0;
    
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
    if (value === 0) return 0;
    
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
    if (value === 0) return 0;
    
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
    if (value === 0) return 100; // CLS 为 0 是完美的
    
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

  // 格式化时间显示
  public formatTime(ms: number): string {
    if (ms === 0) return '0';
    if (ms < 1000) {
      return `${ms.toFixed(0)}`;
    }
    return `${(ms / 1000).toFixed(2)}`;
  }

  // 获取时间单位
  public getTimeUnit(ms: number): string {
    return ms < 1000 ? 'ms' : 's';
  }

  // 格式化文件大小
  public formatFileSize(bytes: number): { value: string; unit: string } {
    if (bytes === 0) {
      return { value: '0', unit: 'B' };
    }
    
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return {
      value: parseFloat((bytes / Math.pow(k, i)).toFixed(2)).toString(),
      unit: sizes[i]
    };
  }
}

// 创建单例实例
export const scoreCalculator = new ScoreCalculator();
