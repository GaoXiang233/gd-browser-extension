import { Aria2RpcClient } from './aria2RpcClient';
import { initNetworkSniffer } from './networkSniffer';
import { browserApi } from '@/shared/utils/browserApi';
import { DEFAULT_ARIA2_CONFIG, STORAGE_KEYS, DEFAULT_SETTINGS, DEFAULT_RENAME_RULES } from '@/shared/constants';
import { sanitizeFilename, getFileExtension, getFileCategory, applyRenameRules, aria2StatusesToDownloadTasks } from '@/shared/utils/urlParser';
import type { 
  Message, MessageResponse, Link, SendResult, DownloadTask, Aria2GlobalStat,
  DownloadHistoryItem, DownloadHistoryQuery, DownloadHistoryStats, FileCategory
} from '@/shared/types';

/**
 * 全局 aria2 客户端实例
 */
let aria2Client: Aria2RpcClient | null = null;

/**
 * 历史记录最大数量限制
 */
const MAX_HISTORY_ITEMS = 500;

/**
 * 获取历史记录
 */
async function getDownloadHistory(): Promise<DownloadHistoryItem[]> {
  const result = await browserApi.storage.get([STORAGE_KEYS.DOWNLOAD_HISTORY]);
  return result[STORAGE_KEYS.DOWNLOAD_HISTORY] || [];
}

/**
 * 保存历史记录
 */
async function saveDownloadHistory(history: DownloadHistoryItem[]): Promise<void> {
  // 限制历史记录数量
  let limitedHistory = history;
  if (limitedHistory.length > MAX_HISTORY_ITEMS) {
    limitedHistory = history.slice(history.length - MAX_HISTORY_ITEMS);
  }
  await browserApi.storage.set({ [STORAGE_KEYS.DOWNLOAD_HISTORY]: limitedHistory });
}

/**
 * 添加历史记录
 */
