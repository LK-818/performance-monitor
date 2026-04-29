import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { PerformanceMetrics, WebVitals, ResourceMetrics, ScoreBreakdown, HistoryRecord } from '../types';
import { performanceMonitor } from '../utils/performanceMonitor';
import { scoreCalculator } from '../utils/scoreCalculator';
import { historyManager } from '../utils/historyManager';

// 防抖时间配置
const DEBOUNCE_DELAY = {
  METRICS_UPDATE: 100,
  REFRESH_COOLDOWN: 2000,
  SEARCH: 200
};

// 深度比较两个对象是否相等
const deepEqual = <T>(a: T, b: T): boolean => {
  if (a === b) return true;
  if (!a || !b) return false;
  if (typeof a !== 'object' || typeof b !== 'object') return false;
  
  const keysA = Object.keys(a) as Array<keyof T>;
  const keysB = Object.keys(b) as Array<keyof T>;
  
  if (keysA.length !== keysB.length) return false;
  
  for (const key of keysA) {
    const valA = a[key];
    const valB = b[key];
    
    if (valA === valB) continue;
    if (!valA || !valB) return false;
    
    if (typeof valA === 'object' && typeof valB === 'object') {
      if (!deepEqual(valA, valB)) return false;
    } else if (valA !== valB) {
      return false;
    }
  }
  
  return true;
};

