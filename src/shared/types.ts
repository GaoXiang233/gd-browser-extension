/**
 * 文件分类类型
 */
export type FileCategory =
  | 'video'
  | 'audio'
  | 'archive'
  | 'document'
  | 'image'
  | 'executable'
  | 'other';

/**
 * 序号格式化方式
 */
export type NumberingFormat =
  | 'default'   // 1, 2, 3...
  | 'leadingZero'  // 01, 02, 03...
  | 'twoDigits'   // 01-99
  | 'threeDigits'; // 001-999

/**
 * 序号位置
 */
export type NumberingPosition =
  | 'prefix'    // 前缀: 1_filename.ext
  | 'suffix'    // 后缀: filename_1.ext
  | 'replace';  // 替换: 只保留序号

/**
 * 批量重命名规则配置
 */
export interface RenameRules {
  enabled: boolean;
  
  prefix: string;
  suffix: string;
  
  numberingEnabled: boolean;
  numberingStart: number;
  numberingStep: number;
  numberingFormat: NumberingFormat;
  numberingPosition: NumberingPosition;
  numberingSeparator: string;
  
  filterSpecialChars: boolean;
  customCharsToRemove: string;
  replaceSpaces: boolean;
  spaceReplacement: string;
  
  lowercase: boolean;
  uppercase: boolean;
}

/**
 * 下载链接信息
 */
export interface Link {
  id: string;
  url: string;
  filename: string;
  size: number | null;
  fileType: string;
  category: FileCategory;
  selected: boolean;
  capturedAt: number;
  source: 'page' | 'contextMenu' | 'manual' | 'iframe' | 'network';

  // 网络层采集的上下文信息（仅运行时内存，不持久化）
  contentType?: string;
  referer?: string;
  userAgent?: string;
  cookies?: string;
  authorization?: string;
  acceptRanges?: string;
}

/**
 * aria2 配置
 */
export interface Aria2Config {
  url: string;
  secret: string;
  autoConnect: boolean;
  reconnectInterval: number;
  requestTimeout: number;
}

/**
 * 扩展设置
 */
export interface ExtensionSettings {
  // General
  autoCapture: boolean;
  showNotifications: boolean;
  autoSend: boolean;
  minimizeAfterSend: boolean;

  // Link Capture
  minFileSize: number;
  fileTypes: string[];
  urlBlacklist: string[];
  domainWhitelist: string[];

  // Rename Rules
  renameRules: RenameRules;

  // Connection
  aria2Config: Aria2Config;

  // Appearance
  theme: 'light' | 'dark' | 'auto';
  language: 'en' | 'zh-CN';

  // Advanced
  enableAnalytics: boolean;
  debugMode: boolean;

  // Privacy & Security
  sendUserAgent: boolean;
  sendReferer: boolean;
  sendCookies: boolean;
  sendAuthorization: boolean;
}

/**
 * aria2 RPC 请求
 */
export interface Aria2RpcRequest {
  jsonrpc: '2.0';
  id: string | number;
  method: string;
  params: any[];
}

/**
 * aria2 RPC 响应
 */
export interface Aria2RpcResponse<T = any> {
  jsonrpc: '2.0';
  id: string | number;
  result?: T;
  error?: {
    code: number;
    message: string;
  };
}

/**
 * aria2 下载任务状态（详细版）
 */
export interface Aria2DownloadStatus {
  gid: string;
  status: 'active' | 'waiting' | 'paused' | 'error' | 'complete' | 'removed';
  totalLength: string;
  completedLength: string;
  downloadSpeed: string;
  uploadSpeed: string;
  connections: string;
  files: Aria2File[];
  bittorrent?: Aria2Bittorrent;
  numPieces?: string;
  pieceLength?: string;
  errorCode?: string;
  errorMessage?: string;
  followedBy?: string[];
  following?: string;
  belongsTo?: string;
  dir?: string;
}

export interface Aria2File {
  index: string;
  path: string;
  length: string;
  completedLength: string;
  selected: string;
  uris: Aria2Uri[];
}

export interface Aria2Uri {
  uri: string;
  status: 'used' | 'waiting';
}

