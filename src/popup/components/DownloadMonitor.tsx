import React, { useEffect, useState } from 'react';
import { useDownloadMonitorStore } from '../stores/downloadMonitorStore';
import DownloadTaskItem from './DownloadTaskItem';
import { 
  RefreshCw, Play, Pause, Trash2, Settings, Download, CheckCircle, Clock, AlertCircle,
  Loader2, Activity
} from 'lucide-react';
import { formatSpeed } from '@/shared/utils/urlParser';
import { DOWNLOAD_STATUS_LABELS } from '@/shared/constants';

type TabType = 'all' | 'active' | 'waiting' | 'completed' | 'error';

function DownloadMonitor() {
  const {
    activeTasks,
    waitingTasks,
    completedTasks,
    errorTasks,
    globalSpeed,
    taskCounts,
    isMonitoring,
    isLoading,
    error,
    monitorInterval,
    startMonitoring,
    stopMonitoring,
    refreshAll,
    clearError,
    clearCompleted
  } = useDownloadMonitorStore();
  
  const [activeTab, setActiveTab] = useState<TabType>('all');
  
  // 初始化时开始监控
  useEffect(() => {
    startMonitoring(2000);
    return () => stopMonitoring();
  }, []);
  
  const allTasks = [...activeTasks, ...waitingTasks, ...completedTasks, ...errorTasks];
  
  const getTasksByTab = (tab: TabType) => {
    switch (tab) {
      case 'active':
        return activeTasks;
      case 'waiting':
        return waitingTasks;
      case 'completed':
        return completedTasks;
      case 'error':
        return errorTasks;
      default:
        return allTasks;
    }
  };
  
  const filteredTasks = getTasksByTab(activeTab);
  
  const tabs: { key: TabType; label: string; count: number; icon: React.ReactNode }[] = [
    { key: 'all', label: '全部', count: allTasks.length, icon: <Download size={14} /> },
    { key: 'active', label: '下载中', count: activeTasks.length, icon: <Activity size={14} /> },
    { key: 'waiting', label: '等待中', count: waitingTasks.length, icon: <Clock size={14} /> },
    { key: 'completed', label: '已完成', count: completedTasks.length, icon: <CheckCircle size={14} /> },
    { key: 'error', label: '错误', count: errorTasks.length, icon: <AlertCircle size={14} /> }
  ];
  
  const handleToggleMonitoring = () => {
    if (isMonitoring) {
      stopMonitoring();
    } else {
      startMonitoring(monitorInterval);
    }
  };
  
  const handleClearCompleted = () => {
    clearCompleted();
  };
  
  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
      backgroundColor: 'var(--bg-secondary)'
    }}>
      {/* 顶部状态栏 */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '12px 16px',
        backgroundColor: 'var(--bg-white)',
        borderBottom: '1px solid var(--border-lighter)'
      }}>
        {/* 全局速度 */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '16px',
          fontSize: '12px'
        }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px'
          }}>
            <Download size={14} color="var(--color-primary)" />
            <span style={{ color: 'var(--text-secondary)' }}>↓</span>
            <span style={{ 
              color: 'var(--text-primary)',
              fontWeight: 500
            }}>
              {formatSpeed(globalSpeed.download)}
            </span>
          </div>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px'
          }}>
            <span style={{ color: 'var(--text-secondary)' }}>↑</span>
            <span style={{ 
              color: 'var(--text-secondary)',
              fontSize: '11px'
            }}>
              {formatSpeed(globalSpeed.upload)}
            </span>
          </div>
        </div>
        
        {/* 操作按钮 */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px'
        }}>
          {/* 监控状态指示 */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            padding: '4px 8px',
            backgroundColor: isMonitoring ? 'rgba(103, 194, 58, 0.1)' : 'rgba(144, 147, 153, 0.1)',
            borderRadius: '4px',
            fontSize: '11px',
            color: isMonitoring ? 'var(--color-success)' : 'var(--text-secondary)'
          }}>
            {isMonitoring ? (
              <Loader2 size={12} className="animate-spin" />
            ) : (
              <Pause size={12} />
            )}
            <span>{isMonitoring ? '监控中' : '已暂停'}</span>
          </div>
          
          {/* 播放/暂停监控按钮 */}
          <button
            onClick={handleToggleMonitoring}
            title={isMonitoring ? '暂停监控' : '开始监控'}
            style={{
              width: '32px',
              height: '32px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: 'transparent',
              border: 'none',
              borderRadius: 'var(--radius-base)',
              cursor: 'pointer',
              opacity: 0.7,
              transition: 'all 0.2s'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.opacity = '1';
              e.currentTarget.style.backgroundColor = 'var(--fill-light)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.opacity = '0.7';
              e.currentTarget.style.backgroundColor = 'transparent';
            }}
          >
            {isMonitoring ? (
              <Pause size={16} color="var(--text-secondary)" />
            ) : (
              <Play size={16} color="var(--color-primary)" />
            )}
          </button>
          
          {/* 刷新按钮 */}
          <button
            onClick={refreshAll}
            disabled={isLoading}
            title="刷新"
            style={{
              width: '32px',
              height: '32px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: 'transparent',
              border: 'none',
              borderRadius: 'var(--radius-base)',
              cursor: isLoading ? 'not-allowed' : 'pointer',
              opacity: isLoading ? 0.4 : 0.7,
              transition: 'all 0.2s'
            }}
            onMouseEnter={(e) => {
              if (!isLoading) {
                e.currentTarget.style.opacity = '1';
                e.currentTarget.style.backgroundColor = 'var(--fill-light)';
              }
            }}
            onMouseLeave={(e) => {
              if (!isLoading) {
                e.currentTarget.style.opacity = '0.7';
                e.currentTarget.style.backgroundColor = 'transparent';
              }
            }}
          >
            <RefreshCw size={16} color="var(--text-secondary)" className={isLoading ? 'animate-spin' : ''} />
          </button>
          
          {/* 清空已完成按钮 */}
          {(completedTasks.length > 0 || errorTasks.length > 0) && (
            <button
              onClick={handleClearCompleted}
              title="清空已完成"
              style={{
                width: '32px',
                height: '32px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: 'transparent',
                border: 'none',
                borderRadius: 'var(--radius-base)',
                cursor: 'pointer',
                opacity: 0.7,
                transition: 'all 0.2s'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.opacity = '1';
                e.currentTarget.style.backgroundColor = 'rgba(245, 108, 108, 0.1)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.opacity = '0.7';
                e.currentTarget.style.backgroundColor = 'transparent';
              }}
            >
              <Trash2 size={16} color="var(--color-danger)" />
            </button>
          )}
        </div>
      </div>
      
      {/* 错误提示 */}
      {error && (
        <div style={{
          padding: '8px 16px',
          backgroundColor: 'rgba(245, 108, 108, 0.1)',
          borderBottom: '1px solid rgba(245, 108, 108, 0.2)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: '12px',
          color: 'var(--color-danger)'
        }}>
          <span>{error}</span>
          <button
            onClick={clearError}
            style={{
              padding: '2px 8px',
              backgroundColor: 'transparent',
              border: '1px solid var(--color-danger)',
              borderRadius: '4px',
              color: 'var(--color-danger)',
              fontSize: '11px',
              cursor: 'pointer',
              opacity: 0.8
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.opacity = '1';
            }}
          >
            关闭
          </button>
        </div>
      )}
      
      {/* 标签页导航 */}
      <div style={{
        display: 'flex',
        padding: '8px 12px 0',
        backgroundColor: 'var(--bg-white)',
        borderBottom: '1px solid var(--border-lighter)',
        gap: '4px'
      }}>
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 14px',
              fontSize: '12px',
              fontWeight: activeTab === tab.key ? 500 : 400,
              color: activeTab === tab.key ? 'var(--color-primary)' : 'var(--text-secondary)',
              backgroundColor: 'transparent',
              border: 'none',
              borderBottom: activeTab === tab.key ? '2px solid var(--color-primary)' : '2px solid transparent',
              cursor: 'pointer',
              transition: 'all 0.2s',
              marginBottom: '-1px'
            }}
            onMouseEnter={(e) => {
              if (activeTab !== tab.key) {
                e.currentTarget.style.color = 'var(--text-primary)';
              }
            }}
            onMouseLeave={(e) => {
              if (activeTab !== tab.key) {
                e.currentTarget.style.color = 'var(--text-secondary)';
              }
            }}
          >
            {tab.icon}
            <span>{tab.label}</span>
            {tab.count > 0 && (
              <span style={{
                padding: '1px 6px',
                backgroundColor: activeTab === tab.key 
                  ? 'rgba(64, 158, 255, 0.2)' 
                  : 'var(--fill-light)',
                borderRadius: '10px',
                fontSize: '10px',
                fontWeight: 500,
                color: activeTab === tab.key ? 'var(--color-primary)' : 'var(--text-secondary)',
                minWidth: '18px',
                textAlign: 'center'
              }}>
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>
      
      {/* 任务列表 */}
      <div style={{
        flex: 1,
        overflowY: 'auto',
        padding: '12px 16px'
      }}>
        {isLoading && filteredTasks.length === 0 ? (
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '40px 20px',
            color: 'var(--text-secondary)'
          }}>
            <Loader2 size={32} className="animate-spin" style={{ marginBottom: '12px', opacity: 0.5 }} />
            <span style={{ fontSize: '13px' }}>加载中...</span>
          </div>
        ) : filteredTasks.length === 0 ? (
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '40px 20px',
            color: 'var(--text-secondary)'
          }}>
            <Download size={40} style={{ marginBottom: '12px', opacity: 0.3 }} />
            <span style={{ fontSize: '13px', marginBottom: '4px' }}>暂无下载任务</span>
            <span style={{ fontSize: '11px', opacity: 0.7 }}>
              {activeTab === 'all' 
                ? '捕获链接后点击发送下载' 
                : `当前${DOWNLOAD_STATUS_LABELS[activeTab] || activeTab}列表为空`
              }
            </span>
          </div>
        ) : (
          filteredTasks.map((task) => (
            <DownloadTaskItem key={task.gid} task={task} />
          ))
        )}
      </div>
      
      {/* 底部统计 */}
      {allTasks.length > 0 && (
        <div style={{
          padding: '8px 16px',
          backgroundColor: 'var(--bg-white)',
          borderTop: '1px solid var(--border-lighter)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontSize: '11px',
          color: 'var(--text-secondary)'
        }}>
          <span>共 {allTasks.length} 个任务</span>
          <div style={{ display: 'flex', gap: '16px' }}>
            <span>下载中: {activeTasks.length}</span>
            <span>已完成: {completedTasks.length}</span>
            {errorTasks.length > 0 && (
              <span style={{ color: 'var(--color-danger)' }}>错误: {errorTasks.length}</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default DownloadMonitor;
