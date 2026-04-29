import React from 'react';
import { MetricCardProps, MetricStatus } from '../types';
import '../styles/MetricCard.css';

// 指标卡片组件
export const MetricCard: React.FC<MetricCardProps> = ({
  title,
  value,
  unit,
  status,
  description,
  trend,
  trendValue
}) => {
  // 获取状态颜色类
  const getStatusClass = (status: MetricStatus): string => {
    switch (status) {
      case 'good':
        return 'metric-card--good';
      case 'needs-improvement':
        return 'metric-card--needs-improvement';
      case 'poor':
        return 'metric-card--poor';
      default:
        return '';
    }
  };

  // 获取趋势图标
  const getTrendIcon = (trend: 'up' | 'down' | 'stable' | undefined): React.ReactNode => {
    if (!trend) return null;
    
    switch (trend) {
      case 'up':
        return (
          <svg className="metric-card__trend-icon metric-card__trend-icon--up" viewBox="0 0 24 24">
            <path d="M7 14l5-5 5 5z" fill="currentColor" />
          </svg>
        );
      case 'down':
        return (
          <svg className="metric-card__trend-icon metric-card__trend-icon--down" viewBox="0 0 24 24">
            <path d="M7 10l5 5 5-5z" fill="currentColor" />
          </svg>
        );
      case 'stable':
        return (
          <svg className="metric-card__trend-icon metric-card__trend-icon--stable" viewBox="0 0 24 24">
            <path d="M5 12h14" stroke="currentColor" strokeWidth="2" />
          </svg>
        );
      default:
        return null;
    }
  };

  return (
    <div className={`metric-card ${getStatusClass(status)}`}>
      <div className="metric-card__header">
        <h3 className="metric-card__title">{title}</h3>
        <div className="metric-card__status-dot" />
      </div>
      
      <div className="metric-card__value-container">
        <span className="metric-card__value">{value}</span>
        <span className="metric-card__unit">{unit}</span>
      </div>
      
      <p className="metric-card__description">{description}</p>
      
      {trend && trendValue && (
        <div className="metric-card__trend">
          {getTrendIcon(trend)}
          <span className={`metric-card__trend-value metric-card__trend-value--${trend}`}>
            {trendValue}
          </span>
        </div>
      )}
    </div>
  );
};

export default MetricCard;
