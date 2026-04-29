import { PerformanceMetrics, WebVitals, ResourceMetrics } from '../types';

// 安全的时间差值计算，处理 NaN 和负数
const safeTimeDiff = (end: number, start: number): number => {
  if (!end || !start || end <= 0 || start <= 0) return 0;
  const diff = end - start;
  return diff > 0 ? diff : 0;
};

// 性能监控类，封装 Performance API
export class PerformanceMonitor {
  private observers: PerformanceObserver[] = [];
  private metrics: PerformanceMetrics = {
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
  private webVitals: WebVitals = {
    fcp: 0,
    lcp: 0,
    cls: 0,
    fid: 0,
    inp: 0,
    tti: 0
  };
  private resources: ResourceMetrics[] = [];
  private onMetricsUpdate: (() => void) | null = null;
  private clsValue: number = 0;
  private isInitialized: boolean = false;

  constructor() {
    try {
      this.initializeObservers();
      this.isInitialized = true;
    } catch (error) {
      console.warn('PerformanceMonitor initialization failed:', error);
      this.isInitialized = false;
    }
  }

  // 设置指标更新回调
  public setOnMetricsUpdate(callback: () => void): void {
    this.onMetricsUpdate = callback;
  }

  // 初始化所有性能观察者
  private initializeObservers(): void {
    // 监听 LCP (Largest Contentful Paint)
    this.createObserver('largest-contentful-paint', (entries) => {
      try {
        const lastEntry = entries[entries.length - 1] as LargestContentfulPaint;
        if (lastEntry && lastEntry.startTime > 0) {
          this.webVitals.lcp = lastEntry.startTime;
          this.notifyUpdate();
        }
      } catch (error) {
        console.warn('Error processing LCP entry:', error);
      }
    });

    // 监听 FID (First Input Delay)
    this.createObserver('first-input', (entries) => {
      try {
        const entry = entries[0] as PerformanceEventTiming;
        if (entry && entry.processingStart > 0 && entry.startTime > 0) {
          this.webVitals.fid = entry.processingStart - entry.startTime;
          this.notifyUpdate();
        }
      } catch (error) {
        console.warn('Error processing FID entry:', error);
      }
    });

    // 监听 CLS (Cumulative Layout Shift)
    this.createObserver('layout-shift', (entries) => {
      try {
        for (const entry of entries) {
          const layoutShiftEntry = entry as LayoutShift;
          if (!layoutShiftEntry.hadRecentInput && layoutShiftEntry.value > 0) {
            this.clsValue += layoutShiftEntry.value;
          }
        }
        this.webVitals.cls = this.clsValue;
        this.notifyUpdate();
      } catch (error) {
        console.warn('Error processing CLS entry:', error);
      }
    });

    // 监听事件计时（用于 INP）
    this.createObserver('event', (entries) => {
      try {
        const interactionEntries = entries.filter(e => {
          const timingEntry = e as PerformanceEventTiming;
          return (
            e.name === 'click' ||
            e.name === 'keydown' ||
            e.name === 'pointerdown'
          ) && timingEntry.processingEnd > 0;
        }) as PerformanceEventTiming[];
        
        if (interactionEntries.length > 0) {
          const latencies = interactionEntries.map(e => e.processingEnd - e.startTime);
          // INP 使用第 98 百分位，但这里简化使用最小值作为近似
          const currentInp = Math.min(...latencies);
          // 只更新如果新值更好（更小）或者当前值为 0
          if (this.webVitals.inp === 0 || currentInp < this.webVitals.inp) {
            this.webVitals.inp = currentInp;
            this.notifyUpdate();
          }
        }
      } catch (error) {
        console.warn('Error processing event entry:', error);
      }
    });

    // 监听资源加载
    this.createObserver('resource', (entries) => {
      try {
        for (const entry of entries) {
          const resourceMetrics = this.parseResourceEntry(entry as PerformanceResourceTiming);
          // 避免重复添加
          const exists = this.resources.some(
            r => r.name === resourceMetrics.name && 
                 Math.abs(r.startTime - resourceMetrics.startTime) < 1
          );
          if (!exists) {
            this.resources.push(resourceMetrics);
          }
        }
        this.notifyUpdate();
      } catch (error) {
        console.warn('Error processing resource entry:', error);
      }
    });

    // 监听导航时间
    this.createObserver('navigation', (entries) => {
      try {
        const entry = entries[0] as PerformanceNavigationTiming;
        if (entry) {
          this.parseNavigationEntry(entry);
          this.notifyUpdate();
        }
      } catch (error) {
        console.warn('Error processing navigation entry:', error);
      }
    });

    // 监听 Paint 事件
    this.createObserver('paint', (entries) => {
      try {
        for (const entry of entries) {
          if (entry.name === 'first-contentful-paint' && entry.startTime > 0) {
            this.webVitals.fcp = entry.startTime;
            this.metrics.whiteScreenTime = entry.startTime;
            this.notifyUpdate();
          }
        }
      } catch (error) {
        console.warn('Error processing paint entry:', error);
      }
    });
  }

  // 创建性能观察者
  private createObserver(
    type: string,
    callback: (entries: PerformanceEntry[]) => void
  ): void {
    try {
      if (!('PerformanceObserver' in window)) {
        console.warn(`PerformanceObserver not supported for type: ${type}`);
        return;
      }

      // 检查是否支持该类型
      if (typeof PerformanceObserver.supportedEntryTypes !== 'undefined') {
        if (!PerformanceObserver.supportedEntryTypes.includes(type)) {
          console.warn(`PerformanceObserver type not supported: ${type}`);
          return;
        }
      }

      const observer = new PerformanceObserver((list) => {
        try {
          callback(list.getEntries());
        } catch (error) {
          console.warn(`Error in PerformanceObserver callback for ${type}:`, error);
        }
      });

      // 特殊处理 event 类型
      if (type === 'event') {
        observer.observe({
          type,
          buffered: true,
          durationThreshold: 16 // 只关注超过 16ms 的事件
        } as PerformanceObserverInit);
      } else {
        observer.observe({
          type,
          buffered: true
        } as PerformanceObserverInit);
      }

      this.observers.push(observer);
    } catch (error) {
      console.warn(`PerformanceObserver for ${type} not supported:`, error);
    }
  }

  // 解析导航条目
  private parseNavigationEntry(entry: PerformanceNavigationTiming): void {
    try {
      // 使用安全的时间差值计算
      const navigationStart = entry.startTime || 0;
      
      const newMetrics: PerformanceMetrics = {
        whiteScreenTime: this.metrics.whiteScreenTime > 0 
          ? this.metrics.whiteScreenTime 
          : this.calculateWhiteScreenTime(),
        firstByteTime: safeTimeDiff(entry.responseStart, navigationStart),
        domReadyTime: safeTimeDiff(entry.domContentLoadedEventEnd, navigationStart),
        pageLoadTime: safeTimeDiff(entry.loadEventEnd, navigationStart),
        redirectTime: safeTimeDiff(entry.redirectEnd, entry.redirectStart),
        dnsLookupTime: safeTimeDiff(entry.domainLookupEnd, entry.domainLookupStart),
        tcpConnectionTime: safeTimeDiff(entry.connectEnd, entry.connectStart),
        sslHandshakeTime: entry.secureConnectionStart > 0 
          ? safeTimeDiff(entry.connectEnd, entry.secureConnectionStart)
          : 0,
        serverResponseTime: safeTimeDiff(entry.responseStart, entry.requestStart),
        domParseTime: safeTimeDiff(entry.domInteractive, entry.responseEnd),
        resourceLoadTime: safeTimeDiff(entry.loadEventStart, entry.domContentLoadedEventEnd)
      };

      this.metrics = newMetrics;

      // 尝试获取 FCP
      if (this.webVitals.fcp === 0) {
        this.updateFCPFromEntries();
      }
    } catch (error) {
      console.warn('Error parsing navigation entry:', error);
    }
  }

  // 从 entries 更新 FCP
  private updateFCPFromEntries(): void {
    try {
      const paintEntries = performance.getEntriesByType('paint');
      const fcpEntry = paintEntries.find(e => e.name === 'first-contentful-paint');
      if (fcpEntry && fcpEntry.startTime > 0) {
        this.webVitals.fcp = fcpEntry.startTime;
        if (this.metrics.whiteScreenTime === 0) {
          this.metrics.whiteScreenTime = fcpEntry.startTime;
        }
      }
    } catch (error) {
      console.warn('Error updating FCP from entries:', error);
    }
  }

  // 解析资源条目
  private parseResourceEntry(entry: PerformanceResourceTiming): ResourceMetrics {
    return {
      name: entry.name || '',
      type: this.getResourceType(entry.name || ''),
      initiatorType: entry.initiatorType || 'other',
      startTime: entry.startTime || 0,
      duration: entry.duration || 0,
      size: entry.encodedBodySize || 0,
      transferSize: entry.transferSize || 0,
      decodedBodySize: entry.decodedBodySize || 0,
      protocol: entry.nextHopProtocol || 'unknown',
      domainLookupEnd: entry.domainLookupEnd || 0,
      domainLookupStart: entry.domainLookupStart || 0,
      connectEnd: entry.connectEnd || 0,
      connectStart: entry.connectStart || 0,
      requestStart: entry.requestStart || 0,
      responseStart: entry.responseStart || 0,
      responseEnd: entry.responseEnd || 0,
      secureConnectionStart: entry.secureConnectionStart || 0
    };
  }

  // 获取资源类型
  private getResourceType(url: string): string {
    if (!url) return 'Other';
    
    try {
      // 尝试解析 URL 获取路径
      let pathname = url;
      try {
        const parsedUrl = new URL(url);
        pathname = parsedUrl.pathname;
      } catch {
        // URL 解析失败，使用原始字符串
      }
      
      // 获取扩展名
      const lastDotIndex = pathname.lastIndexOf('.');
      if (lastDotIndex === -1) return 'Other';
      
      const extension = pathname.slice(lastDotIndex + 1).toLowerCase().split('?')[0].split('#')[0];
      
      const extensionMap: Record<string, string> = {
        'js': 'JavaScript',
        'mjs': 'JavaScript',
        'cjs': 'JavaScript',
        'css': 'CSS',
        'jpg': 'Image',
        'jpeg': 'Image',
        'png': 'Image',
        'gif': 'Image',
        'webp': 'Image',
        'svg': 'Image',
        'ico': 'Image',
        'bmp': 'Image',
        'avif': 'Image',
        'woff': 'Font',
        'woff2': 'Font',
        'ttf': 'Font',
        'otf': 'Font',
        'eot': 'Font',
        'mp4': 'Video',
        'webm': 'Video',
        'ogv': 'Video',
        'm4v': 'Video',
        'mov': 'Video',
        'mp3': 'Audio',
        'wav': 'Audio',
        'ogg': 'Audio',
        'm4a': 'Audio',
        'flac': 'Audio',
        'pdf': 'Document',
        'doc': 'Document',
        'docx': 'Document',
        'xls': 'Document',
        'xlsx': 'Document',
        'ppt': 'Document',
        'pptx': 'Document',
        'html': 'HTML',
        'htm': 'HTML',
        'json': 'Data',
        'xml': 'Data',
        'csv': 'Data',
        'yaml': 'Data',
        'yml': 'Data',
        'toml': 'Data'
      };
      
      return extensionMap[extension] || 'Other';
    } catch (error) {
      console.warn('Error determining resource type:', error);
      return 'Other';
    }
  }

  // 计算白屏时间
  private calculateWhiteScreenTime(): number {
    try {
      // 优先使用已收集的 FCP
      if (this.webVitals.fcp > 0) {
        return this.webVitals.fcp;
      }
      
      // 尝试从 performance entries 获取
      const paintEntries = performance.getEntriesByType('paint');
      const fcpEntry = paintEntries.find(e => e.name === 'first-contentful-paint');
      const fpEntry = paintEntries.find(e => e.name === 'first-paint');
      
      if (fcpEntry && fcpEntry.startTime > 0) {
        return fcpEntry.startTime;
      } else if (fpEntry && fpEntry.startTime > 0) {
        return fpEntry.startTime;
      }
      
      // 使用导航时间作为备用
      const navigationEntries = performance.getEntriesByType('navigation');
      if (navigationEntries.length > 0) {
        const navEntry = navigationEntries[0] as PerformanceNavigationTiming;
        if (navEntry.responseStart > 0 && navEntry.startTime >= 0) {
          return safeTimeDiff(navEntry.responseStart, navEntry.startTime);
        }
      }
      
      return 0;
    } catch (error) {
      console.warn('Error calculating white screen time:', error);
      return 0;
    }
  }

  // 通知指标更新
  private notifyUpdate(): void {
    try {
      if (this.onMetricsUpdate) {
        this.onMetricsUpdate();
      }
    } catch (error) {
      console.warn('Error in metrics update callback:', error);
    }
  }

  // 从 navigation entries 收集数据（兼容旧浏览器）
  private collectFromNavigationEntries(): void {
    try {
      const navigationEntries = performance.getEntriesByType('navigation');
      if (navigationEntries.length > 0) {
        this.parseNavigationEntry(navigationEntries[0] as PerformanceNavigationTiming);
      }
    } catch (error) {
      console.warn('Error collecting from navigation entries:', error);
    }
  }

  // 从 resource entries 收集数据
  private collectFromResourceEntries(): void {
    try {
      const resourceEntries = performance.getEntriesByType('resource');
      for (const entry of resourceEntries) {
        const resourceMetrics = this.parseResourceEntry(entry as PerformanceResourceTiming);
        const exists = this.resources.some(
          r => r.name === resourceMetrics.name && 
               Math.abs(r.startTime - resourceMetrics.startTime) < 1
        );
        if (!exists) {
          this.resources.push(resourceMetrics);
        }
      }
    } catch (error) {
      console.warn('Error collecting from resource entries:', error);
    }
  }

  // 获取所有性能指标
  public getPerformanceMetrics(): PerformanceMetrics {
    try {
      // 如果还没有收集到数据，尝试收集
      if (this.metrics.pageLoadTime === 0 && this.metrics.firstByteTime === 0) {
        this.collectFromNavigationEntries();
      }
      
      // 确保白屏时间已计算
      if (this.metrics.whiteScreenTime === 0) {
        this.metrics.whiteScreenTime = this.calculateWhiteScreenTime();
      }
      
      // 返回副本以防止外部修改
      return { ...this.metrics };
    } catch (error) {
      console.warn('Error getting performance metrics:', error);
      return { ...this.metrics };
    }
  }

  // 获取 Web Vitals 指标
  public getWebVitals(): WebVitals {
    try {
      // 确保 FCP 已更新
      if (this.webVitals.fcp === 0) {
        this.updateFCPFromEntries();
      }
      
      // 返回副本以防止外部修改
      return { ...this.webVitals };
    } catch (error) {
      console.warn('Error getting web vitals:', error);
      return { ...this.webVitals };
    }
  }

  // 获取资源加载指标
  public getResources(): ResourceMetrics[] {
    try {
      // 如果还没有收集到数据，尝试收集
      if (this.resources.length === 0) {
        this.collectFromResourceEntries();
      }
      
      // 返回副本以防止外部修改
      return [...this.resources];
    } catch (error) {
      console.warn('Error getting resources:', error);
      return [...this.resources];
    }
  }

  // 手动触发指标收集
  public collectAllMetrics(): void {
    try {
      // 收集导航数据
      this.collectFromNavigationEntries();
      
      // 收集资源数据
      this.collectFromResourceEntries();
      
      // 更新 FCP
      this.updateFCPFromEntries();
      
      // 计算白屏时间
      if (this.metrics.whiteScreenTime === 0) {
        this.metrics.whiteScreenTime = this.calculateWhiteScreenTime();
      }
      
      this.notifyUpdate();
    } catch (error) {
      console.warn('Error collecting all metrics:', error);
    }
  }

  // 检查是否初始化成功
  public isReady(): boolean {
    return this.isInitialized;
  }

  // 清理观察者
  public dispose(): void {
    try {
      for (const observer of this.observers) {
        observer.disconnect();
      }
      this.observers = [];
    } catch (error) {
      console.warn('Error disposing performance monitor:', error);
    }
  }
}

// 创建单例实例
export const performanceMonitor = new PerformanceMonitor();

// 类型声明补充
interface LargestContentfulPaint extends PerformanceEntry {
  size: number;
  id: string;
  url: string;
  element: Element | null;
}

interface LayoutShift extends PerformanceEntry {
  value: number;
  hadRecentInput: boolean;
  lastInputTime: number;
  sources: LayoutShiftAttribution[];
}

interface LayoutShiftAttribution {
  node: Node | null;
  previousRect: DOMRectReadOnly;
  currentRect: DOMRectReadOnly;
}

interface PerformanceEventTiming extends PerformanceEntry {
  processingStart: number;
  processingEnd: number;
  cancelable: boolean;
}

declare global {
  interface Performance {
    timing: PerformanceTiming;
  }
}
