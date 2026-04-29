import React from 'react';
import { ScoreBreakdown, MetricStatus } from '../types';
import '../styles/ScoreDisplay.css';

interface ScoreDisplayProps {
  scoreBreakdown: ScoreBreakdown | null;
  formatTime: (ms: number) => string;
  getTimeUnit: (ms: number) => string;
}

// 性能评分显示组件
export const ScoreDisplay: React.FC<ScoreDisplayProps> = ({
  scoreBreakdown,
  formatTime,
  getTimeUnit
}) => {
  if (!scoreBreakdown) {
    return (
      <div className="score-display score-display--loading">
        <div className="score-display__circle">
          <div className="score-display__loading-spinner" />
        </div>
        <p className="score-display__loading-text">正在收集性能数据...</p>
      </div>
    );
  }

  // 根据分数获取状态
  const getStatusFromScore = (score: number): MetricStatus => {
    if (score >= 90) return 'good';
    if (score >= 50) return 'needs-improvement';
    return 'poor';
  };

  // 获取状态颜色类
  const getStatusClass = (score: number): string => {
    const status = getStatusFromScore(score);
    switch (status) {
      case 'good':
        return 'score-display--good';
      case 'needs-improvement':
        return 'score-display--needs-improvement';
      case 'poor':
        return 'score-display--poor';
      default:
        return '';
    }
  };

  // 计算圆环进度
  const calculateProgress = (score: number): string => {
    const circumference = 2 * Math.PI * 80; // 半径 80
    const offset = circumference - (score / 100) * circumference;
    return `${offset}`;
  };

  // 获取状态文本
  const getStatusText = (score: number): string => {
    if (score >= 90) return '优秀';
    if (score >= 80) return '良好';
    if (score >= 50) return '需要改进';
    return '较差';
  };

  return (
    <div className={`score-display ${getStatusClass(scoreBreakdown.overall)}`}>
      {/* 主评分圆环 */}
      <div className="score-display__main-score">
        <div className="score-display__circle-container">
          <svg className="score-display__circle" viewBox="0 0 176 176">
            <circle
              className="score-display__circle-bg"
              cx="88"
              cy="88"
              r="80"
            />
            <circle
              className="score-display__circle-progress"
              cx="88"
              cy="88"
              r="80"
              strokeDasharray={2 * Math.PI * 80}
              strokeDashoffset={calculateProgress(scoreBreakdown.overall)}
            />
          </svg>
          <div className="score-display__center">
            <span className="score-display__score">{scoreBreakdown.overall}</span>
            <span className="score-display__max">/100</span>
          </div>
        </div>
        <p className="score-display__status">{getStatusText(scoreBreakdown.overall)}</p>
      </div>

      {/* 详细评分分解 */}
      <div className="score-display__breakdown">
        <h3 className="score-display__breakdown-title">评分详情</h3>
        
        <div className="score-display__categories">
          {/* 加载性能 */}
          <div className="score-display__category">
            <div className="score-display__category-header">
              <h4 className="score-display__category-name">加载性能</h4>
              <span className="score-display__category-weight">
                {Math.round(scoreBreakdown.loading.weight * 100)}%
              </span>
            </div>
            <div className="score-display__category-score">
              <div className="score-display__progress-bar">
                <div
                  className={`score-display__progress-fill ${getStatusClass(scoreBreakdown.loading.score)}`}
                  style={{ width: `${scoreBreakdown.loading.score}%` }}
                />
              </div>
              <span className="score-display__progress-score">
                {scoreBreakdown.loading.score}
              </span>
            </div>
            <div className="score-display__metrics">
              {scoreBreakdown.loading.metrics.map((metric, index) => (
                <div key={index} className="score-display__metric">
                  <span className="score-display__metric-name">{metric.name}</span>
                  <div className="score-display__metric-value">
                    <span className="score-display__metric-number">
                      {metric.value > 0 
                        ? `${formatTime(metric.value)} ${getTimeUnit(metric.value)}`
                        : 'N/A'
                      }
                    </span>
                    <span className={`score-display__metric-score ${getStatusClass(metric.score)}`}>
                      {metric.score}分
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 交互性能 */}
          <div className="score-display__category">
            <div className="score-display__category-header">
              <h4 className="score-display__category-name">交互性能</h4>
              <span className="score-display__category-weight">
                {Math.round(scoreBreakdown.interactivity.weight * 100)}%
              </span>
            </div>
            <div className="score-display__category-score">
              <div className="score-display__progress-bar">
                <div
                  className={`score-display__progress-fill ${getStatusClass(scoreBreakdown.interactivity.score)}`}
                  style={{ width: `${scoreBreakdown.interactivity.score}%` }}
                />
              </div>
              <span className="score-display__progress-score">
                {scoreBreakdown.interactivity.score}
              </span>
            </div>
            <div className="score-display__metrics">
              {scoreBreakdown.interactivity.metrics.map((metric, index) => (
                <div key={index} className="score-display__metric">
                  <span className="score-display__metric-name">{metric.name}</span>
                  <div className="score-display__metric-value">
                    <span className="score-display__metric-number">
                      {metric.value > 0 
                        ? `${formatTime(metric.value)} ${getTimeUnit(metric.value)}`
                        : 'N/A'
                      }
                    </span>
                    <span className={`score-display__metric-score ${getStatusClass(metric.score)}`}>
                      {metric.score}分
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 视觉稳定性 */}
          <div className="score-display__category">
            <div className="score-display__category-header">
              <h4 className="score-display__category-name">视觉稳定性</h4>
              <span className="score-display__category-weight">
                {Math.round(scoreBreakdown.visualStability.weight * 100)}%
              </span>
            </div>
            <div className="score-display__category-score">
              <div className="score-display__progress-bar">
                <div
                  className={`score-display__progress-fill ${getStatusClass(scoreBreakdown.visualStability.score)}`}
                  style={{ width: `${scoreBreakdown.visualStability.score}%` }}
                />
              </div>
              <span className="score-display__progress-score">
                {scoreBreakdown.visualStability.score}
              </span>
            </div>
            <div className="score-display__metrics">
              {scoreBreakdown.visualStability.metrics.map((metric, index) => (
                <div key={index} className="score-display__metric">
                  <span className="score-display__metric-name">{metric.name}</span>
                  <div className="score-display__metric-value">
                    <span className="score-display__metric-number">
                      {metric.value > 0 ? metric.value.toFixed(3) : 'N/A'}
                    </span>
                    <span className={`score-display__metric-score ${getStatusClass(metric.score)}`}>
                      {metric.score}分
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ScoreDisplay;
