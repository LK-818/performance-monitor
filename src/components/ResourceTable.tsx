import React, { useState, useMemo } from 'react';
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

  // 获取所有资源类型
  const resourceTypes = useMemo(() => {
    const types = new Set<string>();
    for (const resource of resources) {
      types.add(resource.type);
    }
    return ['all', ...Array.from(types)];
  }, [resources]);

  // 排序和筛选资源
  const filteredAndSortedResources = useMemo(() => {
    let result = [...resources];

    // 筛选
    if (filterType !== 'all') {
      result = result.filter(resource => resource.type === filterType);
    }
    
    if (searchText) {
      result = result.filter(resource => 
        resource.name.toLowerCase().includes(searchText.toLowerCase())
      );
    }

    // 排序
    result.sort((a, b) => {
      let comparison = 0;
      
      switch (sortField) {
        case 'name':
          comparison = a.name.localeCompare(b.name);
          break;
        case 'type':
          comparison = a.type.localeCompare(b.type);
          break;
        case 'duration':
          comparison = a.duration - b.duration;
          break;
        case 'size':
          comparison = a.size - b.size;
          break;
        case 'startTime':
        default:
          comparison = a.startTime - b.startTime;
          break;
      }

      return sortDirection === 'asc' ? comparison : -comparison;
    });

    return result;
  }, [resources, sortField, sortDirection, filterType, searchText]);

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

  // 获取协议颜色
  const getProtocolColor = (protocol: string) => {
    if (protocol.includes('h2') || protocol.includes('http/2')) {
      return 'resource-table__protocol--http2';
    }
    if (protocol.includes('http/3') || protocol.includes('quic')) {
      return 'resource-table__protocol--http3';
    }
    return 'resource-table__protocol--http1';
  };

  // 获取资源类型标签颜色
  const getTypeClass = (type: string) => {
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

  // 简化资源名称显示
  const getResourceDisplayName = (name: string) => {
    try {
      const url = new URL(name);
      const pathname = url.pathname;
      const filename = pathname.split('/').pop() || pathname;
      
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

  // 计算加载时间线的百分比
  const getTimelinePercent = (startTime: number, duration: number) => {
    if (resources.length === 0) return { left: 0, width: 0 };
    
    const maxEndTime = Math.max(...resources.map(r => r.startTime + r.duration));
    if (maxEndTime === 0) return { left: 0, width: 0 };
    
    const left = (startTime / maxEndTime) * 100;
    const width = Math.max((duration / maxEndTime) * 100, 0.5);
    
    return { left, width };
  };

  if (resources.length === 0) {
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
            onChange={(e) => setSearchText(e.target.value)}
            className="resource-table__search-input"
          />
          {searchText && (
            <button
              onClick={() => setSearchText('')}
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
              const timeline = getTimelinePercent(resource.startTime, resource.duration);
              const size = formatFileSize(resource.size);
              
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
                        {formatTime(resource.startTime)}{getTimeUnit(resource.startTime)}
                      </span>
                    </div>
                  </td>
                  <td className="resource-table__cell resource-table__cell--name">
                    <span
                      className="resource-table__name"
                      title={resource.name}
                    >
                      {getResourceDisplayName(resource.name)}
                    </span>
                  </td>
                  <td className="resource-table__cell">
                    <span className={`resource-table__type ${getTypeClass(resource.type)}`}>
                      {resource.type}
                    </span>
                  </td>
                  <td className="resource-table__cell resource-table__cell--number">
                    {size.value} {size.unit}
                  </td>
                  <td className="resource-table__cell resource-table__cell--number">
                    {formatTime(resource.duration)} {getTimeUnit(resource.duration)}
                  </td>
                  <td className="resource-table__cell">
                    <span className={`resource-table__protocol ${getProtocolColor(resource.protocol)}`}>
                      {resource.protocol || 'N/A'}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ResourceTable;
