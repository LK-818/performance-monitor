import { HistoryRecord, PerformanceMetrics, WebVitals, ResourceMetrics } from '../types';

// 类型守卫，验证是否为有效的 HistoryRecord
function isValidHistoryRecord(record: unknown): record is HistoryRecord {
  if (!record || typeof record !== 'object') return false;
  
  const r = record as Record<string, unknown>;
  
  // 检查必填字段
  if (typeof r.id !== 'string') return false;
  if (typeof r.timestamp !== 'number' || isNaN(r.timestamp)) return false;
  if (typeof r.performanceScore !== 'number' || isNaN(r.performanceScore)) return false;
  if (typeof r.url !== 'string') return false;
  if (typeof r.userAgent !== 'string') return false;
  
  // 检查 metrics
  if (!r.metrics || typeof r.metrics !== 'object') return false;
  
  // 检查 webVitals
  if (!r.webVitals || typeof r.webVitals !== 'object') return false;
  
  // 检查 resources
  if (!Array.isArray(r.resources)) return false;
  
  return true;
}

// 检查 localStorage 是否可用
function isLocalStorageAvailable(): boolean {
  try {
    const testKey = '__storage_test__';
    localStorage.setItem(testKey, testKey);
    localStorage.removeItem(testKey);
    return true;
  } catch (e) {
    return false;
  }
}

// 历史记录管理器，使用 localStorage 进行持久化存储
export class HistoryManager {
  private readonly STORAGE_KEY = 'performance_monitor_history';
  private readonly MAX_RECORDS = 50; // 最多存储 50 条历史记录
  private records: HistoryRecord[] = [];
  private readonly storageAvailable: boolean;

  constructor() {
    this.storageAvailable = isLocalStorageAvailable();
    this.loadRecords();
  }

  // 从 localStorage 加载记录
  private loadRecords(): void {
    if (!this.storageAvailable) {
      console.warn('localStorage is not available, history records will not be persisted');
      this.records = [];
      return;
    }

    try {
      const data = localStorage.getItem(this.STORAGE_KEY);
      if (!data) {
        this.records = [];
        return;
      }

      const parsed = JSON.parse(data) as unknown;
      
      // 验证是否为数组
      if (!Array.isArray(parsed)) {
        console.warn('Invalid history records format, expected array');
        this.records = [];
        return;
      }

      // 验证并过滤无效记录
      const validRecords: HistoryRecord[] = [];
      for (const item of parsed) {
        if (isValidHistoryRecord(item)) {
          // 确保时间戳是有效的
          if (item.timestamp > 0 && !isNaN(item.timestamp)) {
            validRecords.push(item);
          }
        }
      }

      // 按时间排序（最新的在前）
      validRecords.sort((a, b) => b.timestamp - a.timestamp);

      this.records = validRecords.slice(0, this.MAX_RECORDS);
    } catch (error) {
      console.warn('Failed to load history records:', error);
      this.records = [];
    }
  }

  // 保存记录到 localStorage
  private saveRecords(): void {
    if (!this.storageAvailable) {
      return;
    }

    try {
      const jsonString = JSON.stringify(this.records);
      localStorage.setItem(this.STORAGE_KEY, jsonString);
    } catch (error) {
      console.warn('Failed to save history records:', error);
      // 检查是否是存储空间不足的错误
      if (error instanceof DOMException && (
        error.name === 'QuotaExceededError' ||
        error.name === 'NS_ERROR_DOM_QUOTA_REACHED'
      )) {
        // 尝试减少记录数量
        if (this.records.length > 10) {
          this.records = this.records.slice(0, Math.floor(this.records.length / 2));
          this.saveRecords();
        }
      }
    }
  }

  // 生成唯一 ID
  private generateId(): string {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substring(2, 10);
    return `${timestamp}-${random}`;
  }

  // 添加新记录
  public addRecord(
    metrics: PerformanceMetrics,
    webVitals: WebVitals,
    resources: ResourceMetrics[],
    performanceScore: number
  ): HistoryRecord {
    // 验证输入参数
    const validMetrics = this.validateMetrics(metrics);
    const validWebVitals = this.validateWebVitals(webVitals);
    const validResources = Array.isArray(resources) ? resources.slice(0, 100) : [];
    const validScore = typeof performanceScore === 'number' && !isNaN(performanceScore)
      ? Math.min(100, Math.max(0, performanceScore))
      : 75; // 默认中性分数

    const record: HistoryRecord = {
      id: this.generateId(),
      timestamp: Date.now(),
      metrics: validMetrics,
      webVitals: validWebVitals,
      resources: validResources,
      performanceScore: validScore,
      url: this.getSafeUrl(),
      userAgent: this.getSafeUserAgent()
    };

    // 添加到数组开头
    this.records.unshift(record);

    // 限制最大记录数
    if (this.records.length > this.MAX_RECORDS) {
      this.records = this.records.slice(0, this.MAX_RECORDS);
    }

    // 保存到 localStorage
    this.saveRecords();

    return record;
  }

