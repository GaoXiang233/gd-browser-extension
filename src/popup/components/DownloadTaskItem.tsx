import React from 'react';
import type { DownloadTask } from '@/shared/types';
import { useDownloadMonitorStore } from '../stores/downloadMonitorStore';
import { formatETA, formatSpeed, formatFileSize } from '@/shared/utils/urlParser';
import { 
  Play, Pause, Trash2, File, FileArchive, Video, Music, FileText, Image, Package,
  CheckCircle, AlertCircle, Loader2, XCircle
} from 'lucide-react';
import { DOWNLOAD_STATUS_COLORS, FILE_CATEGORY_LABELS } from '@/shared/constants';
import { getFileCategory, getFileExtension } from '@/shared/utils/urlParser';

interface DownloadTaskItemProps {
  task: DownloadTask;
}

function DownloadTaskItem({ task }: DownloadTaskItemProps) {
  const { pauseTask, resumeTask, removeTask } = useDownloadMonitorStore();
  
  const fileExt = getFileExtension(task.filename);
  const fileCategory = getFileCategory(fileExt);
  
  const getFileIcon = (category: string) => {
    switch (category) {
      case 'video':
        return <Video size={18} color="var(--color-primary)" />;
      case 'audio':
        return <Music size={18} color="var(--color-success)" />;
      case 'archive':
        return <FileArchive size={18} color="var(--color-warning)" />;
      case 'document':
        return <FileText size={18} color="var(--color-danger)" />;
      case 'image':
        return <Image size={18} color="var(--color-info)" />;
      case 'executable':
        return <Package size={18} color="var(--text-secondary)" />;
      default:
        return <File size={18} color="var(--text-secondary)" />;
    }
  };
  
  const getStatusIcon = () => {
    switch (task.status) {
      case 'active':
        return <Loader2 size={14} className="animate-spin" style={{ color: DOWNLOAD_STATUS_COLORS.active }} />;
      case 'waiting':
        return <Loader2 size={14} style={{ color: DOWNLOAD_STATUS_COLORS.waiting }} />;
      case 'paused':
        return <Pause size={14} color={DOWNLOAD_STATUS_COLORS.paused} />;
      case 'complete':
        return <CheckCircle size={14} color={DOWNLOAD_STATUS_COLORS.complete} />;
      case 'error':
        return <AlertCircle size={14} color={DOWNLOAD_STATUS_COLORS.error} />;
      case 'removed':
        return <XCircle size={14} color={DOWNLOAD_STATUS_COLORS.removed} />;
      default:
        return <File size={14} color="var(--text-secondary)" />;
    }
  };
  
  const getStatusColor = () => {
    return DOWNLOAD_STATUS_COLORS[task.status] || 'var(--text-secondary)';
  };
  
  const canPause = task.status === 'active' || task.status === 'waiting';
  const canResume = task.status === 'paused';
  const canRemove = task.status !== 'removed';
  
  const handlePause = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await pauseTask(task.gid);
    } catch {
      // 错误已在 store 中处理
    }
  };
  
  const handleResume = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await resumeTask(task.gid);
    } catch {
      // 错误已在 store 中处理
    }
  };
  
  const handleRemove = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await removeTask(task.gid, true);
    } catch {
      // 错误已在 store 中处理
    }
  };
  
  // 进度条颜色
  const progressColor = getStatusColor();
  
  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      gap: '8px',
      padding: '12px',
      marginBottom: '8px',
      backgroundColor: 'var(--bg-white)',
      border: '1px solid var(--border-lighter)',
      borderRadius: 'var(--radius-base)',
      transition: 'all 0.2s'
    }}>
      {/* 顶部：文件名和状态 */}
      <div style={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: '10px'
      }}>
        {/* 文件图标 */}
        <div style={{ flexShrink: 0, marginTop: '2px' }}>
          {getFileIcon(fileCategory)}
        </div>
        
        {/* 文件名和信息 */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{
            fontSize: '13px',
            fontWeight: 500,
            color: 'var(--text-primary)',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            marginBottom: '4px'
          }}>
            {task.filename}
          </div>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            flexWrap: 'wrap'
          }}>
            {/* 状态标签 */}
            <span style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '11px',
              padding: '2px 6px',
              backgroundColor: 'var(--fill-light)',
              borderRadius: '4px',
              color: getStatusColor()
            }}>
              {getStatusIcon()}
              {task.statusText}
            </span>
            
            {/* 文件大小 */}
            {task.totalLength > 0 && (
              <span style={{
                fontSize: '11px',
                color: 'var(--text-secondary)'
              }}>
                {formatFileSize(task.totalLength)}
              </span>
            )}
            
            {/* 分类标签 */}
            <span style={{
              fontSize: '10px',
              padding: '2px 6px',
              backgroundColor: 'var(--fill-light)',
              borderRadius: '4px',
              color: 'var(--text-secondary)',
              textTransform: 'capitalize'
            }}>
              {FILE_CATEGORY_LABELS[fileCategory as keyof typeof FILE_CATEGORY_LABELS] || 'Other'}
            </span>
          </div>
        </div>
        
        {/* 操作按钮 */}
        <div style={{
          display: 'flex',
          gap: '4px',
          flexShrink: 0
        }}>
          {canPause && (
            <button
              onClick={handlePause}
              title="暂停"
              style={{
                width: '28px',
                height: '28px',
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
              <Pause size={16} color="var(--text-secondary)" />
            </button>
          )}
          
          {canResume && (
            <button
              onClick={handleResume}
              title="继续"
              style={{
                width: '28px',
                height: '28px',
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
              <Play size={16} color="var(--color-primary)" />
            </button>
          )}
          
          {canRemove && (
            <button
              onClick={handleRemove}
              title="移除"
              style={{
                width: '28px',
                height: '28px',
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
      
      {/* 进度条（仅活跃任务显示） */}
      {(task.status === 'active' || task.status === 'paused' || task.status === 'waiting') && task.totalLength > 0 && (
        <div style={{
          marginTop: '4px'
        }}>
          {/* 进度条 */}
          <div style={{
            height: '6px',
            backgroundColor: 'var(--fill-light)',
            borderRadius: '3px',
            overflow: 'hidden',
            marginBottom: '6px'
          }}>
            <div style={{
              height: '100%',
              width: `${task.progress}%`,
              backgroundColor: progressColor,
              borderRadius: '3px',
              transition: 'width 0.3s ease'
            }} />
          </div>
          
          {/* 进度信息 */}
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: '11px',
            color: 'var(--text-secondary)'
          }}>
            <span>{task.formattedCompleted} / {task.formattedTotal} ({task.progress}%)</span>
            <div style={{ display: 'flex', gap: '12px' }}>
              {task.status === 'active' && (
                <>
                  <span style={{ color: 'var(--color-primary)' }}>
                    {formatSpeed(task.downloadSpeed)}
                  </span>
                  {task.eta !== undefined && task.eta > 0 && (
                    <span>
                      剩余: {formatETA(task.eta)}
                    </span>
                  )}
                </>
              )}
              {task.connections > 0 && (
                <span>连接: {task.connections}</span>
              )}
            </div>
          </div>
        </div>
      )}
      
      {/* 错误信息 */}
      {task.errorMessage && (
        <div style={{
          padding: '6px 10px',
          backgroundColor: 'rgba(245, 108, 108, 0.1)',
          border: '1px solid rgba(245, 108, 108, 0.3)',
          borderRadius: '4px',
          fontSize: '11px',
          color: 'var(--color-danger)',
          marginTop: '4px'
        }}>
          <div style={{ fontWeight: 500, marginBottom: '2px' }}>下载失败</div>
          <div style={{ opacity: 0.9 }}>{task.errorMessage}</div>
        </div>
      )}
    </div>
  );
}

export default DownloadTaskItem;
