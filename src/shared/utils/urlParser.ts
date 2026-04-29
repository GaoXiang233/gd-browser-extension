import type { Link, FileCategory, RenameRules, NumberingFormat, Aria2DownloadStatus, DownloadTask } from '@/shared/types';
import { FILE_TYPE_CATEGORIES, MIME_TYPE_CATEGORIES, DOWNLOAD_STATUS_LABELS } from '@/shared/constants';

/**
 * 从 URL 中提取文件名
 * 优先级：查询参数 > 路径末段 > 生成默认名称
 */
export function getFilenameFromUrl(url: string): string {
  try {
    const urlObj = new URL(url);

    // 1. 尝试从查询参数提取文件名
    const queryFilename = extractFilenameFromQueryParams(urlObj);
    if (queryFilename) {
      return queryFilename;
    }

    // 2. 从路径末段提取
    const pathname = urlObj.pathname;
    const filename = pathname.split('/').pop() || '';

    if (filename && filename.includes('.')) {
      return decodeURIComponent(filename);
    }

    // 3. 如果没有文件名，生成一个
    return `download_${Date.now()}`;
  } catch {
    return `download_${Date.now()}`;
  }
}

/**
 * 从 URL 查询参数中提取文件名
 * 支持常见的查询参数键
 */
function extractFilenameFromQueryParams(urlObj: URL): string | undefined {
  const params = urlObj.searchParams;

  // 常见的文件名参数键
  const filenameKeys = [
    'filename',
    'attname',
    'response-content-disposition',
    'download',
    'dl',
    'file',
    'name'
  ];

  for (const key of filenameKeys) {
    const value = params.get(key);
    if (value) {
      // 跳过布尔值参数（如 dl=1）
      if (value === '1' || value === '0' || value === 'true' || value === 'false') {
        continue;
      }
      return decodeURIComponent(value);
    }
  }

  return undefined;
}

/**
 * 获取文件扩展名
 */
export function getFileExtension(filename: string): string {
  const match = filename.match(/\.[^.]+$/);
  return match ? match[0].toLowerCase() : '';
}

/**
 * 根据文件扩展名获取文件分类
 */
export function getCategoryFromExtension(extension: string): FileCategory {
  const ext = extension.toLowerCase();

  for (const [category, extensions] of Object.entries(FILE_TYPE_CATEGORIES)) {
    if (extensions.includes(ext)) {
      return category as FileCategory;
    }
  }

  return 'other';
}

/**
 * 根据 MIME 类型获取文件分类
 */
export function getCategoryFromMimeType(mimeType: string): FileCategory {
  if (!mimeType) return 'other';

  const type = mimeType.toLowerCase();

  for (const [pattern, category] of Object.entries(MIME_TYPE_CATEGORIES)) {
    if (type.startsWith(pattern) || type.includes(pattern)) {
      return category;
    }
  }

  return 'other';
}

/**
 * 获取文件分类（综合扩展名和 MIME 类型）
 * 优先级：MIME 类型 > 扩展名
 */
export function getFileCategory(extension: string, mimeType?: string): FileCategory {
  if (mimeType) {
    const fromMime = getCategoryFromMimeType(mimeType);
    if (fromMime !== 'other') {
      return fromMime;
    }
  }

  return getCategoryFromExtension(extension);
}

/**
 * 判断是否为媒体 URL
 */
export function isMediaUrl(url: string): boolean {
  const mediaExtensions = [
    '.mp4', '.mkv', '.avi', '.mov', '.wmv', '.flv', '.webm',
    '.mp3', '.flac', '.wav', '.aac', '.ogg', '.m4a',
    '.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp'
  ];
  
  const ext = getFileExtension(url);
  return mediaExtensions.includes(ext);
}

/**
 * 清理文件名中的非法字符
 */
