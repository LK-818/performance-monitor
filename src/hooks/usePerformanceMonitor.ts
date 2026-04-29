import { useState, useEffect, useCallback } from 'react';
import { PerformanceMetrics, WebVitals, ResourceMetrics, ScoreBreakdown, HistoryRecord } from '../types';
import { performanceMonitor } from '../utils/performanceMonitor';
import { scoreCalculator } from '../utils/scoreCalculator';
import { historyManager } from '../utils/historyManager';

// 自定义 Hook，用于管理性能监控状态
export function usePerformanceMonitor() {
  // 性能指标状态
  const [metrics, setMetrics] = useState<PerformanceMetrics>({
    whiteScreenTime: 0,
    firstByteTime: 0,
    domReadyTime: 0,
    pageLoadTime: 0,
    redirectTime: 0,
    dnsLookupTime: 0,
    tcpConnectionTime: 0,
    sslHandshakeTime: 0,
    serverResponseTime: 0,
    domParseTime: 0,
    resourceLoadTime: 0
  });

  // Web Vitals 指标状态
  const [webVitals, setWebVitals] = useState<WebVitals>({
    fcp: 0,
    lcp: 0,
    cls: 0,
    fid: 0,
    inp: 0,
    tti: 0
  });

  // 资源加载指标状态
  const [resources, setResources] = useState<ResourceMetrics[]>([]);

  // 性能评分状态
  const [scoreBreakdown, setScoreBreakdown] = useState<ScoreBreakdown | null>(null);

  // 历史记录状态
  const [historyRecords, setHistoryRecords] = useState<HistoryRecord[]>([]);

  // 加载状态
  const [isCollecting, setIsCollecting] = useState(true);

  // 初始化
  useEffect(() => {
    // 设置指标更新回调
    performanceMonitor.setOnMetricsUpdate(() => {
      updateMetrics();
    });

    // 初始收集指标
    performanceMonitor.collectAllMetrics();
    updateMetrics();

    // 加载历史记录
    const records = historyManager.getAllRecords();
    setHistoryRecords(records);

    // 页面加载完成后自动保存记录
    const saveRecordOnLoad = () => {
      setTimeout(() => {
        saveCurrentRecord();
        setIsCollecting(false);
      }, 1000);
    };

    if (document.readyState === 'complete') {
      saveRecordOnLoad();
    } else {
      window.addEventListener('load', saveRecordOnLoad);
      return () => {
        window.removeEventListener('load', saveRecordOnLoad);
        performanceMonitor.dispose();
      };
    }

    return () => {
      performanceMonitor.dispose();
    };
  }, []);

  // 更新指标
  const updateMetrics = useCallback(() => {
    const newMetrics = performanceMonitor.getPerformanceMetrics();
    const newWebVitals = performanceMonitor.getWebVitals();
    const newResources = performanceMonitor.getResources();

    setMetrics(newMetrics);
    setWebVitals(newWebVitals);
    setResources(newResources);

    // 计算评分
    if (newMetrics.pageLoadTime > 0 || newWebVitals.lcp > 0) {
      const newScoreBreakdown = scoreCalculator.calculateScoreBreakdown(newMetrics, newWebVitals);
      setScoreBreakdown(newScoreBreakdown);
    }
  }, []);

  // 手动触发指标收集
  const refreshMetrics = useCallback(() => {
    setIsCollecting(true);
    performanceMonitor.collectAllMetrics();
    updateMetrics();
    
    setTimeout(() => {
      setIsCollecting(false);
    }, 500);
  }, [updateMetrics]);

  // 保存当前记录
  const saveCurrentRecord = useCallback(() => {
    if (scoreBreakdown) {
      const record = historyManager.addRecord(
        metrics,
        webVitals,
        resources,
        scoreBreakdown.overall
      );
      
      // 更新历史记录状态
      setHistoryRecords(prev => [record, ...prev]);
    }
  }, [metrics, webVitals, resources, scoreBreakdown]);

  // 删除历史记录
  const deleteHistoryRecord = useCallback((id: string) => {
    historyManager.deleteRecord(id);
    setHistoryRecords(prev => prev.filter(record => record.id !== id));
  }, []);

  // 清空所有历史记录
  const clearAllHistory = useCallback(() => {
    historyManager.clearAllRecords();
    setHistoryRecords([]);
  }, []);

  // 按资源类型分组
  const getResourcesByType = useCallback(() => {
    const grouped: Record<string, ResourceMetrics[]> = {};
    
    for (const resource of resources) {
      if (!grouped[resource.type]) {
        grouped[resource.type] = [];
      }
      grouped[resource.type].push(resource);
    }
    
    return grouped;
  }, [resources]);

  // 获取资源统计
  const getResourceStats = useCallback(() => {
    const grouped = getResourcesByType();
    const stats: Record<string, { count: number; totalSize: number; totalDuration: number }> = {};
    
    for (const [type, typeResources] of Object.entries(grouped)) {
      stats[type] = {
        count: typeResources.length,
        totalSize: typeResources.reduce((sum, r) => sum + r.size, 0),
        totalDuration: typeResources.reduce((sum, r) => sum + r.duration, 0)
      };
    }
    
    return stats;
  }, [getResourcesByType]);

  return {
    // 状态
    metrics,
    webVitals,
    resources,
    scoreBreakdown,
    historyRecords,
    isCollecting,
    
    // 方法
    refreshMetrics,
    saveCurrentRecord,
    deleteHistoryRecord,
    clearAllHistory,
    getResourcesByType,
    getResourceStats,
    
    // 工具方法
    formatTime: scoreCalculator.formatTime.bind(scoreCalculator),
    getTimeUnit: scoreCalculator.getTimeUnit.bind(scoreCalculator),
    formatFileSize: scoreCalculator.formatFileSize.bind(scoreCalculator),
    getScoreStatus: scoreCalculator.getScoreStatus.bind(scoreCalculator),
    formatDate: historyManager.formatDate.bind(historyManager)
  };
}
