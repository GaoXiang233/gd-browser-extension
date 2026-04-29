import React, { useEffect, useState } from 'react';
import { useLinkStore } from './stores/linkStore';
import { useDownloadMonitorStore } from './stores/downloadMonitorStore';
import { useDownloadHistoryStore } from './stores/downloadHistoryStore';
import Header from './components/Header';
import LinkList from './components/LinkList';
import Footer from './components/Footer';
import DownloadMonitor from './components/DownloadMonitor';
import DownloadHistory from './components/DownloadHistory';
import { Link as LinkIcon, Download, Activity, History } from 'lucide-react';
import type { FileCategory } from '@/shared/types';

type ViewType = 'capture' | 'monitor' | 'history';

function App() {
  const { loadLinks, checkConnection, addLink, links, searchQuery, categoryFilter } = useLinkStore();
  const { taskCounts } = useDownloadMonitorStore();
  const { stats } = useDownloadHistoryStore();
  const [activeView, setActiveView] = useState<ViewType>('capture');

  useEffect(() => {
    loadLinks();
    checkConnection();

    // 每 5 秒检查一次连接状态
    const interval = setInterval(checkConnection, 5000);
    return () => clearInterval(interval);
  }, [loadLinks, checkConnection]);

  // 监听网络嗅探捕获的链接
  useEffect(() => {
    const handleMessage = (message: any) => {
      if (message.action === 'networkCapturedLink' && message.link) {
        // 检查是否已存在（避免重复）
        const exists = links.some(l => l.url === message.link.url);
        if (!exists) {
          addLink(message.link);
        }
      }
    };

    chrome.runtime.onMessage.addListener(handleMessage);
    return () => {
      chrome.runtime.onMessage.removeListener(handleMessage);
    };
  }, [links, addLink]);

  // 过滤链接（关键词搜索 + 分类筛选）
  const filteredLinks = links.filter(link => {
    // 分类筛选
    if (categoryFilter !== 'all' && link.category !== categoryFilter) {
      return false;
    }

    // 关键词搜索
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      return (
        link.filename.toLowerCase().includes(query) ||
        link.url.toLowerCase().includes(query)
      );
    }

    return true;
  });

  const totalActiveTasks = taskCounts.active + taskCounts.waiting;

  return (
    <div style={{ 
      display: 'flex', 
      flexDirection: 'column', 
      height: '100%',
      backgroundColor: 'var(--bg-secondary)'
    }}>
      {/* 顶部导航栏 */}
      <div style={{
        display: 'flex',
        backgroundColor: 'var(--bg-white)',
        borderBottom: '1px solid var(--border-lighter)'
      }}>
        <button
          onClick={() => setActiveView('capture')}
          style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            padding: '12px 16px',
            fontSize: '13px',
            fontWeight: activeView === 'capture' ? 600 : 500,
            color: activeView === 'capture' ? 'var(--color-primary)' : 'var(--text-secondary)',
            backgroundColor: 'transparent',
            border: 'none',
            borderBottom: activeView === 'capture' ? '2px solid var(--color-primary)' : '2px solid transparent',
            cursor: 'pointer',
            transition: 'all 0.2s'
          }}
          onMouseEnter={(e) => {
            if (activeView !== 'capture') {
              e.currentTarget.style.color = 'var(--text-primary)';
              e.currentTarget.style.backgroundColor = 'var(--fill-lighter)';
            }
          }}
          onMouseLeave={(e) => {
            if (activeView !== 'capture') {
              e.currentTarget.style.color = 'var(--text-secondary)';
              e.currentTarget.style.backgroundColor = 'transparent';
            }
          }}
        >
          <LinkIcon size={16} />
          <span>链接捕获</span>
          {links.length > 0 && (
            <span style={{
              padding: '1px 6px',
              backgroundColor: activeView === 'capture' 
                ? 'rgba(64, 158, 255, 0.2)' 
                : 'var(--fill-light)',
              borderRadius: '10px',
              fontSize: '10px',
              fontWeight: 500,
              color: activeView === 'capture' ? 'var(--color-primary)' : 'var(--text-secondary)',
              minWidth: '18px',
              textAlign: 'center'
            }}>
              {links.length}
            </span>
          )}
        </button>
        
        <div style={{
          width: '1px',
          backgroundColor: 'var(--border-lighter)',
          margin: '8px 0'
        }} />
        
        <button
          onClick={() => setActiveView('monitor')}
          style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            padding: '12px 16px',
            fontSize: '13px',
            fontWeight: activeView === 'monitor' ? 600 : 500,
            color: activeView === 'monitor' ? 'var(--color-primary)' : 'var(--text-secondary)',
            backgroundColor: 'transparent',
            border: 'none',
            borderBottom: activeView === 'monitor' ? '2px solid var(--color-primary)' : '2px solid transparent',
            cursor: 'pointer',
            transition: 'all 0.2s'
          }}
          onMouseEnter={(e) => {
            if (activeView !== 'monitor') {
              e.currentTarget.style.color = 'var(--text-primary)';
              e.currentTarget.style.backgroundColor = 'var(--fill-lighter)';
            }
          }}
          onMouseLeave={(e) => {
            if (activeView !== 'monitor') {
              e.currentTarget.style.color = 'var(--text-secondary)';
              e.currentTarget.style.backgroundColor = 'transparent';
            }
          }}
        >
          <Activity size={16} />
          <span>下载监控</span>
          {totalActiveTasks > 0 && (
            <span style={{
              padding: '1px 6px',
              backgroundColor: activeView === 'monitor' 
                ? 'rgba(64, 158, 255, 0.2)' 
                : 'rgba(230, 162, 60, 0.1)',
              borderRadius: '10px',
              fontSize: '10px',
              fontWeight: 500,
              color: activeView === 'monitor' ? 'var(--color-primary)' : 'var(--color-warning)',
              minWidth: '18px',
              textAlign: 'center'
            }}>
              {totalActiveTasks}
            </span>
          )}
        </button>
        
        <div style={{
          width: '1px',
          backgroundColor: 'var(--border-lighter)',
          margin: '8px 0'
        }} />
        
        <button
          onClick={() => setActiveView('history')}
          style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            padding: '12px 16px',
            fontSize: '13px',
            fontWeight: activeView === 'history' ? 600 : 500,
            color: activeView === 'history' ? 'var(--color-primary)' : 'var(--text-secondary)',
            backgroundColor: 'transparent',
            border: 'none',
            borderBottom: activeView === 'history' ? '2px solid var(--color-primary)' : '2px solid transparent',
            cursor: 'pointer',
            transition: 'all 0.2s'
          }}
          onMouseEnter={(e) => {
            if (activeView !== 'history') {
              e.currentTarget.style.color = 'var(--text-primary)';
              e.currentTarget.style.backgroundColor = 'var(--fill-lighter)';
            }
          }}
          onMouseLeave={(e) => {
            if (activeView !== 'history') {
              e.currentTarget.style.color = 'var(--text-secondary)';
              e.currentTarget.style.backgroundColor = 'transparent';
            }
          }}
        >
          <History size={16} />
          <span>历史记录</span>
          {stats && stats.total > 0 && (
            <span style={{
              padding: '1px 6px',
              backgroundColor: activeView === 'history' 
                ? 'rgba(64, 158, 255, 0.2)' 
                : 'var(--fill-light)',
              borderRadius: '10px',
              fontSize: '10px',
              fontWeight: 500,
              color: activeView === 'history' ? 'var(--color-primary)' : 'var(--text-secondary)',
              minWidth: '18px',
              textAlign: 'center'
            }}>
              {stats.total}
            </span>
          )}
        </button>
      </div>
      
      {/* 内容区域 */}
      <div style={{
        flex: 1,
        overflow: 'hidden'
      }}>
        {activeView === 'capture' ? (
          <div style={{ 
            display: 'flex', 
            flexDirection: 'column', 
            height: '100%',
            backgroundColor: 'var(--bg-white)'
          }}>
            <Header />
            <LinkList links={filteredLinks} />
            <Footer />
          </div>
        ) : activeView === 'monitor' ? (
          <DownloadMonitor />
        ) : (
          <DownloadHistory />
        )}
      </div>
    </div>
  );
}

export default App;
