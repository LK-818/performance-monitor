import { HistoryRecord, PerformanceMetrics, WebVitals, ResourceMetrics } from '../types';

// 历史记录管理器，使用 localStorage 进行持久化存储
export class HistoryManager {
  private readonly STORAGE_KEY = 'performance_monitor_history';
  private readonly MAX_RECORDS = 50; // 最多存储 50 条历史记录
  private records: HistoryRecord[] = [];

  constructor() {
    this.loadRecords();
  }

  // 从 localStorage 加载记录
  private loadRecords(): void {
    try {
      const data = localStorage.getItem(this.STORAGE_KEY);
      if (data) {
        this.records = JSON.parse(data);
      }
    } catch (error) {
      console.warn('Failed to load history records:', error);
      this.records = [];
    }
  }

  // 保存记录到 localStorage
  private saveRecords(): void {
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.records));
    } catch (error) {
      console.warn('Failed to save history records:', error);
    }
  }

  // 生成唯一 ID
  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
  }

  // 添加新记录
  public addRecord(
    metrics: PerformanceMetrics,
    webVitals: WebVitals,
    resources: ResourceMetrics[],
    performanceScore: number
  ): HistoryRecord {
    const record: HistoryRecord = {
      id: this.generateId(),
      timestamp: Date.now(),
      metrics,
      webVitals,
      resources: resources.slice(0, 100), // 限制每个记录的资源数量
      performanceScore,
      url: window.location.href,
      userAgent: navigator.userAgent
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
    return this.records.find(record => record.id === id);
  }

  // 获取时间范围内的记录
  public getRecordsByTimeRange(
    startTime: number,
    endTime: number
  ): HistoryRecord[] {
    return this.records.filter(
      record => record.timestamp >= startTime && record.timestamp <= endTime
    );
  }

  // 获取最近 N 条记录
  public getRecentRecords(count: number): HistoryRecord[] {
    return this.records.slice(0, Math.min(count, this.records.length));
  }

  // 删除指定 ID 的记录
  public deleteRecord(id: string): boolean {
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
    return JSON.stringify(this.records, null, 2);
  }

  // 导入记录
  public importRecords(jsonString: string): boolean {
    try {
      const importedRecords: HistoryRecord[] = JSON.parse(jsonString);
      
      // 验证导入的数据格式
      if (!Array.isArray(importedRecords)) {
        return false;
      }

      // 合并记录，避免重复
      const existingIds = new Set(this.records.map(r => r.id));
      const newRecords = importedRecords.filter(r => !existingIds.has(r.id));
      
      this.records = [...this.records, ...newRecords];
      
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

    const scores = this.records.map(r => r.performanceScore);
    const timestamps = this.records.map(r => r.timestamp);

    return {
      totalRecords: this.records.length,
      averageScore: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length),
      bestScore: Math.max(...scores),
      worstScore: Math.min(...scores),
      oldestRecord: new Date(Math.min(...timestamps)),
      newestRecord: new Date(Math.max(...timestamps))
    };
  }

  // 格式化日期
  public formatDate(timestamp: number): string {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now.getTime() - timestamp;

    // 1分钟内
    if (diff < 60000) {
      return '刚刚';
    }

    // 1小时内
    if (diff < 3600000) {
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
    if (date > weekAgo) {
      const days = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
      return `${days[date.getDay()]} ${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
    }

    // 更早
    return `${(date.getMonth() + 1).toString().padStart(2, '0')}/${date.getDate().toString().padStart(2, '0')} ${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
  }
}

// 创建单例实例
export const historyManager = new HistoryManager();