  // 验证 metrics
  private validateMetrics(metrics: PerformanceMetrics | undefined | null): PerformanceMetrics {
    const defaultMetrics: PerformanceMetrics = {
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
    };

    if (!metrics || typeof metrics !== 'object') {
      return defaultMetrics;
    }

    return {
      whiteScreenTime: this.safeNumber(metrics.whiteScreenTime),
      firstByteTime: this.safeNumber(metrics.firstByteTime),
      domReadyTime: this.safeNumber(metrics.domReadyTime),
      pageLoadTime: this.safeNumber(metrics.pageLoadTime),
      redirectTime: this.safeNumber(metrics.redirectTime),
      dnsLookupTime: this.safeNumber(metrics.dnsLookupTime),
      tcpConnectionTime: this.safeNumber(metrics.tcpConnectionTime),
      sslHandshakeTime: this.safeNumber(metrics.sslHandshakeTime),
      serverResponseTime: this.safeNumber(metrics.serverResponseTime),
      domParseTime: this.safeNumber(metrics.domParseTime),
      resourceLoadTime: this.safeNumber(metrics.resourceLoadTime)
    };
  }

  // 验证 webVitals
  private validateWebVitals(webVitals: WebVitals | undefined | null): WebVitals {
    const defaultWebVitals: WebVitals = {
      fcp: 0,
      lcp: 0,
      cls: 0,
      fid: 0,
      inp: 0,
      tti: 0
    };

    if (!webVitals || typeof webVitals !== 'object') {
      return defaultWebVitals;
    }

    return {
      fcp: this.safeNumber(webVitals.fcp),
      lcp: this.safeNumber(webVitals.lcp),
      cls: this.safeNumber(webVitals.cls),
      fid: this.safeNumber(webVitals.fid),
      inp: this.safeNumber(webVitals.inp),
      tti: this.safeNumber(webVitals.tti)
    };
  }

  // 安全的数字转换
  private safeNumber(value: unknown): number {
    if (typeof value === 'number' && !isNaN(value) && isFinite(value)) {
      return Math.max(0, value);
    }
    return 0;
  }

  // 获取安全的 URL
  private getSafeUrl(): string {
    try {
      return window.location.href || '';
    } catch {
      return '';
    }
  }

  // 获取安全的 UserAgent
  private getSafeUserAgent(): string {
    try {
      return navigator.userAgent || '';
    } catch {
      return '';
    }
  }

  // 获取所有记录
  public getAllRecords(): HistoryRecord[] {
    return [...this.records];
  }

  // 获取最新的记录
  public getLatestRecord(): HistoryRecord | null {
    return this.records[0] || null;
  }

  // 根据 ID 获取记录
  public getRecordById(id: string): HistoryRecord | undefined {
    if (typeof id !== 'string' || !id) {
      return undefined;
    }
    return this.records.find(record => record.id === id);
  }

  // 获取时间范围内的记录
  public getRecordsByTimeRange(
    startTime: number,
    endTime: number
  ): HistoryRecord[] {
    const safeStartTime = this.safeNumber(startTime);
    const safeEndTime = this.safeNumber(endTime);
    
    if (safeStartTime > safeEndTime) {
      return [];
    }

    return this.records.filter(
      record => record.timestamp >= safeStartTime && record.timestamp <= safeEndTime
    );
  }

  // 获取最近 N 条记录
  public getRecentRecords(count: number): HistoryRecord[] {
    const safeCount = Math.max(0, Math.min(this.MAX_RECORDS, this.safeNumber(count)));
    return this.records.slice(0, safeCount);
  }

  // 删除指定 ID 的记录
  public deleteRecord(id: string): boolean {
    if (typeof id !== 'string' || !id) {
      return false;
    }

    const index = this.records.findIndex(record => record.id === id);
    if (index !== -1) {
      this.records.splice(index, 1);
      this.saveRecords();
      return true;
    }
    return false;
  }

  // 清空所有记录
  public clearAllRecords(): void {
    this.records = [];
    this.saveRecords();
  }

