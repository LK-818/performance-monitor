import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { ResourceMetrics } from '../types';
import '../styles/ResourceTable.css';

interface ResourceTableProps {
  resources: ResourceMetrics[];
  formatTime: (ms: number) => string;
  getTimeUnit: (ms: number) => string;
  formatFileSize: (bytes: number) => { value: string; unit: string };
}

type SortField = 'name' | 'type' | 'duration' | 'size' | 'startTime';
type SortDirection = 'asc' | 'desc';

// 防抖时间
const DEBOUNCE_DELAY = 200;

// 资源表格组件
export const ResourceTable: React.FC<ResourceTableProps> = ({
  resources,
  formatTime,
  getTimeUnit,
  formatFileSize
}) => {
  // 排序状态
  const [sortField, setSortField] = useState<SortField>('startTime');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  
  // 筛选状态
  const [filterType, setFilterType] = useState<string>('all');
  const [searchText, setSearchText] = useState<string>('');
  const [debouncedSearchText, setDebouncedSearchText] = useState<string>('');
  
  // 防抖 timer ref
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 处理搜索输入（带防抖）
  const handleSearchChange = useCallback((value: string) => {
    setSearchText(value);
    
    // 清除之前的 timer
    if (searchTimerRef.current) {
      clearTimeout(searchTimerRef.current);
    }
    
    // 设置新的防抖 timer
    searchTimerRef.current = setTimeout(() => {
      setDebouncedSearchText(value);
    }, DEBOUNCE_DELAY);
  }, []);

  // cleanup
  useEffect(() => {
    return () => {
      if (searchTimerRef.current) {
        clearTimeout(searchTimerRef.current);
      }
    };
  }, []);

  // 获取所有资源类型
  const resourceTypes = useMemo(() => {
    try {
      const types = new Set<string>();
      if (Array.isArray(resources)) {
        for (const resource of resources) {
          if (resource && resource.type) {
            types.add(resource.type);
          }
        }
      }
      return ['all', ...Array.from(types)];
    } catch (error) {
      console.warn('Error getting resource types:', error);
      return ['all'];
    }
  }, [resources]);

  // 排序和筛选资源
  const filteredAndSortedResources = useMemo(() => {
    try {
      if (!Array.isArray(resources)) {
        return [];
      }
      
      let result = [...resources];

      // 筛选类型
      if (filterType !== 'all') {
        result = result.filter(resource => 
          resource && resource.type === filterType
        );
      }
      
      // 筛选搜索文本
      if (debouncedSearchText) {
        const lowerSearch = debouncedSearchText.toLowerCase();
        result = result.filter(resource => 
          resource && 
          resource.name && 
          resource.name.toLowerCase().includes(lowerSearch)
        );
      }

      // 排序
      result.sort((a, b) => {
        // 空值保护
        if (!a) return 1;
        if (!b) return -1;
        
        let comparison = 0;
        
        switch (sortField) {
          case 'name':
            comparison = (a.name || '').localeCompare(b.name || '');
            break;
          case 'type':
            comparison = (a.type || '').localeCompare(b.type || '');
            break;
          case 'duration':
            comparison = (a.duration || 0) - (b.duration || 0);
            break;
          case 'size':
            comparison = (a.size || 0) - (b.size || 0);
            break;
          case 'startTime':
          default:
            comparison = (a.startTime || 0) - (b.startTime || 0);
            break;
        }

        return sortDirection === 'asc' ? comparison : -comparison;
      });

      return result;
    } catch (error) {
      console.warn('Error filtering/sorting resources:', error);
      return [];
    }
  }, [resources, sortField, sortDirection, filterType, debouncedSearchText]);

  // 处理排序点击
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  // 排序图标
  const getSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <span className="resource-table__sort-icon resource-table__sort-icon--inactive">↕</span>;
    }
    
    return (
      <span className="resource-table__sort-icon">
        {sortDirection === 'asc' ? '↑' : '↓'}
      </span>
    );
  };

  // 获取协议颜色（增强空值保护）
  const getProtocolColor = (protocol?: string) => {
    if (!protocol) return 'resource-table__protocol--http1';
    const proto = protocol.toLowerCase();
    if (proto.includes('h2') || proto.includes('http/2')) {
      return 'resource-table__protocol--http2';
    }
    if (proto.includes('http/3') || proto.includes('quic')) {
      return 'resource-table__protocol--http3';
    }
    return 'resource-table__protocol--http1';
  };

  // 获取资源类型标签颜色（增强空值保护）
  const getTypeClass = (type?: string) => {
    if (!type) return 'resource-table__type--other';
    const typeColors: Record<string, string> = {
      'JavaScript': 'resource-table__type--js',
      'CSS': 'resource-table__type--css',
      'Image': 'resource-table__type--image',
      'Font': 'resource-table__type--font',
      'Video': 'resource-table__type--video',
      'Audio': 'resource-table__type--audio',
      'Document': 'resource-table__type--document',
      'HTML': 'resource-table__type--html',
      'Data': 'resource-table__type--data',
      'Other': 'resource-table__type--other'
    };
    return typeColors[type] || 'resource-table__type--other';
  };

  // 简化资源名称显示（增强空值保护）
  const getResourceDisplayName = (name?: string) => {
    if (!name) return 'Unknown';
    
    try {
      const url = new URL(name);
      const pathname = url.pathname;
      const filename = pathname.split('/').pop() || pathname;
      
      if (!filename || filename === '/') {
        return 'index';
      }
      
      // 如果文件名太长，截断中间部分
      if (filename.length > 40) {
        return `${filename.slice(0, 20)}...${filename.slice(-15)}`;
      }
      
      return filename;
    } catch {
      // 如果不是有效的 URL，直接截断
      if (name.length > 50) {
        return `${name.slice(0, 25)}...${name.slice(-20)}`;
      }
      return name;
    }
  };

  // 计算加载时间线的百分比（增强空值保护）
  const getTimelinePercent = (startTime?: number, duration?: number) => {
    if (!Array.isArray(resources) || resources.length === 0) {
      return { left: 0, width: 0 };
    }
    
    const safeStartTime = startTime || 0;
    const safeDuration = duration || 0;
    
    try {
      const maxEndTime = Math.max(...resources.map(r => (r.startTime || 0) + (r.duration || 0)));
      if (maxEndTime === 0 || !isFinite(maxEndTime)) {
        return { left: 0, width: 0 };
      }
      
      const left = (safeStartTime / maxEndTime) * 100;
      const width = Math.max((safeDuration / maxEndTime) * 100, 0.5);
      
      // 确保值是有限的
      return {
        left: isFinite(left) ? Math.max(0, Math.min(100, left)) : 0,
        width: isFinite(width) ? Math.max(0.5, Math.min(100, width)) : 0
      };
    } catch (error) {
      console.warn('Error calculating timeline percent:', error);
      return { left: 0, width: 0 };
    }
  };

  // 空状态检查
  if (!Array.isArray(resources) || resources.length === 0) {
    return (
      <div className="resource-table resource-table--empty">
        <div className="resource-table__empty-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
        </div>
        <p className="resource-table__empty-text">暂无资源加载数据</p>
        <p className="resource-table__empty-hint">页面加载完成后会自动收集资源信息</p>
      </div>
    );
  }

  return (
    <div className="resource-table">
      {/* 筛选和搜索栏 */}
      <div className="resource-table__controls">
        <div className="resource-table__search">
          <svg className="resource-table__search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.35-4.35" />
          </svg>
          <input
            type="text"
            placeholder="搜索资源名称..."
            value={searchText}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="resource-table__search-input"
          />
          {searchText && (
            <button
              onClick={() => {
                setSearchText('');
                setDebouncedSearchText('');
                if (searchTimerRef.current) {
                  clearTimeout(searchTimerRef.current);
                }
              }}
              className="resource-table__search-clear"
            >
              ×
            </button>
          )}
        </div>
        
        <div className="resource-table__filters">
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="resource-table__filter-select"
          >
            {resourceTypes.map(type => (
              <option key={type} value={type}>
                {type === 'all' ? '全部类型' : type}
              </option>
            ))}
          </select>
          
          <span className="resource-table__count">
            共 {filteredAndSortedResources.length} 个资源
          </span>
        </div>
      </div>

      {/* 表格 */}
      <div className="resource-table__container">
        <table className="resource-table__table">
          <thead>
            <tr>
              <th
                className="resource-table__header resource-table__header--sortable"
                onClick={() => handleSort('startTime')}
              >
                时间线 {getSortIcon('startTime')}
              </th>
              <th
                className="resource-table__header resource-table__header--sortable"
                onClick={() => handleSort('name')}
              >
                资源名称 {getSortIcon('name')}
              </th>
              <th
                className="resource-table__header resource-table__header--sortable"
                onClick={() => handleSort('type')}
              >
                类型 {getSortIcon('type')}
              </th>
              <th
                className="resource-table__header resource-table__header--sortable"
                onClick={() => handleSort('size')}
              >
                大小 {getSortIcon('size')}
              </th>
              <th
                className="resource-table__header resource-table__header--sortable"
                onClick={() => handleSort('duration')}
              >
                耗时 {getSortIcon('duration')}
              </th>
              <th className="resource-table__header">协议</th>
            </tr>
          </thead>
          <tbody>
            {filteredAndSortedResources.map((resource, index) => {
              // 空值保护
              if (!resource) return null;
              
              try {
                const timeline = getTimelinePercent(resource.startTime, resource.duration);
                const size = formatFileSize(resource.size || 0);
                
                return (
                  <tr key={index} className="resource-table__row">
                    <td className="resource-table__cell resource-table__cell--timeline">
                      <div className="resource-table__timeline">
                        <div
                          className="resource-table__timeline-bar"
                          style={{
                            left: `${timeline.left}%`,
                            width: `${timeline.width}%`
                          }}
                        />
                      </div>
                      <div className="resource-table__timeline-info">
                        <span className="resource-table__timeline-start">
                          {formatTime(resource.startTime || 0)}{getTimeUnit(resource.startTime || 0)}
                        </span>
                      </div>
                    </td>
                    <td className="resource-table__cell resource-table__cell--name">
                      <span
                        className="resource-table__name"
                        title={resource.name || ''}
                      >
                        {getResourceDisplayName(resource.name)}
                      </span>
                    </td>
                    <td className="resource-table__cell">
                      <span className={`resource-table__type ${getTypeClass(resource.type)}`}>
                        {resource.type || 'Other'}
                      </span>
                    </td>
                    <td className="resource-table__cell resource-table__cell--number">
                      {size.value} {size.unit}
                    </td>
                    <td className="resource-table__cell resource-table__cell--number">
                      {formatTime(resource.duration || 0)} {getTimeUnit(resource.duration || 0)}
                    </td>
                    <td className="resource-table__cell">
                      <span className={`resource-table__protocol ${getProtocolColor(resource.protocol)}`}>
                        {resource.protocol || 'N/A'}
                      </span>
                    </td>
                  </tr>
                );
              } catch (error) {
                console.warn('Error rendering resource row:', error);
                return null;
              }
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ResourceTable;