async function addDownloadHistory(item: Omit<DownloadHistoryItem, 'id' | 'sentAt'>): Promise<DownloadHistoryItem> {
  const history = await getDownloadHistory();
  const newItem: DownloadHistoryItem = {
    ...item,
    id: `history_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    sentAt: Date.now()
  };
  history.push(newItem);
  await saveDownloadHistory(history);
  return newItem;
}

/**
 * 更新历史记录
 */
async function updateDownloadHistory(id: string, updates: Partial<DownloadHistoryItem>): Promise<DownloadHistoryItem | null> {
  const history = await getDownloadHistory();
  const index = history.findIndex(item => item.id === id);
  if (index === -1) return null;
  
  history[index] = { ...history[index], ...updates };
  await saveDownloadHistory(history);
  return history[index];
}

/**
 * 删除历史记录
 */
async function removeDownloadHistory(id: string): Promise<boolean> {
  const history = await getDownloadHistory();
  const filtered = history.filter(item => item.id !== id);
  if (filtered.length === history.length) return false;
  await saveDownloadHistory(filtered);
  return true;
}

/**
 * 清空历史记录
 */
async function clearDownloadHistory(ids?: string[]): Promise<void> {
  if (ids && ids.length > 0) {
    const history = await getDownloadHistory();
    const filtered = history.filter(item => !ids.includes(item.id));
    await saveDownloadHistory(filtered);
  } else {
    await saveDownloadHistory([]);
  }
}

/**
 * 查询历史记录
 */
async function queryDownloadHistory(query?: DownloadHistoryQuery): Promise<DownloadHistoryItem[]> {
  let history = await getDownloadHistory();
  
  if (!query) {
    return history.sort((a, b) => b.sentAt - a.sentAt);
  }
  
  // 应用过滤
  let filtered = [...history];
  
  // 关键词搜索
  if (query.search) {
    const searchLower = query.search.toLowerCase();
    filtered = filtered.filter(item => 
      item.filename.toLowerCase().includes(searchLower) ||
      item.url.toLowerCase().includes(searchLower)
    );
  }
  
  // 分类筛选
  if (query.category && query.category !== 'all') {
    filtered = filtered.filter(item => item.category === query.category);
  }
  
  // 状态筛选
  if (query.success !== undefined) {
    filtered = filtered.filter(item => item.success === query.success);
  }
  
  // 日期范围
  if (query.startDate) {
    filtered = filtered.filter(item => item.sentAt >= query.startDate!);
  }
  if (query.endDate) {
    filtered = filtered.filter(item => item.sentAt <= query.endDate!);
  }
  
  // 排序（按时间倒序）
  filtered.sort((a, b) => b.sentAt - a.sentAt);
  
  // 分页
  if (query.offset !== undefined && query.limit !== undefined) {
    filtered = filtered.slice(query.offset, query.offset + query.limit);
  } else if (query.limit !== undefined) {
    filtered = filtered.slice(0, query.limit);
  }
  
  return filtered;
}

/**
 * 获取历史记录统计
 */
async function getDownloadHistoryStats(): Promise<DownloadHistoryStats> {
  const history = await getDownloadHistory();
  const now = Date.now();
  const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;
  const thirtyDaysAgo = now - 30 * 24 * 60 * 60 * 1000;
  
  const categories: Record<FileCategory, number> = {
    video: 0,
    audio: 0,
    archive: 0,
    document: 0,
    image: 0,
    executable: 0,
    other: 0
  };
  
  let last7Days = 0;
  let last30Days = 0;
  let success = 0;
  
  history.forEach(item => {
    categories[item.category]++;
    
    if (item.success) success++;
    if (item.sentAt >= sevenDaysAgo) last7Days++;
    if (item.sentAt >= thirtyDaysAgo) last30Days++;
  });
  
  return {
    total: history.length,
    success,
    failed: history.length - success,
    categories,
    last7Days,
    last30Days
  };
}

/**
 * 初始化 aria2 客户端
 */
async function initAria2Client() {
  try {
    const settings = await browserApi.storage.get([STORAGE_KEYS.SETTINGS]);
    const config = settings[STORAGE_KEYS.SETTINGS]?.aria2Config || DEFAULT_ARIA2_CONFIG;
    
    aria2Client = new Aria2RpcClient(config);
    
    if (config.autoConnect) {
      await aria2Client.connect();
      console.log('aria2 client connected');
    }
  } catch (error) {
    console.error('Failed to initialize aria2 client:', error);
  }
}

/**
 * 创建右键菜单
 */
function createContextMenus() {
  chrome.contextMenus.create({
    id: 'download-with-gdownload',
    title: chrome.i18n.getMessage('contextMenuDownload'),
    contexts: ['link', 'image', 'video', 'audio']
  });

  chrome.contextMenus.create({
    id: 'download-all-links',
    title: chrome.i18n.getMessage('contextMenuDownloadAll'),
    contexts: ['page']
  });
}

/**
 * 处理右键菜单点击
 */
async function handleContextMenuClick(
  info: chrome.contextMenus.OnClickData,
  tab?: chrome.tabs.Tab
) {
  if (info.menuItemId === 'download-with-gdownload') {
    const url = info.linkUrl || info.srcUrl;
    if (url && tab?.id) {
      const filename = url.split('/').pop() || 'download';
      const fileType = getFileExtension(filename);
      const category = getFileCategory(fileType);
      
      await sendToGDownload([{
        id: Date.now().toString(),
        url,
        filename: sanitizeFilename(filename),
        size: null,
        fileType,
        category,
        selected: true,
        capturedAt: Date.now(),
        source: 'contextMenu'
      }]);
    }
  } else if (info.menuItemId === 'download-all-links' && tab?.id) {
    // 发送消息到 Content Script 捕获所有链接
    chrome.tabs.sendMessage(
      tab.id,
      { action: 'captureAllLinks' },
      () => {
        if (chrome.runtime.lastError) {
          console.debug('[ContextMenu] captureAllLinks message failed:', chrome.runtime.lastError.message);
        }
      }
    );
  }
}

/**
 * 发送链接到 GDownload
 * 返回每个链接的发送结果，一个失败不影响其他链接
 */
async function sendToGDownload(links: Link[]): Promise<SendResult[]> {
  if (!aria2Client) {
    throw new Error('aria2 client not initialized');
  }

  // 获取用户设置
  const result = await browserApi.storage.get([STORAGE_KEYS.SETTINGS]);
  const settings = result[STORAGE_KEYS.SETTINGS] || DEFAULT_SETTINGS;
  const renameRules = settings.renameRules || DEFAULT_SETTINGS.renameRules;

  const results: SendResult[] = [];
  const seenFilenames = new Set<string>();
  let renameIndex = 0;

  // 先过滤选中的链接
  const selectedLinks = links.filter(l => l.selected);

  for (const link of selectedLinks) {
    try {
      // 1. 应用重命名规则（如果启用）
      let filename = applyRenameRules(link.filename, renameRules, renameIndex);
      renameIndex++;

      // 2. 处理文件名重复（在重命名之后）
      let counter = 1;
      const originalFilename = filename;
      const lastDotIndex = filename.lastIndexOf('.');
      const baseName = lastDotIndex > 0 ? filename.substring(0, lastDotIndex) : filename;
      const ext = lastDotIndex > 0 ? filename.substring(lastDotIndex) : '';

      while (seenFilenames.has(filename)) {
        filename = `${baseName}_${counter}${ext}`;
        counter++;
      }
      seenFilenames.add(filename);

      // 3. 构建 aria2 选项
      const options: Record<string, any> = {
        out: filename
      };

      // 4. 构建请求头数组（根据用户设置决定是否发送）
      const headers: string[] = [];

      // User-Agent (通常安全，默认发送)
      if (link.userAgent && settings.sendUserAgent) {
        headers.push(`User-Agent: ${link.userAgent}`);
      }

      // Referer (对于受保护资源很重要，默认发送)
      if (link.referer && settings.sendReferer) {
        headers.push(`Referer: ${link.referer}`);
      }

      // Cookie (敏感信息，需要用户明确授权，默认关闭)
      if (link.cookies && settings.sendCookies) {
        headers.push(`Cookie: ${link.cookies}`);
      }

      // Authorization (敏感信息，需要用户明确授权，默认关闭)
      if (link.authorization && settings.sendAuthorization) {
        headers.push(`Authorization: ${link.authorization}`);
      }

      // 如果有请求头，添加到选项中
      if (headers.length > 0) {
        options.header = headers;
      }

      // 5. 调用 aria2 添加下载
      // 注意：aria2.addUri 的第一个参数是 URL 数组 [url]，不是嵌套数组
      const gid = await aria2Client.call('aria2.addUri', [link.url], options);

      console.log(`[SendToGDownload] ✓ Added: ${filename} (GID: ${gid})`);
      results.push({ link, success: true, gid });

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.error(`[SendToGDownload] ✗ Failed: ${link.filename}`, errorMessage);
      results.push({
        link,
        success: false,
        error: errorMessage
      });
    }
  }

  // 输出汇总统计
  const successCount = results.filter(r => r.success).length;
  const failCount = results.filter(r => !r.success).length;
  console.log(`[SendToGDownload] Summary: ${successCount} succeeded, ${failCount} failed`);

  // 记录到历史记录
  for (const result of results) {
    try {
      await addDownloadHistory({
        url: result.link.url,
        filename: result.link.filename,
        size: result.link.size,
        fileType: result.link.fileType,
        category: result.link.category,
        gid: result.gid,
        success: result.success,
        error: result.error,
        addedAt: result.link.capturedAt,
        source: result.link.source,
        referer: result.link.referer
      });
    } catch (error) {
      console.error('Failed to add download history:', error);
    }
  }

  return results;
}

/**
 * 处理来自其他组件的消息
 */
async function handleMessage(
  message: Message,
  sender: chrome.runtime.MessageSender
): Promise<MessageResponse> {
  try {
    switch (message.action) {
      case 'sendToGDownload': {
        const results = await sendToGDownload(message.links);
        const successCount = results.filter(r => r.success).length;
        const failCount = results.filter(r => !r.success).length;
        const errors = results.filter(r => !r.success).map(r => ({
          filename: r.link.filename,
          error: r.error
        }));

        // 只有全部成功时才返回 success: true
        // 部分失败或全部失败都返回 success: false
        return {
          success: failCount === 0,
          error: failCount > 0 ? `${failCount} link(s) failed to send` : undefined,
          data: {
            total: results.length,
            succeeded: successCount,
            failed: failCount,
            errors: errors.length > 0 ? errors : undefined,
            results // 完整的结果列表，供 UI 展示详细信息
          }
        };
      }

      case 'testConnection':
        if (!aria2Client) {
          await initAria2Client();
        }
        const stats = await aria2Client!.call('aria2.getGlobalStat');
        return { success: true, data: stats };

      case 'getConnectionStatus':
        return {
          success: true,
          data: {
            connected: aria2Client?.isConnected() || false,
            readyState: aria2Client?.getReadyState() || WebSocket.CLOSED
          }
        };

      case 'getDownloadTasks': {
        if (!aria2Client) {
          return { success: false, error: 'aria2 client not initialized' };
        }
        
        try {
          const [activeStatuses, waitingStatuses, stoppedStatuses] = await Promise.all([
            aria2Client.tellActive(),
            aria2Client.tellWaiting(0, 100),
            aria2Client.tellStopped(0, 100)
          ]);
          
          const activeTasks = aria2StatusesToDownloadTasks(activeStatuses);
          const waitingTasks = aria2StatusesToDownloadTasks(waitingStatuses);
          const stoppedTasks = aria2StatusesToDownloadTasks(stoppedStatuses);
          
          const completedTasks = stoppedTasks.filter(t => t.status === 'complete');
          const errorTasks = stoppedTasks.filter(t => t.status === 'error');
          
          return {
            success: true,
            data: {
              activeTasks,
              waitingTasks,
              completedTasks,
              errorTasks,
              allTasks: [...activeTasks, ...waitingTasks, ...stoppedTasks]
            }
          };
        } catch (error) {
          return {
            success: false,
            error: error instanceof Error ? error.message : 'Failed to get download tasks'
          };
        }
      }

      case 'getGlobalStat': {
        if (!aria2Client) {
          return { success: false, error: 'aria2 client not initialized' };
        }
        
        try {
          const stat: Aria2GlobalStat = await aria2Client.getGlobalStat();
          return {
            success: true,
            data: {
              downloadSpeed: parseInt(stat.downloadSpeed || '0', 10),
              uploadSpeed: parseInt(stat.uploadSpeed || '0', 10),
              numActive: parseInt(stat.numActive || '0', 10),
              numWaiting: parseInt(stat.numWaiting || '0', 10),
              numStopped: parseInt(stat.numStopped || '0', 10)
            }
          };
        } catch (error) {
          return {
            success: false,
            error: error instanceof Error ? error.message : 'Failed to get global stat'
          };
        }
      }

      case 'pauseDownload': {
        if (!aria2Client) {
          return { success: false, error: 'aria2 client not initialized' };
        }
        
        try {
          const result = await aria2Client.pause(message.gid);
          return { success: true, data: { gid: result } };
        } catch (error) {
          return {
            success: false,
            error: error instanceof Error ? error.message : 'Failed to pause download'
          };
        }
      }

      case 'resumeDownload': {
        if (!aria2Client) {
          return { success: false, error: 'aria2 client not initialized' };
        }
        
        try {
          const result = await aria2Client.unpause(message.gid);
          return { success: true, data: { gid: result } };
        } catch (error) {
          return {
            success: false,
            error: error instanceof Error ? error.message : 'Failed to resume download'
          };
        }
      }

      case 'removeDownload': {
        if (!aria2Client) {
          return { success: false, error: 'aria2 client not initialized' };
        }
        
        try {
          const result = await aria2Client.remove(message.gid);
          return { success: true, data: { gid: result } };
        } catch (error) {
          return {
            success: false,
            error: error instanceof Error ? error.message : 'Failed to remove download'
          };
        }
      }

      case 'forceRemoveDownload': {
        if (!aria2Client) {
          return { success: false, error: 'aria2 client not initialized' };
        }
        
        try {
          const result = await aria2Client.forceRemove(message.gid);
          return { success: true, data: { gid: result } };
        } catch (error) {
          return {
            success: false,
            error: error instanceof Error ? error.message : 'Failed to force remove download'
          };
        }
      }

      case 'getDownloadHistory': {
        try {
          const history = await queryDownloadHistory(message.query);
          return { success: true, data: history };
        } catch (error) {
          return {
            success: false,
            error: error instanceof Error ? error.message : 'Failed to get download history'
          };
        }
      }

      case 'getDownloadHistoryStats': {
        try {
          const stats = await getDownloadHistoryStats();
          return { success: true, data: stats };
        } catch (error) {
          return {
            success: false,
            error: error instanceof Error ? error.message : 'Failed to get download history stats'
          };
        }
      }

      case 'addDownloadHistory': {
        try {
          const item = await addDownloadHistory(message.item);
          return { success: true, data: item };
        } catch (error) {
          return {
            success: false,
            error: error instanceof Error ? error.message : 'Failed to add download history'
          };
        }
      }

      case 'updateDownloadHistory': {
        try {
          const item = await updateDownloadHistory(message.id, message.updates);
          if (!item) {
            return { success: false, error: 'History item not found' };
          }
          return { success: true, data: item };
        } catch (error) {
          return {
            success: false,
            error: error instanceof Error ? error.message : 'Failed to update download history'
          };
        }
      }

      case 'removeDownloadHistory': {
        try {
          const removed = await removeDownloadHistory(message.id);
          return { success: removed, data: { removed } };
        } catch (error) {
          return {
            success: false,
            error: error instanceof Error ? error.message : 'Failed to remove download history'
          };
        }
      }

      case 'clearDownloadHistory': {
        try {
          await clearDownloadHistory(message.ids);
          return { success: true };
        } catch (error) {
          return {
            success: false,
            error: error instanceof Error ? error.message : 'Failed to clear download history'
          };
        }
      }

      case 'resendDownload': {
        try {
          const history = await getDownloadHistory();
          const item = history.find(h => h.id === message.id);
          
          if (!item) {
            return { success: false, error: 'History item not found' };
          }
          
          // 重新发送这个下载
          if (!aria2Client) {
            return { success: false, error: 'aria2 client not initialized' };
          }
          
          // 使用当前设置重新发送
          const result = await sendToGDownload([{
            id: `resend_${Date.now()}`,
            url: item.url,
            filename: item.filename,
            size: item.size,
            fileType: item.fileType,
            category: item.category,
            selected: true,
            capturedAt: Date.now(),
            source: 'manual',
            referer: item.referer
          }]);
          
          // 检查结果
          const sendResult = result[0];
          if (sendResult && sendResult.success) {
            // 更新历史记录中的 gid
            await updateDownloadHistory(message.id, {
              gid: sendResult.gid,
              success: true,
              error: undefined
            });
            return { success: true, data: { gid: sendResult.gid } };
          } else {
            return { 
              success: false, 
              error: sendResult?.error || 'Failed to resend download' 
            };
          }
        } catch (error) {
          return {
            success: false,
            error: error instanceof Error ? error.message : 'Failed to resend download'
          };
        }
      }

      default:
        return { success: false, error: 'Unknown action' };
    }
  } catch (error) {
    console.error('Message handler error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    };
  }
}

/**
 * 扩展安装/更新时的处理
 */
chrome.runtime.onInstalled.addListener(() => {
  console.log('GDownload Extension installed');
  createContextMenus();
  initAria2Client();
  initNetworkSniffer(); // 初始化网络嗅探
});

/**
 * 扩展启动时的处理
 */
chrome.runtime.onStartup.addListener(() => {
  console.log('GDownload Extension started');
  initAria2Client();
  initNetworkSniffer(); // 初始化网络嗅探
});

/**
 * 右键菜单点击监听
 */
chrome.contextMenus.onClicked.addListener(handleContextMenuClick);

/**
 * 消息监听
 */
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  handleMessage(message, sender)
    .then(sendResponse)
    .catch(error => {
      sendResponse({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    });
  
  // 返回 true 表示异步响应
  return true;
});