// 自定义 Hook，用于管理性能监控状态
export function usePerformanceMonitor() {
  // 使用 ref 来保存最新的状态值，避免闭包问题
  const latestMetricsRef = useRef<PerformanceMetrics>({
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
  
  const latestWebVitalsRef = useRef<WebVitals>({
    fcp: 0,
    lcp: 0,
    cls: 0,
    fid: 0,
    inp: 0,
    tti: 0
  });
  
  const latestResourcesRef = useRef<ResourceMetrics[]>([]);
  const latestScoreBreakdownRef = useRef<ScoreBreakdown | null>(null);

  // 性能指标状态
  const [metrics, setMetrics] = useState<PerformanceMetrics>(latestMetricsRef.current);

  // Web Vitals 指标状态
  const [webVitals, setWebVitals] = useState<WebVitals>(latestWebVitalsRef.current);

  // 资源加载指标状态
  const [resources, setResources] = useState<ResourceMetrics[]>([]);

  // 性能评分状态
  const [scoreBreakdown, setScoreBreakdown] = useState<ScoreBreakdown | null>(null);

  // 历史记录状态
  const [historyRecords, setHistoryRecords] = useState<HistoryRecord[]>([]);

  // 加载状态
  const [isCollecting, setIsCollecting] = useState(true);

  // 是否已经保存过记录
  const hasSavedRecordRef = useRef(false);
  
  // 防抖 timer ref
  const updateMetricsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  
  // 刷新锁 - 防止重复刷新
  const isRefreshingRef = useRef(false);
  
  // 上次刷新时间 - 用于冷却时间
  const lastRefreshTimeRef = useRef(0);

  // 执行指标更新（实际的更新逻辑）
  const performMetricsUpdate = useCallback(() => {
    try {
      const newMetrics = performanceMonitor.getPerformanceMetrics();
      const newWebVitals = performanceMonitor.getWebVitals();
      const newResources = performanceMonitor.getResources();

      // 使用深度比较避免无意义的状态更新
      const metricsChanged = !deepEqual(latestMetricsRef.current, newMetrics);
      const webVitalsChanged = !deepEqual(latestWebVitalsRef.current, newWebVitals);
      
      // 比较资源数组
      let resourcesChanged = false;
      if (latestResourcesRef.current.length !== newResources.length) {
        resourcesChanged = true;
      } else if (newResources.length > 0 && latestResourcesRef.current.length > 0) {
        // 简单比较最后几个资源的名称和时间
        const lastOld = latestResourcesRef.current[latestResourcesRef.current.length - 1];
        const lastNew = newResources[newResources.length - 1];
        resourcesChanged = lastOld.name !== lastNew.name || lastOld.startTime !== lastNew.startTime;
      }

      // 更新 ref
      latestMetricsRef.current = newMetrics;
      latestWebVitalsRef.current = newWebVitals;
      latestResourcesRef.current = newResources;

      // 只在有变化时更新状态
      if (metricsChanged) {
        setMetrics(newMetrics);
      }
      if (webVitalsChanged) {
        setWebVitals(newWebVitals);
      }
      if (resourcesChanged) {
        setResources(newResources);
      }

      // 计算评分
      const hasValidLoadingMetrics = 
        newMetrics.pageLoadTime > 0 ||
        newMetrics.firstByteTime > 0 ||
        newWebVitals.lcp > 0 ||
        newWebVitals.fcp > 0;

      if (hasValidLoadingMetrics) {
        try {
          const newScoreBreakdown = scoreCalculator.calculateScoreBreakdown(newMetrics, newWebVitals);
          
          // 比较评分变化
          const scoreChanged = !latestScoreBreakdownRef.current || 
            latestScoreBreakdownRef.current.overall !== newScoreBreakdown.overall;
          
          if (scoreChanged) {
            latestScoreBreakdownRef.current = newScoreBreakdown;
            setScoreBreakdown(newScoreBreakdown);
          }
        } catch (error) {
          console.warn('Error calculating score breakdown:', error);
        }
      }
    } catch (error) {
      console.warn('Error performing metrics update:', error);
    }
  }, []);

  // 更新指标的内部函数（带防抖）
  const updateMetricsInternal = useCallback(() => {
    try {
      // 清除之前的 timer
      if (updateMetricsTimerRef.current) {
        clearTimeout(updateMetricsTimerRef.current);
      }
      
      // 设置新的防抖 timer
      updateMetricsTimerRef.current = setTimeout(() => {
        performMetricsUpdate();
      }, DEBOUNCE_DELAY.METRICS_UPDATE);
    } catch (error) {
      console.warn('Error in debounced update metrics:', error);
    }
  }, [performMetricsUpdate]);

  // 保存当前记录（使用 ref 获取最新值）
  const saveCurrentRecord = useCallback(() => {
    try {
      const currentMetrics = latestMetricsRef.current;
      const currentWebVitals = latestWebVitalsRef.current;
      const currentResources = latestResourcesRef.current;
      const currentScoreBreakdown = latestScoreBreakdownRef.current;

      // 检查是否有足够的数据保存
      const hasEnoughData = 
        currentMetrics.pageLoadTime > 0 ||
        currentMetrics.firstByteTime > 0 ||
        currentWebVitals.lcp > 0 ||
        currentWebVitals.fcp > 0;

      if (!hasEnoughData) {
        console.warn('Not enough performance data to save record');
        return;
      }

      // 计算当前评分（如果还没有）
      let score = currentScoreBreakdown?.overall;
      if (score === undefined || score === null) {
        try {
          score = scoreCalculator.calculateOverallScore(currentMetrics, currentWebVitals);
        } catch (error) {
          console.warn('Error calculating score for record:', error);
          score = 75; // 使用默认中性分数
        }
      }

      // 保存记录
      try {
        const record = historyManager.addRecord(
          currentMetrics,
          currentWebVitals,
          currentResources,
          score
        );
        
        // 更新历史记录状态
        setHistoryRecords(prev => {
          // 避免重复添加
          if (prev.some(r => r.id === record.id)) {
            return prev;
          }
          return [record, ...prev];
        });
        
        hasSavedRecordRef.current = true;
      } catch (error) {
        console.warn('Error saving record to history:', error);
      }
    } catch (error) {
      console.warn('Error in saveCurrentRecord:', error);
    }
  }, []);

  // 初始化
  useEffect(() => {
    let isMounted = true;
    
    const initialize = async () => {
      try {
        // 设置指标更新回调
        performanceMonitor.setOnMetricsUpdate(() => {
          if (isMounted) {
            updateMetricsInternal();
          }
        });

        // 初始收集指标
        performanceMonitor.collectAllMetrics();
        updateMetricsInternal();

        // 加载历史记录
        try {
          const records = historyManager.getAllRecords();
          if (isMounted) {
            setHistoryRecords(records);
          }
        } catch (error) {
          console.warn('Error loading history records:', error);
        }

        // 页面加载完成后自动保存记录
        const saveRecordOnLoad = () => {
          // 延迟保存，确保所有指标都已收集
          setTimeout(() => {
            if (isMounted && !hasSavedRecordRef.current) {
              updateMetricsInternal();
              saveCurrentRecord();
              if (isMounted) {
                setIsCollecting(false);
              }
            }
          }, 1500);
        };

        // 检查页面加载状态
        if (document.readyState === 'complete') {
          saveRecordOnLoad();
        } else {
          const handleLoad = () => {
            saveRecordOnLoad();
            window.removeEventListener('load', handleLoad);
          };
          window.addEventListener('load', handleLoad);
          
          return () => {
            window.removeEventListener('load', handleLoad);
            if (isMounted) {
              performanceMonitor.dispose();
              isMounted = false;
            }
          };
        }
      } catch (error) {
        console.warn('Error initializing performance monitor:', error);
        if (isMounted) {
          setIsCollecting(false);
        }
      }
    };

    initialize();

    return () => {
      isMounted = false;
      performanceMonitor.dispose();
    };
  }, [updateMetricsInternal, saveCurrentRecord]);

  // 手动触发指标收集（带刷新锁和冷却时间）
  const refreshMetrics = useCallback(() => {
    try {
      // 检查刷新锁
      if (isRefreshingRef.current) {
        console.log('Refresh already in progress, skipping');
        return;
      }
      
      // 检查冷却时间
      const now = Date.now();
      const timeSinceLastRefresh = now - lastRefreshTimeRef.current;
      if (timeSinceLastRefresh < DEBOUNCE_DELAY.REFRESH_COOLDOWN) {
        console.log(`Refresh cooldown active, remaining: ${DEBOUNCE_DELAY.REFRESH_COOLDOWN - timeSinceLastRefresh}ms`);
        return;
      }
      
      // 设置刷新锁
      isRefreshingRef.current = true;
      lastRefreshTimeRef.current = now;
      setIsCollecting(true);
      
      // 清除待处理的防抖更新
      if (updateMetricsTimerRef.current) {
        clearTimeout(updateMetricsTimerRef.current);
        updateMetricsTimerRef.current = null;
      }
      
      // 重新收集指标
      performanceMonitor.collectAllMetrics();
      
      // 立即执行更新（不使用防抖）
      performMetricsUpdate();
      
      // 延迟结束加载状态
      setTimeout(() => {
        setIsCollecting(false);
        isRefreshingRef.current = false;
      }, 500);
    } catch (error) {
      console.warn('Error refreshing metrics:', error);
      setIsCollecting(false);
      isRefreshingRef.current = false;
    }
  }, [performMetricsUpdate]);

  // 删除历史记录
  const deleteHistoryRecord = useCallback((id: string) => {
    try {
      historyManager.deleteRecord(id);
      setHistoryRecords(prev => prev.filter(record => record.id !== id));
    } catch (error) {
      console.warn('Error deleting history record:', error);
    }
  }, []);

  // 清空所有历史记录
  const clearAllHistory = useCallback(() => {
    try {
      historyManager.clearAllRecords();
      setHistoryRecords([]);
    } catch (error) {
      console.warn('Error clearing history:', error);
    }
  }, []);

  // 按资源类型分组
  const getResourcesByType = useCallback(() => {
    try {
      const currentResources = latestResourcesRef.current;
      const grouped: Record<string, ResourceMetrics[]> = {};
      
      for (const resource of currentResources) {
        if (!grouped[resource.type]) {
          grouped[resource.type] = [];
        }
        grouped[resource.type].push(resource);
      }
      
      return grouped;
    } catch (error) {
      console.warn('Error grouping resources by type:', error);
      return {};
    }
  }, []);

  // 获取资源统计
  const getResourceStats = useCallback(() => {
    try {
      const grouped = getResourcesByType();
      const stats: Record<string, { count: number; totalSize: number; totalDuration: number }> = {};
      
      for (const [type, typeResources] of Object.entries(grouped)) {
        stats[type] = {
          count: typeResources.length,
          totalSize: typeResources.reduce((sum, r) => sum + (r.size || 0), 0),
          totalDuration: typeResources.reduce((sum, r) => sum + (r.duration || 0), 0)
        };
      }
      
      return stats;
    } catch (error) {
      console.warn('Error getting resource stats:', error);
      return {};
    }
  }, [getResourcesByType]);

  // 使用 useMemo 确保这些函数引用稳定
  const formatTime = useMemo(() => scoreCalculator.formatTime.bind(scoreCalculator), []);
  const getTimeUnit = useMemo(() => scoreCalculator.getTimeUnit.bind(scoreCalculator), []);
  const formatFileSize = useMemo(() => scoreCalculator.formatFileSize.bind(scoreCalculator), []);
  const getScoreStatus = useMemo(() => scoreCalculator.getScoreStatus.bind(scoreCalculator), []);
  const formatDate = useMemo(() => historyManager.formatDate.bind(historyManager), []);
  const formatCLS = useMemo(() => scoreCalculator.formatCLS.bind(scoreCalculator), []);
  const formatDuration = useMemo(() => scoreCalculator.formatDuration.bind(scoreCalculator), []);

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
    formatTime,
    getTimeUnit,
    formatFileSize,
    getScoreStatus,
    formatDate,
    formatCLS,
    formatDuration,
    
    // 新增：获取指标状态的方法
    getMetricStatus: scoreCalculator.getMetricStatus.bind(scoreCalculator)
  };
}
