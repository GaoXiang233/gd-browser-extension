import type { Link, ExtensionSettings, FileCategory } from '@/shared/types';
import { getFilenameFromUrl, getFileExtension, sanitizeFilename, isDownloadLink, isBlacklisted, getDomain, getFileCategory } from '@/shared/utils/urlParser';
import { browserApi } from '@/shared/utils/browserApi';
import { STORAGE_KEYS, DEFAULT_SETTINGS } from '@/shared/constants';

/**
 * 流媒体相关常量
 */
const STREAMING_EXTENSIONS = [
  '.m3u8', '.m3u', '.mpd', '.m4s',
  '.ts', '.m2ts', '.f4v', '.f4p'
];

/**
 * 可能包含视频 URL 的 data 属性
 */
const VIDEO_DATA_ATTRIBUTES = [
  'data-src', 'data-url', 'data-video', 'data-mp4',
  'data-hls', 'data-m3u8', 'data-stream',
  'data-source', 'data-video-url'
];

/**
 * 链接捕获服务
 * 负责从页面中提取下载链接
 */
export class LinkCaptureService {
  private capturedLinks = new Set<string>();
  private observer: MutationObserver | null = null;
  private scanInterval: number | null = null;
  private settings: ExtensionSettings = DEFAULT_SETTINGS;

  constructor() {
    // 初始化时加载设置
    this.loadSettings();
    // 监听设置变化
    this.setupStorageListener();
  }

  /**
   * 加载用户设置
   */
  private async loadSettings() {
    try {
      const result = await browserApi.storage.get([STORAGE_KEYS.SETTINGS]);
      if (result[STORAGE_KEYS.SETTINGS]) {
        this.settings = { ...DEFAULT_SETTINGS, ...result[STORAGE_KEYS.SETTINGS] };
      }
    } catch (error) {
      console.error('Failed to load settings:', error);
    }
  }

