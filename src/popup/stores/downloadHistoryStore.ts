import { create } from 'zustand';
import type { DownloadHistoryItem, DownloadHistoryQuery, DownloadHistoryStats, FileCategory } from '@/shared/types';
import { browserApi } from '@/shared/utils/browserApi';
import { STORAGE_KEYS, FILE_CATEGORY_LABELS } from '@/shared/constants';

interface DownloadHistoryStore {
  items: DownloadHistoryItem[];
  filteredItems: DownloadHistoryItem[];
  isLoading: boolean;
  error: string | null;
  stats: DownloadHistoryStats | null;
  
  searchQuery: string;
  categoryFilter: FileCategory | 'all';
  statusFilter: 'all' | 'success' | 'failed';
  
  loadHistory: () => Promise<void>;
  loadStats: () => Promise<void>;
  
  applyFilters: () => void;
  
  setSearchQuery: (query: string) => void;
  setCategoryFilter: (category: FileCategory | 'all') => void;
  setStatusFilter: (status: 'all' | 'success' | 'failed') => void;
  
  removeItem: (id: string) => Promise<void>;
  clearItems: (ids?: string[]) => Promise<void>;
  clearAll: () => Promise<void>;
  
  resendDownload: (id: string) => Promise<void>;
  
  clearError: () => void;
}

export const useDownloadHistoryStore = create<DownloadHistoryStore>((set, get) => ({
  items: [],
  filteredItems: [],
  isLoading: false,
  error: null,
  stats: null,
  
  searchQuery: '',
  categoryFilter: 'all',
  statusFilter: 'all',

  loadHistory: async () => {
    set({ isLoading: true, error: null });
    
    try {
      const response = await browserApi.runtime.sendMessage({
        action: 'getDownloadHistory'
      });
      
      if (response.success && response.data) {
        const items = response.data as DownloadHistoryItem[];
        set({ 
          items,
          isLoading: false
        });
        // 应用筛选
        get().applyFilters();
      } else {
        set({ 
          error: response.error || 'Failed to load history',
          isLoading: false
        });
      }
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to load history',
        isLoading: false
      });
    }
  },

  loadStats: async () => {
    try {
      const response = await browserApi.runtime.sendMessage({
        action: 'getDownloadHistoryStats'
      });
      
      if (response.success && response.data) {
        set({ stats: response.data });
      }
    } catch (error) {
      console.error('Failed to load stats:', error);
    }
  },

  applyFilters: () => {
    const { items, searchQuery, categoryFilter, statusFilter } = get();
    
    let filtered = [...items];
    
    // 关键词搜索
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(item => 
        item.filename.toLowerCase().includes(query) ||
        item.url.toLowerCase().includes(query)
      );
    }
    
    // 分类筛选
    if (categoryFilter !== 'all') {
      filtered = filtered.filter(item => item.category === categoryFilter);
    }
    
    // 状态筛选
    if (statusFilter === 'success') {
      filtered = filtered.filter(item => item.success);
    } else if (statusFilter === 'failed') {
      filtered = filtered.filter(item => !item.success);
    }
    
    // 按时间倒序排列
    filtered.sort((a, b) => b.sentAt - a.sentAt);
    
    set({ filteredItems: filtered });
  },

  setSearchQuery: (query: string) => {
    set({ searchQuery: query });
    get().applyFilters();
  },

  setCategoryFilter: (category: FileCategory | 'all') => {
    set({ categoryFilter: category });
    get().applyFilters();
  },

  setStatusFilter: (status: 'all' | 'success' | 'failed') => {
    set({ statusFilter: status });
    get().applyFilters();
  },

  removeItem: async (id: string) => {
    try {
      const response = await browserApi.runtime.sendMessage({
        action: 'removeDownloadHistory',
        id
      });
      
      if (response.success) {
        set(state => ({
          items: state.items.filter(item => item.id !== id)
        }));
        get().applyFilters();
        get().loadStats();
      }
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to remove item'
      });
    }
  },

  clearItems: async (ids?: string[]) => {
    try {
      const response = await browserApi.runtime.sendMessage({
        action: 'clearDownloadHistory',
        ids
      });
      
      if (response.success) {
        if (ids) {
          set(state => ({
            items: state.items.filter(item => !ids.includes(item.id))
          }));
        } else {
          set({ items: [], filteredItems: [] });
        }
        get().applyFilters();
        get().loadStats();
      }
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to clear items'
      });
    }
  },

  clearAll: async () => {
    await get().clearItems();
  },

  resendDownload: async (id: string) => {
    try {
      const response = await browserApi.runtime.sendMessage({
        action: 'resendDownload',
        id
      });
      
      if (!response.success) {
        throw new Error(response.error || 'Failed to resend download');
      }
      
      // 重新加载历史记录以更新状态
      await get().loadHistory();
      await get().loadStats();
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to resend download'
      });
      throw error;
    }
  },

  clearError: () => {
    set({ error: null });
  }
}));
