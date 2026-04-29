import React from 'react';
import { PerformanceMetrics } from '../types';
import '../styles/LoadingTimeline.css';

interface LoadingTimelineProps {
  metrics: PerformanceMetrics;
  formatTime: (ms: number) => string;
  getTimeUnit: (ms: number) => string;
}

// 加载时间线组件
export const LoadingTimeline: React.FC<LoadingTimelineProps> = ({
  metrics,
  formatTime,
  getTimeUnit
}) => {
  // 时间线阶段定义
  const phases = [
    {
      name: '重定向',
      key: 'redirect',
      value: metrics.redirectTime,
      color: '#f59e0b',
      description: 'URL 重定向时间'
    },
    {
      name: 'DNS 查询',
      key: 'dns',
      value: metrics.dnsLookupTime,
      color: '#10b981',
      description: '域名解析时间'
    },
    {
      name: 'TCP 连接',
      key: 'tcp',
      value: metrics.tcpConnectionTime,
      color: '#3b82f6',
      description: 'TCP 三次握手时间'
    },
    {
      name: 'SSL 握手',
      key: 'ssl',
      value: metrics.sslHandshakeTime,
      color: '#8b5cf6',
      description: 'HTTPS 握手时间（仅 HTTPS）'
    },
    {
      name: '服务器响应',
      key: 'server',
      value: metrics.serverResponseTime,
      color: '#ec4899',
      description: '服务器处理请求并返回响应的时间'
    },
    {
      name: 'DOM 解析',
      key: 'dom',
      value: metrics.domParseTime,
      color: '#06b6d4',
      description: '解析 HTML 并构建 DOM 树的时间'
    },
    {
      name: '资源加载',
      key: 'resource',
      value: metrics.resourceLoadTime,
      color: '#f97316',
      description: '页面资源（CSS、JS、图片等）加载时间'
    }
  ];

  // 计算总时间（用于百分比计算）
  const totalTime = phases.reduce((sum, phase) => sum + Math.max(phase.value, 0), 0);

  // 检查是否有数据
  const hasData = totalTime > 0;

  // 获取阶段宽度百分比
  const getPhaseWidth = (value: number): number => {
    if (totalTime === 0) return 0;
    return Math.max((Math.max(value, 0) / totalTime) * 100, 2);
  };

  // 格式化阶段值显示
  const formatPhaseValue = (value: number): string => {
    if (value <= 0) return '0';
    return `${formatTime(value)} ${getTimeUnit(value)}`;
  };

  // 关键时间点
  const keyTimePoints = [
    {
      label: '首字节 (TTFB)',
      value: metrics.firstByteTime,
      icon: '📦'
    },
    {
      label: '白屏时间',
      value: metrics.whiteScreenTime,
      icon: '👁️'
    },
    {
      label: 'DOM 就绪',
      value: metrics.domReadyTime,
      icon: '📄'
    },
    {
      label: '页面完全加载',
      value: metrics.pageLoadTime,
      icon: '✅'
    }
  ];

  return (
    <div className="loading-timeline">
      <h3 className="loading-timeline__title">
        <svg className="loading-timeline__title-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
          <line x1="16" y1="2" x2="16" y2="6" />
          <line x1="8" y1="2" x2="8" y2="6" />
          <line x1="3" y1="10" x2="21" y2="10" />
        </svg>
        加载时间线
      </h3>

      {!hasData ? (
        <div className="loading-timeline__loading">
          <div className="loading-timeline__loading-spinner" />
          <p className="loading-timeline__loading-text">正在收集加载时间数据...</p>
        </div>
      ) : (
        <>
          {/* 时间线可视化条 */}
          <div className="loading-timeline__bar-container">
            <div className="loading-timeline__bar">
              {phases.map((phase, index) => {
                const width = getPhaseWidth(phase.value);
                return (
                  <div
                    key={phase.key}
                    className="loading-timeline__phase-bar"
                    style={{
                      width: `${width}%`,
                      backgroundColor: phase.color
                    }}
                    title={`${phase.name}: ${formatPhaseValue(phase.value)}`}
                  />
                );
              })}
            </div>
            
            {/* 图例 */}
            <div className="loading-timeline__legend">
              {phases.map((phase) => (
                <div
                  key={phase.key}
                  className="loading-timeline__legend-item"
                  title={phase.description}
                >
                  <span
                    className="loading-timeline__legend-color"
                    style={{ backgroundColor: phase.color }}
                  />
                  <span className="loading-timeline__legend-name">
                    {phase.name}
                  </span>
                  <span className="loading-timeline__legend-value">
                    {formatPhaseValue(phase.value)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* 阶段详情 */}
          <div className="loading-timeline__phases">
            <h4 className="loading-timeline__phases-title">各阶段详情</h4>
            <div className="loading-timeline__phase-list">
              {phases.map((phase) => (
                <div
                  key={phase.key}
                  className="loading-timeline__phase-item"
                >
                  <div className="loading-timeline__phase-header">
                    <span
                      className="loading-timeline__phase-indicator"
                      style={{ backgroundColor: phase.color }}
                    />
                    <span className="loading-timeline__phase-name">
                      {phase.name}
                    </span>
                    <span className="loading-timeline__phase-value">
                      {formatPhaseValue(phase.value)}
                    </span>
                  </div>
                  
                  <div className="loading-timeline__phase-description">
                    {phase.description}
                  </div>
                  
                  <div className="loading-timeline__phase-progress">
                    <div
                      className="loading-timeline__phase-progress-fill"
                      style={{
                        width: `${getPhaseWidth(phase.value)}%`,
                        backgroundColor: phase.color
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 关键时间点 */}
          <div className="loading-timeline__key-points">
            <h4 className="loading-timeline__key-points-title">关键时间点</h4>
            <div className="loading-timeline__key-points-list">
              {keyTimePoints.map((point, index) => (
                <div
                  key={index}
                  className="loading-timeline__key-point"
                >
                  <span className="loading-timeline__key-point-icon">
                    {point.icon}
                  </span>
                  <div className="loading-timeline__key-point-info">
                    <span className="loading-timeline__key-point-label">
                      {point.label}
                    </span>
                    <span className="loading-timeline__key-point-value">
                      {point.value > 0 
                        ? `${formatTime(point.value)} ${getTimeUnit(point.value)}`
                        : 'N/A'
                      }
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default LoadingTimeline;
