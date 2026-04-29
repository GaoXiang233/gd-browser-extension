import React, { useEffect, useState } from 'react';
import type { FileCategory } from '@/shared/types';
import DownloadHistoryItem from './DownloadHistoryItem';
import { Search, Filter, Trash2, RefreshCw, History, CheckCircle2, XCircle, File } from 'lucide-react';
import { useDownloadHistoryStore } from '../stores/downloadHistoryStore';
import { FILE_CATEGORY_LABELS } from '@/shared/constants';

const CATEGORY_FILTERS: (FileCategory | 'all')[] = [
  'all', 'video', 'audio', 'archive', 'document', 'image', 'executable', 'other'
];

const STATUS_FILTERS: { value: 'all' | 'success' | 'failed'; label: string; icon: React.ReactNode }[] = [
  { value: 'all', label: '全部', icon: <File size={12} /> },
  { value: 'success', label: '成功', icon: <CheckCircle2 size={12} /> },
  { value: 'failed', label: '失败', icon: <XCircle size={12} /> }
];

function DownloadHistory() {
  const {
    filteredItems,
    isLoading,
    error,
    stats,
    searchQuery,
    categoryFilter,
    statusFilter,
    loadHistory,
    loadStats,
    setSearchQuery,
    setCategoryFilter,
    setStatusFilter,
    clearAll,
    clearError
  } = useDownloadHistoryStore();

  const [showClearConfirm, setShowClearConfirm] = useState(false);

  useEffect(() => {
    loadHistory();
    loadStats();
  }, []);

  useEffect(() => {
    if (error) {
      const timer = setTimeout(clearError, 3000);
      return () => clearTimeout(timer);
    }
  }, [error, clearError]);

  const handleRefresh = () => {
    loadHistory();
    loadStats();
  };

  const handleClearAll = async () => {
    await clearAll();
    setShowClearConfirm(false);
  };

  const renderStats = () => {
    if (!stats) return null;

    return (
      <div style={{
        padding: 'var(--space-md)',
        borderBottom: '1px solid var(--border-lighter)',
        backgroundColor: 'var(--fill-extra-light)',
        display: 'grid',
        gridTemplateColumns: 'repeat(3, 1fr)',
        gap: 'var(--space-sm)'
      }}>
        <div style={{
          textAlign: 'center',
          padding: '8px',
          backgroundColor: 'var(--background)',
          borderRadius: 'var(--radius-base)'
        }}>
          <div style={{ fontSize: '18px', fontWeight: 600, color: 'var(--color-primary)' }}>
            {stats.total}
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
            总记录
          </div>
        </div>
        <div style={{
          textAlign: 'center',
          padding: '8px',
          backgroundColor: 'var(--background)',
          borderRadius: 'var(--radius-base)'
        }}>
          <div style={{ fontSize: '18px', fontWeight: 600, color: 'var(--color-success)' }}>
            {stats.success}
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
            成功
          </div>
        </div>
        <div style={{
          textAlign: 'center',
          padding: '8px',
          backgroundColor: 'var(--background)',
          borderRadius: 'var(--radius-base)'
        }}>
          <div style={{ fontSize: '18px', fontWeight: 600, color: stats.failed > 0 ? 'var(--color-danger)' : 'var(--text-secondary)' }}>
            {stats.failed}
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
            失败
          </div>
        </div>
      </div>
    );
  };

  const renderEmpty = () => (
    <div style={{
      flex: 1,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      color: 'var(--text-secondary)',
      gap: 'var(--space-md)',
      padding: 'var(--space-xl)'
    }}>
      <History size={48} style={{ opacity: 0.3 }} />
      <div style={{ fontSize: '14px' }}>暂无下载历史</div>
      <div style={{ fontSize: '12px', color: 'var(--text-placeholder)', textAlign: 'center' }}>
        下载的文件会自动记录到历史中
      </div>
    </div>
  );

  const renderNoMatch = () => (
    <div style={{
      flex: 1,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      color: 'var(--text-secondary)',
      gap: 'var(--space-md)',
      padding: 'var(--space-xl)'
    }}>
      <Search size={48} style={{ opacity: 0.3 }} />
      <div style={{ fontSize: '14px' }}>没有找到匹配的记录</div>
      <div style={{ fontSize: '12px', color: 'var(--text-placeholder)' }}>
        尝试调整搜索条件或筛选器
      </div>
    </div>
  );

  const hasFilter = searchQuery !== '' || categoryFilter !== 'all' || statusFilter !== 'all';

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
      {/* Stats */}
      {renderStats()}

      {/* Error Toast */}
      {error && (
        <div style={{
          padding: '8px var(--space-md)',
          backgroundColor: 'rgba(239, 68, 68, 0.1)',
          color: 'var(--color-danger)',
          fontSize: '12px',
          borderBottom: '1px solid rgba(239, 68, 68, 0.2)'
        }}>
          {error}
        </div>
      )}

      {/* Filters Header */}
      <div style={{
        padding: '8px var(--space-md)',
        borderBottom: '1px solid var(--border-lighter)',
        backgroundColor: 'var(--fill-extra-light)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <Filter size={14} color="var(--text-secondary)" />
          <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>筛选</span>
        </div>
        <div style={{ display: 'flex', gap: '4px' }}>
          <button
            onClick={handleRefresh}
            style={{
              padding: '4px 8px',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              backgroundColor: 'transparent',
              border: '1px solid var(--border-base)',
              borderRadius: 'var(--radius-base)',
              cursor: 'pointer',
              fontSize: '11px',
              color: 'var(--text-secondary)',
              transition: 'all 0.2s'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = 'var(--fill-light)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = 'transparent';
            }}
          >
            <RefreshCw size={12} />
            刷新
          </button>
          <button
            onClick={() => setShowClearConfirm(true)}
            style={{
              padding: '4px 8px',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              backgroundColor: 'transparent',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              borderRadius: 'var(--radius-base)',
              cursor: 'pointer',
              fontSize: '11px',
              color: 'var(--color-danger)',
              transition: 'all 0.2s'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.1)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = 'transparent';
            }}
          >
            <Trash2 size={12} />
            清空
          </button>
        </div>
      </div>

      {/* Status Filter */}
      <div style={{
        padding: '6px var(--space-md)',
        borderBottom: '1px solid var(--border-lighter)',
        display: 'flex',
        gap: '4px',
        backgroundColor: 'var(--background)'
      }}>
        {STATUS_FILTERS.map(filter => (
          <button
            key={filter.value}
            onClick={() => setStatusFilter(filter.value)}
            style={{
              padding: '4px 10px',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '11px',
              borderRadius: '12px',
              border: statusFilter === filter.value ? 'none' : '1px solid var(--border-base)',
              backgroundColor: statusFilter === filter.value ? 'var(--color-primary)' : 'transparent',
              color: statusFilter === filter.value ? 'white' : 'var(--text-secondary)',
              cursor: 'pointer',
              transition: 'all 0.2s'
            }}
          >
            {filter.icon}
            {filter.label}
          </button>
        ))}
      </div>

      {/* Category Filter */}
      <div style={{
        padding: '6px var(--space-md)',
        borderBottom: '1px solid var(--border-lighter)',
        display: 'flex',
        gap: '4px',
        flexWrap: 'wrap',
        backgroundColor: 'var(--background)'
      }}>
        {CATEGORY_FILTERS.map(cat => (
          <button
            key={cat}
            onClick={() => setCategoryFilter(cat)}
            style={{
              padding: '3px 8px',
              fontSize: '11px',
              borderRadius: '10px',
              border: categoryFilter === cat ? 'none' : '1px solid var(--border-base)',
              backgroundColor: categoryFilter === cat ? 'var(--color-info)' : 'transparent',
              color: categoryFilter === cat ? 'white' : 'var(--text-secondary)',
              cursor: 'pointer',
              transition: 'all 0.2s'
            }}
          >
            {cat === 'all' ? '全部' : FILE_CATEGORY_LABELS[cat as FileCategory]}
          </button>
        ))}
      </div>

      {/* Search Bar */}
      <div style={{
        padding: 'var(--space-md)',
        borderBottom: '1px solid var(--border-lighter)',
        display: 'flex',
        gap: 'var(--space-sm)',
        alignItems: 'center',
        backgroundColor: 'var(--background)'
      }}>
        <div style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          gap: 'var(--space-sm)',
          padding: '6px 12px',
          backgroundColor: 'var(--fill-light)',
          borderRadius: 'var(--radius-base)',
          border: '1px solid var(--border-lighter)'
        }}>
          <Search size={16} color="var(--text-placeholder)" />
          <input
            type="text"
            placeholder="搜索文件名或 URL..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              flex: 1,
              border: 'none',
              backgroundColor: 'transparent',
              fontSize: '13px',
              color: 'var(--text-primary)'
            }}
          />
        </div>
      </div>

      {/* Clear Confirmation Modal */}
      {showClearConfirm && (
        <div style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 100
        }}>
          <div style={{
            backgroundColor: 'var(--background)',
            borderRadius: 'var(--radius-base)',
            padding: 'var(--space-md)',
            margin: 'var(--space-md)',
            maxWidth: '300px',
            width: '100%',
            boxShadow: '0 8px 32px rgba(0, 0, 0, 0.2)'
          }}>
            <div style={{
              fontSize: '14px',
              fontWeight: 600,
              color: 'var(--text-primary)',
              marginBottom: 'var(--space-sm)'
            }}>
              确认清空历史记录？
            </div>
            <div style={{
              fontSize: '12px',
              color: 'var(--text-secondary)',
              marginBottom: 'var(--space-md)'
            }}>
              此操作将删除所有下载历史记录，且无法恢复。
            </div>
            <div style={{
              display: 'flex',
              gap: 'var(--space-sm)',
              justifyContent: 'flex-end'
            }}>
              <button
                onClick={() => setShowClearConfirm(false)}
                style={{
                  padding: '6px 16px',
                  fontSize: '12px',
                  border: '1px solid var(--border-base)',
                  borderRadius: 'var(--radius-base)',
                  backgroundColor: 'transparent',
                  color: 'var(--text-secondary)',
                  cursor: 'pointer'
                }}
              >
                取消
              </button>
              <button
                onClick={handleClearAll}
                style={{
                  padding: '6px 16px',
                  fontSize: '12px',
                  border: 'none',
                  borderRadius: 'var(--radius-base)',
                  backgroundColor: 'var(--color-danger)',
                  color: 'white',
                  cursor: 'pointer'
                }}
              >
                确认清空
              </button>
            </div>
          </div>
        </div>
      )}

      {/* History List */}
      <div style={{
        flex: 1,
        overflowY: 'auto',
        padding: 'var(--space-sm)'
      }}>
        {isLoading && filteredItems.length === 0 ? (
          <div style={{
            padding: 'var(--space-xl)',
            textAlign: 'center',
            color: 'var(--text-secondary)',
            fontSize: '13px'
          }}>
            加载中...
          </div>
        ) : filteredItems.length === 0 && !hasFilter ? (
          renderEmpty()
        ) : filteredItems.length === 0 && hasFilter ? (
          renderNoMatch()
        ) : (
          filteredItems.map(item => (
            <DownloadHistoryItem key={item.id} item={item} />
          ))
        )}
      </div>
    </div>
  );
}

export default DownloadHistory;
