import React, { useState } from 'react';
import type { DownloadHistoryItem as DownloadHistoryItemType, FileCategory } from '@/shared/types';
import { useDownloadHistoryStore } from '../stores/downloadHistoryStore';
import { Trash2, File, FileArchive, Video, Music, FileText, Image, Package, RotateCcw, ExternalLink } from 'lucide-react';
import { formatFileSize } from '@/shared/utils/fileSize';
import { FILE_CATEGORY_LABELS } from '@/shared/constants';

interface DownloadHistoryItemProps {
  item: DownloadHistoryItemType;
}

function DownloadHistoryItem({ item }: DownloadHistoryItemProps) {
  const { removeItem, resendDownload } = useDownloadHistoryStore();
  const [isResending, setIsResending] = useState(false);

  const getFileIcon = (category: FileCategory) => {
    switch (category) {
      case 'video':
        return <Video size={20} color="var(--color-primary)" />;
      case 'audio':
        return <Music size={20} color="var(--color-success)" />;
      case 'archive':
        return <FileArchive size={20} color="var(--color-warning)" />;
      case 'document':
        return <FileText size={20} color="var(--color-danger)" />;
      case 'image':
        return <Image size={20} color="var(--color-info)" />;
      case 'executable':
        return <Package size={20} color="var(--text-secondary)" />;
      default:
        return <File size={20} color="var(--text-secondary)" />;
    }
  };

  const formatDate = (timestamp: number) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);
    
    if (diffMins < 1) return '刚刚';
    if (diffMins < 60) return `${diffMins}分钟前`;
    if (diffHours < 24) return `${diffHours}小时前`;
    if (diffDays < 7) return `${diffDays}天前`;
    
    return date.toLocaleDateString('zh-CN', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const handleResend = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isResending) return;
    
    setIsResending(true);
    try {
      await resendDownload(item.id);
    } catch (error) {
      console.error('Failed to resend:', error);
    } finally {
      setIsResending(false);
    }
  };

  const handleRemove = (e: React.MouseEvent) => {
    e.stopPropagation();
    removeItem(item.id);
  };

  const openUrl = (e: React.MouseEvent) => {
    e.stopPropagation();
    window.open(item.url, '_blank');
  };

  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      gap: 'var(--space-md)',
      padding: 'var(--space-md)',
      marginBottom: 'var(--space-xs)',
      backgroundColor: 'transparent',
      border: '1px solid var(--border-lighter)',
      borderRadius: 'var(--radius-base)',
      transition: 'all 0.2s'
    }}
    onMouseEnter={(e) => {
      e.currentTarget.style.backgroundColor = 'var(--fill-lighter)';
    }}
    onMouseLeave={(e) => {
      e.currentTarget.style.backgroundColor = 'transparent';
    }}
    >
      {/* File Icon */}
      <div style={{ flexShrink: 0 }}>
        {getFileIcon(item.category)}
      </div>

      {/* File Info */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{
          fontSize: '13px',
          fontWeight: 500,
          color: 'var(--text-primary)',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          display: 'flex',
          alignItems: 'center',
          gap: '6px'
        }}>
          <span style={{
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap'
          }}>
            {item.filename}
          </span>
          {/* Status Badge */}
          <span style={{
            fontSize: '10px',
            padding: '2px 6px',
            borderRadius: '4px',
            backgroundColor: item.success ? 'rgba(34, 197, 94, 0.1)' : 'rgba(239, 68, 68, 0.1)',
            color: item.success ? 'var(--color-success)' : 'var(--color-danger)',
            flexShrink: 0
          }}>
            {item.success ? '成功' : item.error || '失败'}
          </span>
        </div>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          marginTop: '2px',
          flexWrap: 'wrap'
        }}>
          {item.size !== null && (
            <span style={{
              fontSize: '11px',
              color: 'var(--text-secondary)'
            }}>
              {formatFileSize(item.size)}
            </span>
          )}
          <span style={{
            fontSize: '10px',
            padding: '2px 6px',
            backgroundColor: 'var(--fill-light)',
            borderRadius: '4px',
            color: 'var(--text-secondary)',
            textTransform: 'capitalize'
          }}>
            {FILE_CATEGORY_LABELS[item.category]}
          </span>
          <span style={{
            fontSize: '11px',
            color: 'var(--text-tertiary)'
          }}>
            {formatDate(item.sentAt)}
          </span>
        </div>
      </div>

      {/* Action Buttons */}
      <div style={{
        display: 'flex',
        gap: '4px',
        flexShrink: 0
      }}>
        {/* Open URL */}
        <button
          onClick={openUrl}
          title="打开链接"
          style={{
            width: '24px',
            height: '24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: 'transparent',
            border: 'none',
            borderRadius: 'var(--radius-base)',
            cursor: 'pointer',
            opacity: 0.6,
            transition: 'all 0.2s'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.opacity = '1';
            e.currentTarget.style.backgroundColor = 'var(--fill-light)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.opacity = '0.6';
            e.currentTarget.style.backgroundColor = 'transparent';
          }}
        >
          <ExternalLink size={14} color="var(--text-secondary)" />
        </button>

        {/* Resend */}
        <button
          onClick={handleResend}
          disabled={isResending}
          title="重新下载"
          style={{
            width: '24px',
            height: '24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: 'transparent',
            border: 'none',
            borderRadius: 'var(--radius-base)',
            cursor: isResending ? 'not-allowed' : 'pointer',
            opacity: isResending ? '0.3' : '0.6',
            transition: 'all 0.2s'
          }}
          onMouseEnter={(e) => {
            if (!isResending) {
              e.currentTarget.style.opacity = '1';
              e.currentTarget.style.backgroundColor = 'rgba(16, 185, 129, 0.1)';
            }
          }}
          onMouseLeave={(e) => {
            if (!isResending) {
              e.currentTarget.style.opacity = '0.6';
              e.currentTarget.style.backgroundColor = 'transparent';
            }
          }}
        >
          <RotateCcw 
            size={14} 
            color="var(--color-success)" 
            style={{ animation: isResending ? 'spin 1s linear infinite' : 'none' }}
          />
        </button>

        {/* Delete */}
        <button
          onClick={handleRemove}
          title="删除"
          style={{
            width: '24px',
            height: '24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: 'transparent',
            border: 'none',
            borderRadius: 'var(--radius-base)',
            cursor: 'pointer',
            opacity: 0.6,
            transition: 'all 0.2s'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.opacity = '1';
            e.currentTarget.style.backgroundColor = 'var(--fill-light)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.opacity = '0.6';
            e.currentTarget.style.backgroundColor = 'transparent';
          }}
        >
          <Trash2 size={14} color="var(--color-danger)" />
        </button>
      </div>
    </div>
  );
}

export default DownloadHistoryItem;
