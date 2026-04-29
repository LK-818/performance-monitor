import { PerformanceMetrics, WebVitals, ResourceMetrics } from '../types';

// 性能监控类，封装 Performance API
export class PerformanceMonitor {
  private observers: PerformanceObserver[] = [];
  private metrics: Partial<PerformanceMetrics> = {};
  private webVitals: Partial<WebVitals> = {
    fcp: 0,
    lcp: 0,
    cls: 0,
    fid: 0,
    inp: 0,
    tti: 0
  };
  private resources: ResourceMetrics[] = [];
  private onMetricsUpdate: (() => void) | null = null;

  constructor() {
    this.initializeObservers();
  }

  // 设置指标更新回调
  public setOnMetricsUpdate(callback: () => void): void {
    this.onMetricsUpdate = callback;
  }

  // 初始化所有性能观察者
  private initializeObservers(): void {
    // 监听 LCP (Largest Contentful Paint)
    this.createObserver('largest-contentful-paint', (entries) => {
      const lastEntry = entries[entries.length - 1];
      if (lastEntry) {
        this.webVitals.lcp = lastEntry.startTime;
        this.notifyUpdate();
      }
    });

    // 监听 FID (First Input Delay)
    this.createObserver('first-input', (entries) => {
      const entry = entries[0];
      if (entry) {
        this.webVitals.fid = entry.processingStart - entry.startTime;
        this.notifyUpdate();
      }
    });

    // 监听 CLS (Cumulative Layout Shift)
    let clsValue = 0;
    this.createObserver('layout-shift', (entries) => {
      for (const entry of entries) {
        if (!entry.hadRecentInput) {
          clsValue += entry.value;
        }
      }
      this.webVitals.cls = clsValue;
      this.notifyUpdate();
    });

    // 监听 INP (Interaction to Next Paint)
    this.createObserver('event', (entries) => {
      const interactionEntries = entries.filter(e => 
        e.name === 'click' || e.name === 'keydown' || e.name === 'pointerdown'
      );
      if (interactionEntries.length > 0) {
        const latencies = interactionEntries.map(e => e.processingEnd - e.startTime);
        this.webVitals.inp = Math.min(...latencies);
        this.notifyUpdate();
      }
    });

    // 监听资源加载
    this.createObserver('resource', (entries) => {
      for (const entry of entries) {
        const resourceMetrics = this.parseResourceEntry(entry);
        this.resources.push(resourceMetrics);
      }
      this.notifyUpdate();
    });

    // 监听导航时间
    this.createObserver('navigation', (entries) => {
      const entry = entries[0];
      if (entry) {
        this.parseNavigationEntry(entry);
        this.notifyUpdate();
      }
    });
  }

  // 创建性能观察者
  private createObserver(
    type: string,
    callback: (entries: PerformanceEntry[]) => void
  ): void {
    try {
      const observer = new PerformanceObserver((list) => {
        callback(list.getEntries());
      });

      observer.observe({
        type,
        buffered: true
      } as PerformanceObserverInit);

      this.observers.push(observer);
    } catch (error) {
      console.warn(`PerformanceObserver for ${type} not supported`, error);
    }
  }

  // 解析导航条目
  private parseNavigationEntry(entry: PerformanceNavigationTiming): void {
    // 计算各种时间指标
    const metrics: PerformanceMetrics = {
      // 白屏时间 - 从导航开始到首次内容绘制
      whiteScreenTime: this.calculateWhiteScreenTime(),
      // 首字节时间
      firstByteTime: entry.responseStart - entry.navigationStart,
      // DOM解析完成时间
      domReadyTime: entry.domContentLoadedEventEnd - entry.navigationStart,
      // 页面完全加载时间
      pageLoadTime: entry.loadEventEnd - entry.navigationStart,
      // 重定向时间
      redirectTime: entry.redirectEnd - entry.redirectStart,
      // DNS查询时间
      dnsLookupTime: entry.domainLookupEnd - entry.domainLookupStart,
      // TCP连接时间
      tcpConnectionTime: entry.connectEnd - entry.connectStart,
      // SSL握手时间
      sslHandshakeTime: entry.secureConnectionStart > 0 
        ? entry.connectEnd - entry.secureConnectionStart 
        : 0,
      // 服务器响应时间
      serverResponseTime: entry.responseStart - entry.requestStart,
      // DOM解析时间
      domParseTime: entry.domInteractive - entry.responseEnd,
      // 资源加载时间
      resourceLoadTime: entry.loadEventStart - entry.domContentLoadedEventEnd
    };

    this.metrics = metrics;

    // 获取 FCP (First Contentful Paint)
    const paintEntries = performance.getEntriesByType('paint');
    const fcpEntry = paintEntries.find(e => e.name === 'first-contentful-paint');
    if (fcpEntry) {
      this.webVitals.fcp = fcpEntry.startTime;
    }
  }

  // 解析资源条目
  private parseResourceEntry(entry: PerformanceResourceTiming): ResourceMetrics {
    return {
      name: entry.name,
      type: this.getResourceType(entry.name),
      initiatorType: entry.initiatorType,
      startTime: entry.startTime,
      duration: entry.duration,
      size: entry.encodedBodySize,
      transferSize: entry.transferSize,
      decodedBodySize: entry.decodedBodySize,
      protocol: entry.nextHopProtocol,
      domainLookupEnd: entry.domainLookupEnd,
      domainLookupStart: entry.domainLookupStart,
      connectEnd: entry.connectEnd,
      connectStart: entry.connectStart,
      requestStart: entry.requestStart,
      responseStart: entry.responseStart,
      responseEnd: entry.responseEnd,
      secureConnectionStart: entry.secureConnectionStart
    };
  }

