import type { Aria2Config, ExtensionSettings, FileCategory, RenameRules } from './types';

/**
 * 默认 aria2 配置
 */
export const DEFAULT_ARIA2_CONFIG: Aria2Config = {
  url: 'ws://127.0.0.1:16888/jsonrpc',
  secret: 'GDownload_secret',
  autoConnect: true,
  reconnectInterval: 5000,
  requestTimeout: 30000
};

/**
 * 默认重命名规则配置
 */
export const DEFAULT_RENAME_RULES: RenameRules = {
  enabled: false,
  
  prefix: '',
  suffix: '',
  
  numberingEnabled: false,
  numberingStart: 1,
  numberingStep: 1,
  numberingFormat: 'default',
  numberingPosition: 'suffix',
  numberingSeparator: '_',
  
  filterSpecialChars: true,
  customCharsToRemove: '',
  replaceSpaces: true,
  spaceReplacement: '_',
  
  lowercase: false,
  uppercase: false
};

/**
 * 默认扩展设置
 */
export const DEFAULT_SETTINGS: ExtensionSettings = {
  // General
  autoCapture: true,
  showNotifications: true,
  autoSend: false,
  minimizeAfterSend: false,

  // Link Capture
  minFileSize: 0, // 0 表示不限制大小，捕获所有符合条件的下载
  fileTypes: [], // 空数组表示捕获所有类型
  urlBlacklist: [],
  domainWhitelist: [],

  // Rename Rules
  renameRules: DEFAULT_RENAME_RULES,

  // Connection
  aria2Config: DEFAULT_ARIA2_CONFIG,

  // Appearance
  theme: 'auto',
  language: 'en',

  // Advanced
  enableAnalytics: false,
  debugMode: false,

  // Privacy & Security
  sendUserAgent: true,  // User-Agent 通常安全
  sendReferer: true,    // Referer 通常需要
  sendCookies: false,   // Cookies 敏感，默认关闭
  sendAuthorization: false  // Authorization 敏感，默认关闭
};

/**
 * 支持的文件类型分类（更完整的扩展名列表）
 */
export const FILE_TYPE_CATEGORIES: Record<FileCategory, string[]> = {
  video: [
    '.mp4', '.mkv', '.avi', '.mov', '.wmv', '.flv', '.webm',
    '.m4v', '.mpg', '.mpeg', '.m2ts', '.ts', '.mts', '.vob',
    '.ogv', '.rm', '.rmvb', '.divx', '.xvid', '.3gp', '.3g2',
    '.f4v', '.f4p', '.f4a', '.f4b', '.m3u8', '.mpd'
  ],
  audio: [
    '.mp3', '.flac', '.wav', '.aac', '.ogg', '.m4a',
    '.wma', '.ape', '.opus', '.mka', '.ac3', '.dts',
    '.mid', '.midi', '.amr', '.au', '.aiff', '.pcm',
    '.m3u', '.pls', '.asx'
  ],
  archive: [
    '.zip', '.rar', '.7z', '.tar', '.gz', '.bz2', '.xz',
    '.tgz', '.tar.gz', '.tar.bz2', '.tar.xz',
    '.z', '.lz', '.lz4', '.lzh', '.lzo',
    '.cab', '.iso', '.img', '.dmg', '.pkg',
    '.arj', '.ace', '.uue', '.jar', '.war', '.ear',
    '.apk', '.ipa', '.xpi', '.crx'
  ],
  document: [
    '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx',
    '.odt', '.ods', '.odp', '.odg', '.odc', '.odf',
    '.rtf', '.txt', '.md', '.markdown',
    '.csv', '.tsv',
    '.epub', '.mobi', '.azw', '.azw3',
    '.chm', '.djvu', '.djv',
    '.wpd', '.wps', '.et', '.dps'
  ],
  image: [
    '.jpg', '.jpeg', '.png', '.gif', '.bmp', '.svg', '.webp',
    '.ico', '.icon', '.tiff', '.tif', '.raw', '.nef', '.cr2',
    '.psd', '.ai', '.eps', '.svgz',
    '.heic', '.heif', '.avif', '.jxl',
    '.xcf', '.ora', '.kra'
  ],
  executable: [
    '.exe', '.msi', '.dmg', '.pkg', '.deb', '.rpm', '.apk',
    '.appx', '.msix', '.appxbundle',
    '.sh', '.bash', '.zsh', '.fish',
    '.bat', '.cmd', '.ps1', '.psm1',
    '.com', '.scr', '.pif', '.application',
    '.run', '.bin', '.run', '.appimage',
    '.ipa', '.xap', '.xpi', '.crx'
  ],
  other: []
};

/**
 * MIME类型到文件分类的映射
 */
export const MIME_TYPE_CATEGORIES: Record<string, FileCategory> = {
  'video/': 'video',
  'audio/': 'audio',
  'image/': 'image',
  'application/pdf': 'document',
  'application/msword': 'document',
  'application/vnd.openxmlformats-officedocument': 'document',
  'application/vnd.ms-excel': 'document',
  'application/vnd.ms-powerpoint': 'document',
  'application/zip': 'archive',
  'application/x-rar': 'archive',
  'application/x-7z-compressed': 'archive',
  'application/x-tar': 'archive',
  'application/gzip': 'archive',
  'application/x-bzip2': 'archive',
  'application/x-executable': 'executable',
  'application/x-msi': 'executable',
  'application/octet-stream': 'other'
};

/**
 * 文件类型对应的图标名称
 */
export const FILE_TYPE_ICONS: Record<FileCategory, string> = {
  video: 'video',
  audio: 'music',
  archive: 'archive',
  document: 'file-text',
  image: 'image',
  executable: 'package',
  other: 'file'
};

/**
 * 文件分类的显示名称
 */
export const FILE_CATEGORY_LABELS: Record<FileCategory, string> = {
  video: 'Video',
  audio: 'Audio',
  archive: 'Archive',
  document: 'Document',
  image: 'Image',
  executable: 'Executable',
  other: 'Other'
};

/**
 * 下载任务状态显示文本
 */
export const DOWNLOAD_STATUS_LABELS: Record<string, string> = {
  active: '下载中',
  waiting: '等待中',
  paused: '已暂停',
  error: '错误',
  complete: '已完成',
  removed: '已移除'
};

/**
 * 下载任务状态颜色
 */
export const DOWNLOAD_STATUS_COLORS: Record<string, string> = {
  active: '#409EFF',
  waiting: '#E6A23C',
  paused: '#909399',
  error: '#F56C6C',
  complete: '#67C23A',
  removed: '#909399'
};

/**
 * Element Plus 主题颜色
 */
export const THEME_COLORS = {
  primary: '#409EFF',
  success: '#67C23A',
  warning: '#E6A23C',
  danger: '#F56C6C',
  info: '#909399'
};

/**
 * 存储键名
 */
export const STORAGE_KEYS = {
  SETTINGS: 'gdownload_settings',
  LINKS: 'gdownload_links',
  CONNECTION_STATUS: 'gdownload_connection_status',
  DOWNLOAD_HISTORY: 'gdownload_download_history'
};