export function sanitizeFilename(filename: string): string {
  // Windows 不允许的字符: < > : " / \ | ? *
  const sanitized = filename.replace(/[<>:"/\\|?*]/g, '_');

  // 如果清理后为空，提供兜底值
  if (!sanitized || sanitized.trim() === '') {
    return `download_${Date.now()}`;
  }

  return sanitized;
}

/**
 * 验证 URL 是否有效
 */
export function isValidUrl(url: string): boolean {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

/**
 * 判断 URL 是否匹配黑名单
 */
export function isBlacklisted(url: string, blacklist: string[]): boolean {
  return blacklist.some(pattern => {
    try {
      const regex = new RegExp(pattern);
      return regex.test(url);
    } catch {
      return url.includes(pattern);
    }
  });
}

/**
 * 从 URL 中提取域名
 */
export function getDomain(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return '';
  }
}

/**
 * 判断 URL 是否看起来像下载链接
 * 用于过滤掉页面导航、登录等非下载链接
 */
export function isDownloadLink(url: string, element?: HTMLAnchorElement): boolean {
  try {
    const urlObj = new URL(url);
    const pathname = urlObj.pathname.toLowerCase();

    // 1. 识别特殊 scheme
    const scheme = urlObj.protocol;

    // magnet: 链接直接认为是下载链接（BT 磁力）
    if (scheme === 'magnet:') {
      return true;
    }

    // blob: 和 data: 需要特殊处理，暂时不作为下载链接
    if (scheme === 'blob:' || scheme === 'data:') {
      return false;
    }

    // 2. 如果 <a> 标签有 download 属性，直接认为是下载链接
    if (element?.hasAttribute('download')) {
      return true;
    }

    // 3. 查询参数中有下载意图指示
    const hasDownloadIntent = hasDownloadIntentInQuery(urlObj);
    if (hasDownloadIntent) {
      return true;
    }

    // 4. 常见的下载文件扩展名
    const downloadExtensions = [
      // 压缩包
      '.zip', '.rar', '.7z', '.tar', '.gz', '.bz2', '.xz', '.tgz', '.tar.gz',
      // 可执行文件
      '.exe', '.msi', '.dmg', '.pkg', '.deb', '.rpm', '.appimage',
      // 文档
      '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx',
      // 媒体文件
      '.mp4', '.mkv', '.avi', '.mov', '.wmv', '.flv', '.webm',
      '.mp3', '.flac', '.wav', '.aac', '.ogg', '.m4a',
      // 图片（大文件）
      '.iso', '.img',
      // 代码和数据
      '.apk', '.ipa', '.jar', '.war',
      // 其他
      '.torrent'
    ];

    // 检查文件扩展名
    const hasDownloadExt = downloadExtensions.some(ext => pathname.endsWith(ext));
    if (hasDownloadExt) {
      return true;
    }

    // 5. 包含下载路径关键词
    const downloadPaths = [
      '/download/',
      '/downloads/',
      '/releases/download/',
      '/attachments/',
      '/files/',
      '/assets/'
    ];

    const hasDownloadPath = downloadPaths.some(path => pathname.includes(path));
    if (hasDownloadPath && pathname.includes('.')) {
      return true;
    }

    // 6. GitHub Releases 特殊处理：路径中有文件名且在 releases 相关路径下
    if (urlObj.hostname.includes('github.com') || urlObj.hostname.includes('githubusercontent.com')) {
      // 排除版本标签页面、编辑页面、代码浏览等非下载链接
      if (pathname.includes('/releases/tag/') ||
          pathname.includes('/releases/edit/') ||
          pathname.includes('/tree/') ||
          pathname.includes('/blob/')) {
        return false;
      }

      // GitHub releases 的直接下载链接
      if (pathname.includes('/releases/download/') || pathname.includes('/archive/refs/')) {
        return true;
      }
    }

    // 7. 其他情况：如果 URL 看起来像文件（有扩展名）且不是网页
    const filename = pathname.split('/').pop() || '';
    if (filename.includes('.')) {
      const ext = getFileExtension(filename);

      // 排除明确的非文件模式
      const invalidPatterns = [
        // 单纯的数字扩展名（版本号的特征，如 v1.0.3 的扩展名是 .3）
        /^\.\d+$/,
        // 空扩展名或只有点号
        /^\.?$/,
      ];

      const isInvalidPattern = invalidPatterns.some(pattern => pattern.test(ext));
      if (isInvalidPattern) {
        return false;
      }

      // 排除网页文件
      const webExtensions = ['.html', '.htm', '.php', '.asp', '.aspx', '.jsp'];
      if (!webExtensions.includes(ext)) {
        return true;
      }
    }

    return false;
  } catch {
    return false;
  }
}

/**
 * 检查 URL 查询参数中是否有下载意图指示
 */
function hasDownloadIntentInQuery(urlObj: URL): boolean {
  const params = urlObj.searchParams;

  // 常见的下载意图参数
  const downloadIntentKeys = [
    'download',
    'dl',
    'export',
    'action',
    'response-content-disposition'
  ];

  for (const key of downloadIntentKeys) {
    const value = params.get(key);
    if (value) {
      // 如果是 download=1, dl=1, export=download 等
      if (value === '1' || value === 'true' || value.toLowerCase() === 'download') {
        return true;
      }
    }
  }

  return false;
}

/**
 * 剥离 Link 中的敏感信息，用于持久化到 storage
 * 敏感信息（cookies, authorization）仅在发送下载时临时使用，不应持久化
 */
export function sanitizeLinkForStorage(link: Link): Link {
  const { cookies, authorization, ...safeLink } = link;
  return safeLink as Link;
}

/**
 * 批量剥离 Link 数组中的敏感信息
 */
export function sanitizeLinksForStorage(links: Link[]): Link[] {
  return links.map(sanitizeLinkForStorage);
}

// ========== 批量重命名工具函数 ==========

/**
 * 格式化序号
 */
export function formatNumber(num: number, format: NumberingFormat): string {
  switch (format) {
    case 'leadingZero':
    case 'twoDigits':
      return num.toString().padStart(2, '0');
    case 'threeDigits':
      return num.toString().padStart(3, '0');
    default:
      return num.toString();
  }
}

/**
 * 分离文件名和扩展名
 */
export function splitFilename(filename: string): { name: string; ext: string } {
  const lastDotIndex = filename.lastIndexOf('.');
  if (lastDotIndex > 0) {
    return {
      name: filename.substring(0, lastDotIndex),
      ext: filename.substring(lastDotIndex)
    };
  }
  return { name: filename, ext: '' };
}

/**
 * 过滤特殊字符
 */
export function filterSpecialChars(filename: string, customChars?: string): string {
  let result = filename;
  
  // 标准特殊字符（Windows/Mac 不允许的字符）
  result = result.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_');
  
  // 自定义要移除的字符
  if (customChars && customChars.length > 0) {
    const escapedChars = customChars.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    result = result.replace(new RegExp(`[${escapedChars}]`, 'g'), '_');
  }
  
  // 合并连续的下划线
  result = result.replace(/_+/g, '_');
  
  // 移除开头和结尾的下划线
  result = result.replace(/^_+|_+$/g, '');
  
  return result;
}

/**
 * 应用重命名规则到单个文件名
 * @param filename 原始文件名
 * @param rules 重命名规则
 * @param index 序号索引（用于序号编排）
 */
export function applyRenameRules(
  filename: string,
  rules: RenameRules,
  index: number = 0
): string {
  if (!rules.enabled) {
    return sanitizeFilename(filename);
  }

  const { name, ext } = splitFilename(filename);
  let result = name;

  // 1. 过滤特殊字符
  if (rules.filterSpecialChars) {
    result = filterSpecialChars(result, rules.customCharsToRemove);
  }

  // 2. 替换空格
  if (rules.replaceSpaces) {
    result = result.replace(/\s+/g, rules.spaceReplacement || '_');
  }

  // 3. 大小写转换
  if (rules.lowercase) {
    result = result.toLowerCase();
  } else if (rules.uppercase) {
    result = result.toUpperCase();
  }

  // 4. 序号编排
  if (rules.numberingEnabled) {
    const num = rules.numberingStart + index * rules.numberingStep;
    const formattedNum = formatNumber(num, rules.numberingFormat);
    const separator = rules.numberingSeparator || '_';

    switch (rules.numberingPosition) {
      case 'prefix':
        result = `${formattedNum}${separator}${result}`;
        break;
      case 'suffix':
        result = `${result}${separator}${formattedNum}`;
        break;
      case 'replace':
        result = formattedNum;
        break;
    }
  }

  // 5. 前缀和后缀
  if (rules.prefix) {
    result = rules.prefix + result;
  }
  if (rules.suffix) {
    result = result + rules.suffix;
  }

  // 组合文件名和扩展名
  const finalFilename = result + ext;

  // 最后清理非法字符
  return sanitizeFilename(finalFilename);
}

/**
 * 批量应用重命名规则
 * @param filenames 文件名数组
 * @param rules 重命名规则
 */
export function applyBatchRenameRules(
  filenames: string[],
  rules: RenameRules
): string[] {
  if (!rules.enabled) {
    return filenames.map(sanitizeFilename);
  }

  return filenames.map((filename, index) => 
    applyRenameRules(filename, rules, index)
  );
}

// ========== 下载任务工具函数 ==========

/**
 * 格式化文件大小
 */
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  const k = 1024;
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  const size = bytes / Math.pow(k, i);
  const decimals = i >= 2 ? 2 : 1;
  
  return `${size.toFixed(decimals)} ${units[i]}`;
}

/**
 * 格式化下载速度
 */
export function formatSpeed(bytesPerSecond: number): string {
  if (bytesPerSecond === 0) return '0 B/s';
  
  const units = ['B/s', 'KB/s', 'MB/s', 'GB/s'];
  const k = 1024;
  const i = Math.floor(Math.log(bytesPerSecond) / Math.log(k));
  
  const speed = bytesPerSecond / Math.pow(k, i);
  const decimals = i >= 2 ? 2 : 1;
  
  return `${speed.toFixed(decimals)} ${units[i]}`;
}

/**
 * 格式化剩余时间（ETA）
 */
export function formatETA(seconds: number): string {
  if (!seconds || seconds === Infinity || seconds < 0) return '--:--';
  
  if (seconds < 60) {
    return `${Math.floor(seconds)}秒`;
  }
  
  if (seconds < 3600) {
    const minutes = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${minutes}分${secs}秒`;
  }
  
  if (seconds < 86400) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return `${hours}时${minutes}分`;
  }
  
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  return `${days}天${hours}时`;
}

/**
 * 从 aria2 文件列表中提取文件名
 */
function getFilenameFromAria2Files(files: Aria2DownloadStatus['files']): string {
  if (!files || files.length === 0) {
    return 'unknown';
  }
  
  // 获取第一个文件的路径
  const firstFile = files[0];
  const path = firstFile.path;
  
  // 从路径中提取文件名
  if (path) {
    const parts = path.split(/[/\\]/);
    const filename = parts[parts.length - 1];
    if (filename && filename.length > 0) {
      return filename;
    }
  }
  
  return 'unknown';
}

/**
 * 从 aria2 文件列表中提取 URL
 */
function getUrlFromAria2Files(files: Aria2DownloadStatus['files']): string {
  if (!files || files.length === 0) {
    return '';
  }
  
  const firstFile = files[0];
  const uris = firstFile.uris;
  
  if (uris && uris.length > 0) {
    return uris[0].uri;
  }
  
  return '';
}

/**
 * 将 aria2 原始状态转换为 DownloadTask
 */
export function aria2StatusToDownloadTask(
  status: Aria2DownloadStatus
): DownloadTask {
  const totalLength = parseInt(status.totalLength || '0', 10);
  const completedLength = parseInt(status.completedLength || '0', 10);
  const downloadSpeed = parseInt(status.downloadSpeed || '0', 10);
  const uploadSpeed = parseInt(status.uploadSpeed || '0', 10);
  const connections = parseInt(status.connections || '0', 10);
  
  // 计算进度
  const progress = totalLength > 0 
    ? Math.min(100, Math.round((completedLength / totalLength) * 100)) 
    : 0;
  
  // 计算预计剩余时间
  let eta: number | undefined;
  if (downloadSpeed > 0 && totalLength > 0) {
    const remaining = totalLength - completedLength;
    if (remaining > 0) {
      eta = Math.floor(remaining / downloadSpeed);
    }
  }
  
  // 获取文件名
  const filename = getFilenameFromAria2Files(status.files);
  
  // 获取 URL
  const url = getUrlFromAria2Files(status.files);
  
  const task: DownloadTask = {
    gid: status.gid,
    filename,
    url,
    
    status: status.status,
    statusText: DOWNLOAD_STATUS_LABELS[status.status] || status.status,
    
    totalLength,
    completedLength,
    progress,
    
    downloadSpeed,
    uploadSpeed,
    
    connections,
    
    errorCode: status.errorCode ? parseInt(status.errorCode, 10) : undefined,
    errorMessage: status.errorMessage,
    
    addedAt: Date.now(),
    
    // 派生字段
    eta,
    formattedSpeed: formatSpeed(downloadSpeed),
    formattedTotal: formatFileSize(totalLength),
    formattedCompleted: formatFileSize(completedLength)
  };
  
  return task;
}

/**
 * 批量转换 aria2 状态为 DownloadTask 数组
 */
export function aria2StatusesToDownloadTasks(
  statuses: Aria2DownloadStatus[]
): DownloadTask[] {
  return statuses.map(status => aria2StatusToDownloadTask(status));
}
