import React, { useState } from 'react';
import { HistoryRecord } from '../types';
import '../styles/HistoryList.css';

interface HistoryListProps {
  records: HistoryRecord[];
  onDelete: (id: string) => void;
  onClearAll: () => void;
  onSelectRecord?: (record: HistoryRecord) => void;
  formatDate: (timestamp: number) => string;
  formatTime: (ms: number) => string;
  getTimeUnit: (ms: number) => string;
}

// 历史记录列表组件
export const HistoryList: React.FC<HistoryListProps> = ({
  records,
  onDelete,
  onClearAll,
  onSelectRecord,
  formatDate,
  formatTime,
  getTimeUnit
}) => {
  // 选中的记录 ID
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // 确认删除状态
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  // 确认清空状态
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  // 根据分数获取状态颜色类
  const getScoreClass = (score: number): string => {
    if (score >= 90) return 'history-list__score--good';
    if (score >= 50) return 'history-list__score--needs-improvement';
    return 'history-list__score--poor';
  };

  // 根据分数获取状态文本
  const getScoreStatusText = (score: number): string => {
    if (score >= 90) return '优秀';
    if (score >= 80) return '良好';
    if (score >= 50) return '需要改进';
    return '较差';
  };

  // 处理记录点击
  const handleRecordClick = (record: HistoryRecord) => {
    setSelectedId(record.id);
    if (onSelectRecord) {
      onSelectRecord(record);
    }
  };

  // 处理删除点击
  const handleDeleteClick = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    
    if (deleteConfirmId === id) {
      // 第二次点击，确认删除
      onDelete(id);
      setDeleteConfirmId(null);
      if (selectedId === id) {
        setSelectedId(null);
      }
    } else {
      // 第一次点击，显示确认
      setDeleteConfirmId(id);
    }
  };

  // 处理清空所有
  const handleClearAll = () => {
    if (showClearConfirm) {
      onClearAll();
      setShowClearConfirm(false);
      setSelectedId(null);
    } else {
      setShowClearConfirm(true);
    }
  };

  // 取消确认
  const cancelDeleteConfirm = () => {
    setDeleteConfirmId(null);
  };

  const cancelClearConfirm = () => {
    setShowClearConfirm(false);
  };

  if (records.length === 0) {
    return (
      <div className="history-list history-list--empty">
        <div className="history-list__empty-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <polyline points="12,6 12,12 16,14" />
          </svg>
        </div>
        <p className="history-list__empty-text">暂无历史记录</p>
        <p className="history-list__empty-hint">
          每次页面加载完成后会自动保存性能记录
        </p>
      </div>
    );
  }

  // 获取选中的记录详情
  const selectedRecord = records.find(r => r.id === selectedId);

  return (
    <div className="history-list">
      {/* 头部 */}
      <div className="history-list__header">
        <h3 className="history-list__title">
          <svg className="history-list__title-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <polyline points="12,6 12,12 16,14" />
          </svg>
          历史记录 ({records.length})
        </h3>
        
        <button
          className={`history-list__clear-btn ${showClearConfirm ? 'history-list__clear-btn--confirm' : ''}`}
          onClick={handleClearAll}
        >
          {showClearConfirm ? '确认清空' : '清空所有'}
          {showClearConfirm && (
            <button
              className="history-list__cancel-btn"
              onClick={(e) => {
                e.stopPropagation();
                cancelClearConfirm();
              }}
            >
              取消
            </button>
          )}
        </button>
      </div>

      {/* 列表和详情 */}
      <div className="history-list__content">
        {/* 记录列表 */}
        <div className="history-list__records">
          {records.map((record) => (
            <div
              key={record.id}
              className={`history-list__record-item ${
                selectedId === record.id ? 'history-list__record-item--selected' : ''
              } ${deleteConfirmId === record.id ? 'history-list__record-item--delete-confirm' : ''}`}
              onClick={() => handleRecordClick(record)}
            >
              {/* 分数 */}
              <div className={`history-list__score ${getScoreClass(record.performanceScore)}`}>
                <span className="history-list__score-value">{record.performanceScore}</span>
                <span className="history-list__score-label">{getScoreStatusText(record.performanceScore)}</span>
              </div>

              {/* 时间和信息 */}
              <div className="history-list__info">
                <div className="history-list__time">
                  {formatDate(record.timestamp)}
                </div>
                <div className="history-list__url" title={record.url}>
                  {record.url.length > 40 
                    ? `${record.url.slice(0, 37)}...` 
                    : record.url
                  }
                </div>
              </div>

              {/* 操作按钮 */}
              <div className="history-list__actions">
                {deleteConfirmId === record.id ? (
                  <>
                    <button
                      className="history-list__delete-confirm-btn"
                      onClick={(e) => handleDeleteClick(e, record.id)}
                    >
                      确认
                    </button>
                    <button
                      className="history-list__delete-cancel-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        cancelDeleteConfirm();
                      }}
                    >
                      取消
                    </button>
                  </>
                ) : (
                  <button
                    className="history-list__delete-btn"
                    onClick={(e) => handleDeleteClick(e, record.id)}
                    title="删除记录"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="3,6 5,6 21,6" />
                      <path d="M19,6v14a2,2,0,0,1-2,2H7a2,2,0,0,1-2-2V6M8,6V4a2,2,0,0,1,2-2h4a2,2,0,0,1,2,2v2" />
                    </svg>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* 选中记录详情 */}
        {selectedRecord && (
          <div className="history-list__detail">
            <h4 className="history-list__detail-title">记录详情</h4>
            
            <div className="history-list__detail-section">
              <h5 className="history-list__detail-section-title">基本信息</h5>
              <div className="history-list__detail-items">
                <div className="history-list__detail-item">
                  <span className="history-list__detail-label">时间</span>
                  <span className="history-list__detail-value">
                    {new Date(selectedRecord.timestamp).toLocaleString('zh-CN')}
                  </span>
                </div>
                <div className="history-list__detail-item">
                  <span className="history-list__detail-label">URL</span>
                  <span className="history-list__detail-value history-list__detail-value--url">
                    {selectedRecord.url}
                  </span>
                </div>
                <div className="history-list__detail-item">
                  <span className="history-list__detail-label">资源数量</span>
                  <span className="history-list__detail-value">
                    {selectedRecord.resources.length} 个
                  </span>
                </div>
              </div>
            </div>

            <div className="history-list__detail-section">
              <h5 className="history-list__detail-section-title">核心指标</h5>
              <div className="history-list__detail-items">
                <div className="history-list__detail-item">
                  <span className="history-list__detail-label">LCP</span>
                  <span className="history-list__detail-value">
                    {formatTime(selectedRecord.webVitals.lcp)} {getTimeUnit(selectedRecord.webVitals.lcp)}
                  </span>
                </div>
                <div className="history-list__detail-item">
                  <span className="history-list__detail-label">FCP</span>
                  <span className="history-list__detail-value">
                    {formatTime(selectedRecord.webVitals.fcp)} {getTimeUnit(selectedRecord.webVitals.fcp)}
                  </span>
                </div>
                <div className="history-list__detail-item">
                  <span className="history-list__detail-label">CLS</span>
                  <span className="history-list__detail-value">
                    {selectedRecord.webVitals.cls.toFixed(3)}
                  </span>
                </div>
                <div className="history-list__detail-item">
                  <span className="history-list__detail-label">白屏时间</span>
                  <span className="history-list__detail-value">
                    {formatTime(selectedRecord.metrics.whiteScreenTime)} {getTimeUnit(selectedRecord.metrics.whiteScreenTime)}
                  </span>
                </div>
                <div className="history-list__detail-item">
                  <span className="history-list__detail-label">页面加载时间</span>
                  <span className="history-list__detail-value">
                    {formatTime(selectedRecord.metrics.pageLoadTime)} {getTimeUnit(selectedRecord.metrics.pageLoadTime)}
                  </span>
                </div>
                <div className="history-list__detail-item">
                  <span className="history-list__detail-label">首字节时间</span>
                  <span className="history-list__detail-value">
                    {formatTime(selectedRecord.metrics.firstByteTime)} {getTimeUnit(selectedRecord.metrics.firstByteTime)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default HistoryList;