  // 获取资源类型
  private getResourceType(url: string): string {
    const extension = url.split('.').pop()?.toLowerCase() || '';
    const extensionMap: Record<string, string> = {
      js: 'JavaScript',
      css: 'CSS',
      jpg: 'Image',
      jpeg: 'Image',
      png: 'Image',
      gif: 'Image',
      webp: 'Image',
      svg: 'Image',
      woff: 'Font',
      woff2: 'Font',
      ttf: 'Font',
      eot: 'Font',
      mp4: 'Video',
      webm: 'Video',
      ogv: 'Video',
      mp3: 'Audio',
      wav: 'Audio',
      ogg: 'Audio',
      pdf: 'Document',
      html: 'HTML',
      json: 'Data',
      xml: 'Data'
    };
    return extensionMap[extension] || 'Other';
  }

  // 计算白屏时间
  private calculateWhiteScreenTime(): number {
    const paintEntries = performance.getEntriesByType('paint');
    const fcpEntry = paintEntries.find(e => e.name === 'first-contentful-paint');
    const fpEntry = paintEntries.find(e => e.name === 'first-paint');
    
    // 优先使用 FCP，然后是 FP，最后使用 navigation timing
    if (fcpEntry) {
      return fcpEntry.startTime;
    } else if (fpEntry) {
      return fpEntry.startTime;
    }
    
    const navigationEntries = performance.getEntriesByType('navigation');
    if (navigationEntries.length > 0) {
      const navEntry = navigationEntries[0] as PerformanceNavigationTiming;
      return navEntry.responseStart - navEntry.navigationStart;
    }
    
    return 0;
  }

  // 通知指标更新
  private notifyUpdate(): void {
    if (this.onMetricsUpdate) {
      this.onMetricsUpdate();
    }
  }

  // 获取所有性能指标
  public getPerformanceMetrics(): PerformanceMetrics {
    // 如果还没有通过 observer 获取到数据，尝试使用 performance.timing
    if (!this.metrics.pageLoadTime && performance.timing) {
      const timing = performance.timing;
      const navigationStart = timing.navigationStart;
      
      return {
        whiteScreenTime: this.calculateWhiteScreenTime(),
        firstByteTime: timing.responseStart - navigationStart,
        domReadyTime: timing.domContentLoadedEventEnd - navigationStart,
        pageLoadTime: timing.loadEventEnd - navigationStart,
        redirectTime: timing.redirectEnd - timing.redirectStart,
        dnsLookupTime: timing.domainLookupEnd - timing.domainLookupStart,
        tcpConnectionTime: timing.connectEnd - timing.connectStart,
        sslHandshakeTime: timing.secureConnectionStart > 0 
          ? timing.connectEnd - timing.secureConnectionStart 
          : 0,
        serverResponseTime: timing.responseStart - timing.requestStart,
        domParseTime: timing.domInteractive - timing.responseEnd,
        resourceLoadTime: timing.loadEventStart - timing.domContentLoadedEventEnd
      };
    }
    
    return this.metrics as PerformanceMetrics;
  }

  // 获取 Web Vitals 指标
  public getWebVitals(): WebVitals {
    return this.webVitals as WebVitals;
  }

  // 获取资源加载指标
  public getResources(): ResourceMetrics[] {
    // 如果 observer 没有收集到数据，尝试使用 getEntriesByType
    if (this.resources.length === 0) {
      const resourceEntries = performance.getEntriesByType('resource');
      return resourceEntries.map(entry => 
        this.parseResourceEntry(entry as PerformanceResourceTiming)
      );
    }
    
    return [...this.resources];
  }

  // 手动触发指标收集
  public collectAllMetrics(): void {
    // 触发导航时间收集
    const navigationEntries = performance.getEntriesByType('navigation');
    if (navigationEntries.length > 0) {
      this.parseNavigationEntry(navigationEntries[0] as PerformanceNavigationTiming);
    }
    
    // 触发资源收集
    const resourceEntries = performance.getEntriesByType('resource');
    for (const entry of resourceEntries) {
      const resourceMetrics = this.parseResourceEntry(entry as PerformanceResourceTiming);
      // 避免重复添加
      if (!this.resources.find(r => r.name === resourceMetrics.name && r.startTime === resourceMetrics.startTime)) {
        this.resources.push(resourceMetrics);
      }
    }
    
    // 触发 paint 指标收集
    const paintEntries = performance.getEntriesByType('paint');
    const fcpEntry = paintEntries.find(e => e.name === 'first-contentful-paint');
    if (fcpEntry) {
      this.webVitals.fcp = fcpEntry.startTime;
    }
    
    this.notifyUpdate();
  }

  // 清理观察者
  public dispose(): void {
    for (const observer of this.observers) {
      observer.disconnect();
    }
    this.observers = [];
  }
}

// 创建单例实例
export const performanceMonitor = new PerformanceMonitor();