export interface Aria2Bittorrent {
  info?: {
    name?: string;
  };
  mode?: string;
  announceList?: string[][];
  comment?: string;
  creationDate?: number;
}

/**
 * 简化的下载任务状态（用于 UI 展示）
 */
export interface DownloadTask {
  gid: string;
  filename: string;
  url: string;
  
  status: 'active' | 'waiting' | 'paused' | 'error' | 'complete' | 'removed';
  statusText: string;
  
  totalLength: number;
  completedLength: number;
  progress: number;
  
  downloadSpeed: number;
  uploadSpeed: number;
  
  connections: number;
  
  errorMessage?: string;
  errorCode?: number;
  
  addedAt: number;
  completedAt?: number;
  
  // 派生字段
  eta?: number;  // 预计剩余时间（秒）
  formattedSpeed?: string;
  formattedTotal?: string;
  formattedCompleted?: string;
}

/**
 * aria2 全局状态
 */
export interface Aria2GlobalStat {
  downloadSpeed: string;
  uploadSpeed: string;
  numActive: string;
  numWaiting: string;
  numStopped: string;
  numStoppedTotal: string;
}

/**
 * 下载任务监控更新事件
 */
export interface DownloadTaskUpdate {
  type: 'add' | 'update' | 'remove' | 'complete' | 'error';
  task: DownloadTask;
}

/**
 * 下载监控状态
 */
export interface DownloadMonitorState {
  activeTasks: DownloadTask[];
  waitingTasks: DownloadTask[];
  completedTasks: DownloadTask[];
  errorTasks: DownloadTask[];
  
  globalSpeed: {
    download: number;
    upload: number;
  };
  
  isMonitoring: boolean;
  lastUpdateTime: number;
}

/**
 * 发送下载任务的结果
 */
export interface SendResult {
  link: Link;
  success: boolean;
  gid?: string;
  error?: string;
}

/**
 * 历史下载记录
 */
export interface DownloadHistoryItem {
  id: string;
  url: string;
  filename: string;
  size: number | null;
  fileType: string;
  category: FileCategory;
  
  gid?: string;
  success: boolean;
  error?: string;
  
  addedAt: number;
  sentAt: number;
  completedAt?: number;
  
  source: 'page' | 'contextMenu' | 'manual' | 'network' | 'iframe';
  referer?: string;
}

/**
 * 历史下载记录查询参数
 */
export interface DownloadHistoryQuery {
  search?: string;
  category?: FileCategory | 'all';
  success?: boolean;
  limit?: number;
  offset?: number;
  startDate?: number;
  endDate?: number;
}

/**
 * 历史下载记录统计
 */
export interface DownloadHistoryStats {
  total: number;
  success: number;
  failed: number;
  categories: Record<FileCategory, number>;
  last7Days: number;
  last30Days: number;
}

/**
 * 消息类型（Background <-> Content Script / Popup）
 */
export type Message =
  | { action: 'captureAllLinks' }
  | { action: 'captureLink'; url: string; filename: string }
  | { action: 'sendToGDownload'; links: Link[] }
  | { action: 'testConnection' }
  | { action: 'getConnectionStatus' }
  | { action: 'getDownloadTasks' }
  | { action: 'getGlobalStat' }
  | { action: 'pauseDownload'; gid: string }
  | { action: 'resumeDownload'; gid: string }
  | { action: 'removeDownload'; gid: string }
  | { action: 'forceRemoveDownload'; gid: string }
  // 历史记录相关操作
  | { action: 'getDownloadHistory'; query?: DownloadHistoryQuery }
  | { action: 'addDownloadHistory'; item: Omit<DownloadHistoryItem, 'id' | 'sentAt'> }
  | { action: 'updateDownloadHistory'; id: string; updates: Partial<DownloadHistoryItem> }
  | { action: 'removeDownloadHistory'; id: string }
  | { action: 'clearDownloadHistory'; ids?: string[] }
  | { action: 'getDownloadHistoryStats' }
  | { action: 'resendDownload'; id: string };

/**
 * 消息响应
 */
export interface MessageResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
}