  /**
   * 监听 storage 变化，实时更新设置
   */
  private setupStorageListener() {
    // 直接使用原生 chrome.storage.onChanged API
    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName === 'local' && changes[STORAGE_KEYS.SETTINGS]) {
        const newSettings = changes[STORAGE_KEYS.SETTINGS].newValue;
        if (newSettings) {
          this.settings = { ...DEFAULT_SETTINGS, ...newSettings };
          console.log('[LinkCapture] Settings updated:', this.settings);
        }
      }
    });
  }

  /**
   * 根据设置过滤链接
   * @returns true 表示应该捕获该链接，false 表示应该过滤掉
   */
  private shouldCaptureLink(url: string, fileType: string): boolean {
    // 1. URL 黑名单检查
    if (this.settings.urlBlacklist.length > 0) {
      if (isBlacklisted(url, this.settings.urlBlacklist)) {
        return false;
      }
    }

    // 2. 域名白名单检查（如果启用）
    if (this.settings.domainWhitelist.length > 0) {
      const domain = getDomain(url);
      const isWhitelisted = this.settings.domainWhitelist.some(whitelist => {
        try {
          const regex = new RegExp(whitelist);
          return regex.test(domain);
        } catch {
          return domain.includes(whitelist);
        }
      });

      if (!isWhitelisted) {
        return false;
      }
    }

    // 3. 文件类型过滤（如果指定了类型）
    if (this.settings.fileTypes.length > 0) {
      // 如果设置了文件类型，只捕获这些类型
      const hasMatchingType = this.settings.fileTypes.some(type => {
        return fileType.toLowerCase() === type.toLowerCase();
      });

      if (!hasMatchingType) {
        return false;
      }
    }

    // 注意：minFileSize 的过滤在网络层（networkSniffer）中进行，
    // 因为 DOM 捕获无法获取文件大小

    return true;
  }

  /**
   * 捕获页面现有链接
   */
  captureExistingLinks(): Link[] {
    const links: Link[] = [];

    // 捕获 <a> 标签
    document.querySelectorAll('a[href]').forEach(element => {
      const link = this.processLinkElement(element as HTMLAnchorElement);
      if (link) links.push(link);
    });

    // 捕获 <video> 标签（带有 src 属性）
    document.querySelectorAll('video[src]').forEach(element => {
      const link = this.processMediaElement(element as HTMLVideoElement, 'video');
      if (link) links.push(link);
    });

    // 捕获 <video> 标签（带有 data-src 等懒加载属性）
    document.querySelectorAll('video').forEach(element => {
      const link = this.processVideoWithDataAttributes(element as HTMLVideoElement);
      if (link) links.push(link);
    });

    // 捕获 <audio> 标签
    document.querySelectorAll('audio[src]').forEach(element => {
      const link = this.processMediaElement(element as HTMLAudioElement, 'audio');
      if (link) links.push(link);
    });

    // 捕获 <source> 标签
    document.querySelectorAll('video source, audio source').forEach(element => {
      const link = this.processSourceElement(element as HTMLSourceElement);
      if (link) links.push(link);
    });

    // 捕获页面中可能存在的 M3U8 链接（隐藏在 data 属性中）
    const m3u8Links = this.captureM3U8FromDataAttributes();
    links.push(...m3u8Links);

    // 捕获 iframe 中的视频（如果允许跨域访问）
    try {
      document.querySelectorAll('iframe').forEach(iframe => {
        const iframeLinks = this.captureLinksFromIframe(iframe);
        links.push(...iframeLinks);
      });
    } catch (e) {
      // 跨域 iframe 无法访问，忽略
    }

    return links;
  }

  /**
   * 处理带有 data-src 等懒加载属性的 video 元素
   */
  private processVideoWithDataAttributes(element: HTMLVideoElement): Link | null {
    // 如果元素已有 src 属性，则已经处理过
    if (element.src && this.capturedLinks.has(element.src)) {
      return null;
    }

    // 检查各种 data 属性
    for (const attrName of VIDEO_DATA_ATTRIBUTES) {
      const url = element.getAttribute(attrName);
      if (url && url.trim() && !this.capturedLinks.has(url)) {
        // 验证是否为有效的 URL
        try {
          let fullUrl = url;
          // 如果是相对路径，转换为绝对路径
          if (!url.startsWith('http://') && !url.startsWith('https://')) {
            fullUrl = new URL(url, window.location.href).href;
          }

          const filename = sanitizeFilename(getFilenameFromUrl(fullUrl));
          const fileType = getFileExtension(filename);

          // 应用设置过滤
          if (!this.shouldCaptureLink(fullUrl, fileType)) {
            continue;
          }

          this.capturedLinks.add(fullUrl);

          // 检查是否为流媒体
          const ext = fileType.toLowerCase();
          let category: FileCategory = 'video';
          if (ext === '.m3u8' || ext === '.m3u' || ext === '.mpd') {
            category = 'video';
          } else if (ext === '.mp3' || ext === '.aac' || ext === '.ogg' || ext === '.m4a') {
            category = 'audio';
          }

          return {
            id: `video_${Date.now()}_${Math.random()}`,
            url: fullUrl,
            filename,
            size: null,
            fileType,
            category,
            selected: true,
            capturedAt: Date.now(),
            source: 'page'
          };
        } catch (e) {
          console.warn('Failed to process data-src URL:', url, e);
        }
      }
    }

    return null;
  }

  /**
   * 从 data 属性中捕获 M3U8 链接
   * 许多视频播放器会将 M3U8 地址存储在 data 属性中
   */
  private captureM3U8FromDataAttributes(): Link[] {
    const links: Link[] = [];
    const seenUrls = new Set<string>();

    // 检查所有元素的 data 属性
    const allElements = document.querySelectorAll('*');
    allElements.forEach(element => {
      const attributes = element.attributes;
      for (let i = 0; i < attributes.length; i++) {
        const attr = attributes[i];
        const attrName = attr.name.toLowerCase();
        const attrValue = attr.value;

        // 检查属性名是否包含视频相关关键词
        if (attrName.startsWith('data-')) {
          // 检查属性值是否看起来像 M3U8 或视频 URL
          const looksLikeVideoUrl = 
            attrValue.includes('.m3u8') ||
            attrValue.includes('.mpd') ||
            attrValue.includes('.mp4') ||
            attrValue.includes('.mkv') ||
            attrValue.includes('video') ||
            attrValue.includes('stream') ||
            attrValue.includes('playlist') ||
            attrValue.includes('manifest');

          if (looksLikeVideoUrl) {
            // 尝试提取 URL
            // 属性值可能是纯 URL，也可能是 JSON，或者包含 URL 的字符串
            const urls = this.extractUrlsFromString(attrValue);
            urls.forEach(url => {
              if (!seenUrls.has(url) && !this.capturedLinks.has(url)) {
                const ext = getFileExtension(url).toLowerCase();
                const isStreaming = STREAMING_EXTENSIONS.includes(ext);
                
                if (isStreaming || ext === '.mp4' || ext === '.mkv' || ext === '.webm') {
                  const filename = sanitizeFilename(getFilenameFromUrl(url));
                  const fileType = getFileExtension(filename);
                  const category = ext === '.mp3' || ext === '.aac' || ext === '.ogg' ? 'audio' : 'video';

                  if (this.shouldCaptureLink(url, fileType)) {
                    seenUrls.add(url);
                    this.capturedLinks.add(url);
                    links.push({
                      id: `m3u8_${Date.now()}_${Math.random()}`,
                      url,
                      filename,
                      size: null,
                      fileType,
                      category,
                      selected: true,
                      capturedAt: Date.now(),
                      source: 'page'
                    });
                  }
                }
              }
            });
          }
        }
      }
    });

    return links;
  }

  /**
   * 从字符串中提取 URL
   */
  private extractUrlsFromString(str: string): string[] {
    const urls: string[] = [];
    const seen = new Set<string>();

    // URL 正则表达式
    const urlRegex = /(https?:\/\/[^\s"'<>\[\]{}|\\^`]+)/g;
    let match;

    while ((match = urlRegex.exec(str)) !== null) {
      let url = match[0];
      // 移除可能的尾随标点
      url = url.replace(/[.,;:!?)\]}]+$/, '');
      
      // 转换为绝对路径
      try {
        if (!url.startsWith('http://') && !url.startsWith('https://')) {
          url = new URL(url, window.location.href).href;
        }
        if (!seen.has(url)) {
          seen.add(url);
          urls.push(url);
        }
      } catch (e) {
        // 无效 URL，跳过
      }
    }

    // 尝试从 JSON 中提取
    try {
      const json = JSON.parse(str);
      this.extractUrlsFromObject(json, urls, seen);
    } catch (e) {
      // 不是 JSON，忽略
    }

    return urls;
  }

  /**
   * 从对象中递归提取 URL
   */
  private extractUrlsFromObject(obj: any, urls: string[], seen: Set<string>): void {
    if (!obj) return;

    if (typeof obj === 'string') {
      if (obj.startsWith('http://') || obj.startsWith('https://')) {
        if (!seen.has(obj)) {
          seen.add(obj);
          urls.push(obj);
        }
      }
      return;
    }

    if (Array.isArray(obj)) {
      obj.forEach(item => this.extractUrlsFromObject(item, urls, seen));
      return;
    }

    if (typeof obj === 'object') {
      for (const key in obj) {
        this.extractUrlsFromObject(obj[key], urls, seen);
      }
    }
  }

  /**
   * 从 iframe 中捕获链接
   */
  private captureLinksFromIframe(iframe: HTMLIFrameElement): Link[] {
    const links: Link[] = [];

    try {
      // 尝试访问 iframe 内容文档
      const doc = iframe.contentDocument || iframe.contentWindow?.document;
      if (!doc) return links;

      // 捕获 video 元素
      doc.querySelectorAll('video[src]').forEach(element => {
        const link = this.processMediaElementFromIframe(element as HTMLVideoElement, 'video', iframe.src);
        if (link) links.push(link);
      });

      // 捕获 source 元素
      doc.querySelectorAll('video source, audio source').forEach(element => {
        const sourceEl = element as HTMLSourceElement;
        const src = sourceEl.src;
        if (src && !this.capturedLinks.has(src)) {
          let fullUrl = src;
          try {
            if (!src.startsWith('http://') && !src.startsWith('https://')) {
              fullUrl = new URL(src, iframe.src).href;
            }

            const filename = sanitizeFilename(getFilenameFromUrl(fullUrl));
            const fileType = getFileExtension(filename);
            const category = getFileCategory(fileType);

            if (this.shouldCaptureLink(fullUrl, fileType)) {
              this.capturedLinks.add(fullUrl);
              links.push({
                id: `iframe_${Date.now()}_${Math.random()}`,
                url: fullUrl,
                filename,
                size: null,
                fileType,
                category,
                selected: true,
                capturedAt: Date.now(),
                source: 'iframe'
              });
            }
          } catch (e) {
            // 忽略无效 URL
          }
        }
      });
    } catch (e) {
      // 跨域 iframe 无法访问，忽略
    }

    return links;
  }

  /**
   * 处理来自 iframe 的媒体元素
   */
  private processMediaElementFromIframe(
    element: HTMLVideoElement | HTMLAudioElement,
    type: 'video' | 'audio',
    baseUrl: string
  ): Link | null {
    let url = element.src;
    if (!url || this.capturedLinks.has(url)) return null;

    // 转换为绝对路径
    try {
      if (!url.startsWith('http://') && !url.startsWith('https://')) {
        url = new URL(url, baseUrl).href;
      }

      const filename = sanitizeFilename(getFilenameFromUrl(url));
      const fileType = getFileExtension(filename);

      if (!this.shouldCaptureLink(url, fileType)) {
        return null;
      }

      this.capturedLinks.add(url);

      return {
        id: `iframe_${type}_${Date.now()}_${Math.random()}`,
        url,
        filename,
        size: null,
        fileType,
        category: type === 'video' ? 'video' : 'audio',
        selected: true,
        capturedAt: Date.now(),
        source: 'iframe'
      };
    } catch (e) {
      return null;
    }
  }

  /**
   * 处理 <a> 标签
   */
  private processLinkElement(element: HTMLAnchorElement): Link | null {
    const url = element.href;
    if (!url || this.capturedLinks.has(url)) return null;

    // 过滤掉页面内锚点和 javascript: 链接
    if (url.startsWith('#') || url.startsWith('javascript:')) return null;

    // 只捕获看起来像下载链接的 URL
    if (!isDownloadLink(url, element)) return null;

    const filename = sanitizeFilename(getFilenameFromUrl(url));
    const fileType = getFileExtension(filename);

    // 应用设置过滤
    if (!this.shouldCaptureLink(url, fileType)) {
      return null;
    }

    this.capturedLinks.add(url);

    return {
      id: `link_${Date.now()}_${Math.random()}`,
      url,
      filename,
      size: null,
      fileType,
      category: getFileCategory(fileType),
      selected: true,
      capturedAt: Date.now(),
      source: 'page'
    };
  }

  /**
   * 处理 <video> 或 <audio> 标签
   */
  private processMediaElement(
    element: HTMLVideoElement | HTMLAudioElement,
    type: 'video' | 'audio'
  ): Link | null {
    const url = element.src;
    if (!url || this.capturedLinks.has(url)) return null;

    const filename = sanitizeFilename(getFilenameFromUrl(url));
    const fileType = getFileExtension(filename);

    // 应用设置过滤
    if (!this.shouldCaptureLink(url, fileType)) {
      return null;
    }

    this.capturedLinks.add(url);

    return {
      id: `${type}_${Date.now()}_${Math.random()}`,
      url,
      filename,
      size: null,
      fileType,
      category: type === 'video' ? 'video' : 'audio',
      selected: true,
      capturedAt: Date.now(),
      source: 'page'
    };
  }

  /**
   * 处理 <source> 标签
   */
  private processSourceElement(element: HTMLSourceElement): Link | null {
    const url = element.src;
    if (!url || this.capturedLinks.has(url)) return null;

    const filename = sanitizeFilename(getFilenameFromUrl(url));
    const fileType = getFileExtension(filename);

    // 应用设置过滤
    if (!this.shouldCaptureLink(url, fileType)) {
      return null;
    }

    this.capturedLinks.add(url);

    // 根据父元素类型判断分类
    const parent = element.parentElement;
    let category: FileCategory = 'video';
    if (parent?.tagName === 'AUDIO') {
      category = 'audio';
    } else {
      // 根据扩展名判断
      category = getFileCategory(fileType);
    }

    return {
      id: `source_${Date.now()}_${Math.random()}`,
      url,
      filename,
      size: null,
      fileType,
      category,
      selected: true,
      capturedAt: Date.now(),
      source: 'page'
    };
  }

  /**
   * 开始监听页面变化
   */
  startCapture(callback: (links: Link[]) => void) {
    // 立即捕获现有链接
    const existingLinks = this.captureExistingLinks();
    if (existingLinks.length > 0) {
      callback(existingLinks);
    }

    // 监听 DOM 变化
    this.observer = new MutationObserver((mutations) => {
      const newLinks: Link[] = [];

      for (const mutation of mutations) {
        // 监听子节点添加
        if (mutation.type === 'childList') {
          mutation.addedNodes.forEach((node) => {
            if (node.nodeType === Node.ELEMENT_NODE) {
              const links = this.captureLinksInElement(node as Element);
              newLinks.push(...links);
            }
          });
        }

        // 监听属性变化（href/src 延迟赋值）
        if (mutation.type === 'attributes') {
          const target = mutation.target as Element;
          const attributeName = mutation.attributeName;

          if (attributeName === 'href' && target.tagName === 'A') {
            const link = this.processLinkElement(target as HTMLAnchorElement);
            if (link) newLinks.push(link);
          } else if (attributeName === 'src') {
            if (target.tagName === 'VIDEO') {
              const link = this.processMediaElement(target as HTMLVideoElement, 'video');
              if (link) newLinks.push(link);
            } else if (target.tagName === 'AUDIO') {
              const link = this.processMediaElement(target as HTMLAudioElement, 'audio');
              if (link) newLinks.push(link);
            } else if (target.tagName === 'SOURCE') {
              const link = this.processSourceElement(target as HTMLSourceElement);
              if (link) newLinks.push(link);
            }
          } else if (attributeName && attributeName.startsWith('data-')) {
            // 处理 data 属性变化（懒加载视频）
            if (target.tagName === 'VIDEO') {
              const link = this.processVideoWithDataAttributes(target as HTMLVideoElement);
              if (link) newLinks.push(link);
            }
          }
        }
      }

      if (newLinks.length > 0) {
        callback(newLinks);
      }
    });

    // 构建要监听的属性列表
    const attributeFilter: string[] = ['href', 'src', ...VIDEO_DATA_ATTRIBUTES];

    this.observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter
    });

    // 添加定期扫描（用于捕获 MutationObserver 可能漏掉的动态加载视频）
    // 许多视频播放器会通过复杂的方式加载视频，MutationObserver 可能无法捕获
    let scanCount = 0;
    this.scanInterval = window.setInterval(() => {
      scanCount++;
      
      // 前 30 秒每 2 秒扫描一次，之后每 10 秒扫描一次
      const shouldScan = 
        scanCount <= 15 ||  // 前 15 次（30秒）每 2 秒
        scanCount % 5 === 0; // 之后每 10 秒
      
      if (shouldScan) {
        // 重新扫描页面中的 video 元素和 data 属性
        const newLinks: Link[] = [];
        
        // 检查所有 video 元素
        document.querySelectorAll('video').forEach(element => {
          // 尝试使用 processVideoWithDataAttributes 捕获
          const link = this.processVideoWithDataAttributes(element as HTMLVideoElement);
          if (link) newLinks.push(link);
        });
        
        // 检查所有元素的 data 属性中是否有新的 M3U8 链接
        const m3u8Links = this.captureM3U8FromDataAttributes();
        newLinks.push(...m3u8Links);
        
        if (newLinks.length > 0) {
          callback(newLinks);
        }
      }
    }, 2000);  // 每 2 秒检查一次
  }

  /**
   * 在指定元素中捕获链接
   */
  private captureLinksInElement(element: Element): Link[] {
    const links: Link[] = [];

    // 检查元素本身是否是链接
    if (element.tagName === 'A') {
      const link = this.processLinkElement(element as HTMLAnchorElement);
      if (link) links.push(link);
    } else if (element.tagName === 'VIDEO') {
      // 对于 video 元素，检查 src 和 data 属性
      const videoEl = element as HTMLVideoElement;
      if (videoEl.src) {
        const link = this.processMediaElement(videoEl, 'video');
        if (link) links.push(link);
      }
      // 同时检查 data 属性
      const dataLink = this.processVideoWithDataAttributes(videoEl);
      if (dataLink) links.push(dataLink);
    } else if (element.tagName === 'AUDIO') {
      const link = this.processMediaElement(element as HTMLAudioElement, 'audio');
      if (link) links.push(link);
    }

    // 递归查找子元素
    element.querySelectorAll('a[href]').forEach(el => {
      const link = this.processLinkElement(el as HTMLAnchorElement);
      if (link) links.push(link);
    });

    element.querySelectorAll('video[src]').forEach(el => {
      const link = this.processMediaElement(el as HTMLVideoElement, 'video');
      if (link) links.push(link);
    });

    element.querySelectorAll('audio[src]').forEach(el => {
      const link = this.processMediaElement(el as HTMLAudioElement, 'audio');
      if (link) links.push(link);
    });

    return links;
  }

  /**
   * 停止监听
   */
  stopCapture() {
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }
    if (this.scanInterval) {
      clearInterval(this.scanInterval);
      this.scanInterval = null;
    }
  }

  /**
   * 清空已捕获的链接记录
   */
  clear() {
    this.capturedLinks.clear();
  }

  /**
   * 获取所有已捕获的链接 URL
   */
  getCapturedUrls(): string[] {
    return Array.from(this.capturedLinks);
  }
}