  // 导出记录
  public exportRecords(): string {
    try {
      return JSON.stringify(this.records, null, 2);
    } catch (error) {
      console.warn('Failed to export records:', error);
      return '[]';
    }
  }

  // 导入记录
  public importRecords(jsonString: string): boolean {
    if (typeof jsonString !== 'string' || !jsonString) {
      return false;
    }

    try {
      const importedRecords: unknown = JSON.parse(jsonString);
      
      // 验证导入的数据格式
      if (!Array.isArray(importedRecords)) {
        return false;
      }

      // 验证并过滤无效记录
      const validNewRecords: HistoryRecord[] = [];
      for (const item of importedRecords) {
        if (isValidHistoryRecord(item)) {
          validNewRecords.push(item);
        }
      }

      // 合并记录，避免重复
      const existingIds = new Set(this.records.map(r => r.id));
      const uniqueNewRecords = validNewRecords.filter(r => !existingIds.has(r.id));
      
      this.records = [...this.records, ...uniqueNewRecords];
      
      // 按时间排序
      this.records.sort((a, b) => b.timestamp - a.timestamp);
      
      // 限制最大记录数
      if (this.records.length > this.MAX_RECORDS) {
        this.records = this.records.slice(0, this.MAX_RECORDS);
      }
      
      this.saveRecords();
      return true;
    } catch (error) {
      console.warn('Failed to import records:', error);
      return false;
    }
  }

  // 获取记录统计信息
  public getStatistics(): {
    totalRecords: number;
    averageScore: number;
    bestScore: number;
    worstScore: number;
    oldestRecord: Date | null;
    newestRecord: Date | null;
  } {
    if (this.records.length === 0) {
      return {
        totalRecords: 0,
        averageScore: 0,
        bestScore: 0,
        worstScore: 0,
        oldestRecord: null,
        newestRecord: null
      };
    }

    // 过滤有效分数
    const validScores = this.records
      .map(r => r.performanceScore)
      .filter(s => typeof s === 'number' && !isNaN(s) && s >= 0 && s <= 100);

    // 过滤有效时间戳
    const validTimestamps = this.records
      .map(r => r.timestamp)
      .filter(t => typeof t === 'number' && !isNaN(t) && t > 0);

    if (validScores.length === 0) {
      return {
        totalRecords: this.records.length,
        averageScore: 0,
        bestScore: 0,
        worstScore: 0,
        oldestRecord: null,
        newestRecord: null
      };
    }

    const sum = validScores.reduce((a, b) => a + b, 0);
    const averageScore = Math.round(sum / validScores.length);
    const bestScore = Math.max(...validScores);
    const worstScore = Math.min(...validScores);

    let oldestRecord: Date | null = null;
    let newestRecord: Date | null = null;

    if (validTimestamps.length > 0) {
      oldestRecord = new Date(Math.min(...validTimestamps));
      newestRecord = new Date(Math.max(...validTimestamps));
    }

    return {
      totalRecords: this.records.length,
      averageScore,
      bestScore,
      worstScore,
      oldestRecord,
      newestRecord
    };
  }

  // 格式化日期
  public formatDate(timestamp: number): string {
    const safeTimestamp = this.safeNumber(timestamp);
    
    if (safeTimestamp === 0) {
      return '未知时间';
    }

    try {
      const date = new Date(safeTimestamp);
      const now = new Date();
      const diff = now.getTime() - safeTimestamp;

      // 检查日期是否有效
      if (isNaN(date.getTime())) {
        return '无效时间';
      }

      // 1分钟内
      if (diff < 60000 && diff >= 0) {
        return '刚刚';
      }

      // 1小时内
      if (diff < 3600000 && diff >= 0) {
        return `${Math.floor(diff / 60000)} 分钟前`;
      }

      // 今天
      if (date.toDateString() === now.toDateString()) {
        return `今天 ${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
      }

      // 昨天
      const yesterday = new Date(now);
      yesterday.setDate(now.getDate() - 1);
      if (date.toDateString() === yesterday.toDateString()) {
        return `昨天 ${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
      }

      // 本周内
      const weekAgo = new Date(now);
      weekAgo.setDate(now.getDate() - 7);
      if (date > weekAgo && diff > 0) {
        const days = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
        return `${days[date.getDay()]} ${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
      }

      // 更早
      return `${(date.getMonth() + 1).toString().padStart(2, '0')}/${date.getDate().toString().padStart(2, '0')} ${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
    } catch (error) {
      console.warn('Error formatting date:', error);
      return '时间错误';
    }
  }
}

// 创建单例实例
export const historyManager = new HistoryManager();
