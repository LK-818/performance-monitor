import React, { useState, useMemo } from 'react';
import { usePerformanceMonitor } from '../hooks/usePerformanceMonitor';
import { MetricCard } from './MetricCard';
import { ScoreDisplay } from './ScoreDisplay';
import { ResourceTable } from './ResourceTable';
import { HistoryList } from './HistoryList';
import { LoadingTimeline } from './LoadingTimeline';
import { MetricStatus } from '../types';
import '../styles/App.css';

// 格式化 CLS 显示
const formatCLS = (cls: number): string => {
  if (cls === 0) return '0';
  if (cls < 0.001) return cls.toExponential(2);
  return cls.toFixed(3);
};

// 主应用组件
function App() {
  // 使用自定义 Hook
  const {
    metrics,
    webVitals,
    resources,
    scoreBreakdown,
    historyRecords,
    isCollecting,
    refreshMetrics,
    saveCurrentRecord,
    deleteHistoryRecord,
    clearAllHistory,
    formatTime,
    getTimeUnit,
    formatFileSize,
    getScoreStatus,
    formatDate,
    getMetricStatus,
    getResourceStats
  } = usePerformanceMonitor();

  // 当前激活的标签页
  const [activeTab, setActiveTab] = useState<'overview' | 'timeline' | 'resources' | 'history'>('overview');

  // 计算资源统计（使用 hook 中的方法）
  const resourceStats = useMemo(() => {
    return getResourceStats();
  }, [getResourceStats]);

  // 计算总资源大小
  const totalResourceSize = useMemo(() => {
    return resources.reduce((sum, r) => sum + (r.size || 0), 0);
  }, [resources]);

  // 计算总传输大小
  const totalTransferSize = useMemo(() => {
    return resources.reduce((sum, r) => sum + (r.transferSize || 0), 0);
  }, [resources]);

  // 标签页配置
  const tabs = [
    {
      id: 'overview' as const,
      label: '概览',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="3" width="7" height="7" />
          <rect x="14" y="3" width="7" height="7" />
          <rect x="14" y="14" width="7" height="7" />
          <rect x="3" y="14" width="7" height="7" />
        </svg>
      )
    },
    {
      id: 'timeline' as const,
      label: '加载时间线',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="10" />
          <polyline points="12,6 12,12 16,14" />
        </svg>
      )
    },
    {
      id: 'resources' as const,
      label: '资源分析',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14,2 14,8 20,8" />
          <line x1="16" y1="13" x2="8" y2="13" />
          <line x1="16" y1="17" x2="8" y2="17" />
          <polyline points="10,9 9,9 8,9" />
        </svg>
      )
    },
    {
      id: 'history' as const,
      label: '历史记录',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="10" />
          <polyline points="12,6 12,12 16,14" />
        </svg>
      )
    }
  ];

  return (
    <div className="app">
      {/* 头部 */}
      <header className="app-header">
        <div className="app-header__left">
          <div className="app-logo">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
              <polyline points="3.27,6.96 12,12.01 20.73,6.96" />
              <line x1="12" y1="22.08" x2="12" y2="12" />
            </svg>
          </div>
          <div className="app-header__title-wrapper">
            <h1 className="app-header__title">性能监控面板</h1>
            <p className="app-header__subtitle">
              实时监控页面性能指标 · Web Vitals · 资源加载分析
            </p>
          </div>
        </div>

        <div className="app-header__actions">
          <button
            className={`app-header__btn ${isCollecting ? 'app-header__btn--loading' : ''}`}
            onClick={refreshMetrics}
            disabled={isCollecting}
          >
            <svg className="app-header__btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="23,4 23,10 17,10" />
              <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
            </svg>
            刷新数据
          </button>
          
          <button
            className="app-header__btn app-header__btn--primary"
            onClick={saveCurrentRecord}
          >
            <svg className="app-header__btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
              <polyline points="17,21 17,13 7,13 7,21" />
              <polyline points="7,3 7,8 15,8" />
            </svg>
            保存记录
          </button>
        </div>
      </header>

      {/* 标签页导航 */}
      <nav className="app-tabs">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            className={`app-tabs__item ${activeTab === tab.id ? 'app-tabs__item--active' : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </nav>

      {/* 主内容区 */}
      <main className="app-content">
        {/* 概览标签页 */}
        {activeTab === 'overview' && (
          <div className="tab-content tab-content--overview">
            {/* 评分显示 */}
            <section className="section section--score">
              <ScoreDisplay
                scoreBreakdown={scoreBreakdown}
                formatTime={formatTime}
                getTimeUnit={getTimeUnit}
              />
            </section>

            {/* Web Vitals 核心指标 */}
            <section className="section">
              <h2 className="section-title">
                <svg className="section-title-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12,6 12,12 16,14" />
                </svg>
                Web Vitals 核心指标
              </h2>
              
              <div className="metrics-grid">
                <MetricCard
                  title="LCP (最大内容绘制)"
                  value={formatTime(webVitals.lcp)}
                  unit={getTimeUnit(webVitals.lcp)}
                  status={getMetricStatus(webVitals.lcp, 'lcp')}
                  description="页面视口中最大元素的渲染时间，衡量加载性能"
                />
                
                <MetricCard
                  title="FCP (首次内容绘制)"
                  value={formatTime(webVitals.fcp)}
                  unit={getTimeUnit(webVitals.fcp)}
                  status={getMetricStatus(webVitals.fcp, 'fcp')}
                  description="浏览器首次绘制 DOM 内容的时间，衡量感知加载速度"
                />
                
                <MetricCard
                  title="CLS (累积布局偏移)"
                  value={formatCLS(webVitals.cls)}
                  unit=""
                  status={getMetricStatus(webVitals.cls, 'cls')}
                  description="页面元素意外偏移的总量，衡量视觉稳定性"
                />
                
                <MetricCard
                  title="FID (首次输入延迟)"
                  value={formatTime(webVitals.fid)}
                  unit={getTimeUnit(webVitals.fid)}
                  status={getMetricStatus(webVitals.fid, 'fid')}
                  description="用户首次与页面交互到浏览器响应的时间"
                />
                
                <MetricCard
                  title="白屏时间"
                  value={formatTime(metrics.whiteScreenTime)}
                  unit={getTimeUnit(metrics.whiteScreenTime)}
                  status={getMetricStatus(metrics.whiteScreenTime, 'whiteScreen')}
                  description="从导航开始到页面开始显示内容的时间"
                />
                
                <MetricCard
                  title="页面加载时间"
                  value={formatTime(metrics.pageLoadTime)}
                  unit={getTimeUnit(metrics.pageLoadTime)}
                  status={getMetricStatus(metrics.pageLoadTime, 'pageLoad')}
                  description="页面完全加载完成的总时间"
                />
              </div>
            </section>

            {/* 资源统计 */}
            <section className="section">
              <h2 className="section-title">
                <svg className="section-title-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                  <line x1="3" y1="9" x2="21" y2="9" />
                  <line x1="9" y1="21" x2="9" y2="9" />
                </svg>
                资源统计
              </h2>
              
              <div className="resource-stats">
                <div className="resource-stat">
                  <span className="resource-stat__label">总资源数</span>
                  <span className="resource-stat__value">{resources.length}</span>
                </div>
                <div className="resource-stat">
                  <span className="resource-stat__label">总大小</span>
                  <span className="resource-stat__value">
                    {formatFileSize(totalResourceSize).value} {formatFileSize(totalResourceSize).unit}
                  </span>
                </div>
                <div className="resource-stat">
                  <span className="resource-stat__label">传输大小</span>
                  <span className="resource-stat__value">
                    {formatFileSize(totalTransferSize).value} {formatFileSize(totalTransferSize).unit}
                  </span>
                </div>
                <div className="resource-stat">
                  <span className="resource-stat__label">首字节时间</span>
                  <span className="resource-stat__value">
                    {formatTime(metrics.firstByteTime)} {getTimeUnit(metrics.firstByteTime)}
                  </span>
                </div>
              </div>

              {/* 按类型统计（如果有数据） */}
              {Object.keys(resourceStats).length > 0 && (
                <div className="resource-stats resource-stats--by-type">
                  <h3 className="resource-stats__subtitle">按类型统计</h3>
                  <div className="resource-stats__grid">
                    {Object.entries(resourceStats).map(([type, stats]) => (
                      <div key={type} className="resource-stat resource-stat--type">
                        <span className="resource-stat__label resource-stat__label--type">{type}</span>
                        <div className="resource-stat__details">
                          <span className="resource-stat__detail">
                            {stats.count} 个文件
                          </span>
                          <span className="resource-stat__detail">
                            {formatFileSize(stats.totalSize).value} {formatFileSize(stats.totalSize).unit}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          </div>
        )}

        {/* 时间线标签页 */}
        {activeTab === 'timeline' && (
          <div className="tab-content tab-content--timeline">
            <LoadingTimeline
              metrics={metrics}
              formatTime={formatTime}
              getTimeUnit={getTimeUnit}
            />
          </div>
        )}

        {/* 资源分析标签页 */}
        {activeTab === 'resources' && (
          <div className="tab-content tab-content--resources">
            <ResourceTable
              resources={resources}
              formatTime={formatTime}
              getTimeUnit={getTimeUnit}
              formatFileSize={formatFileSize}
            />
          </div>
        )}

        {/* 历史记录标签页 */}
        {activeTab === 'history' && (
          <div className="tab-content tab-content--history">
            <HistoryList
              records={historyRecords}
              onDelete={deleteHistoryRecord}
              onClearAll={clearAllHistory}
              formatDate={formatDate}
              formatTime={formatTime}
              getTimeUnit={getTimeUnit}
            />
          </div>
        )}
      </main>

      {/* 页脚 */}
      <footer className="app-footer">
        <p className="app-footer__text">
          基于浏览器 Performance API 收集数据 · 支持 Web Vitals 核心指标
        </p>
        <p className="app-footer__version">
          React 19 + TypeScript
        </p>
      </footer>
    </div>
  );
}

export default App;
