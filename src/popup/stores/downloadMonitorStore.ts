import { create } from 'zustand';
import type { DownloadTask } from '@/shared/types';
import { browserApi } from '@/shared/utils/browserApi';
import { formatETA, formatSpeed, formatFileSize } from '@/shared/utils/urlParser';

interface DownloadMonitorStore {
  activeTasks: DownloadTask[];
  waitingTasks: DownloadTask[];
  completedTasks: DownloadTask[];
  errorTasks: DownloadTask[];
  
  globalSpeed: {
    download: number;
    upload: number;
  };
  
  taskCounts: {
    active: number;
    waiting: number;
    stopped: number;
  };
  
  isMonitoring: boolean;
  isLoading: boolean;
  error: string | null;
  lastUpdateTime: number;
  
  monitorInterval: number;
  intervalId: number | null;
  
  // Actions
  fetchDownloadTasks: () => Promise<void>;
  fetchGlobalStat: () => Promise<void>;
  refreshAll: () => Promise<void>;
  
  startMonitoring: (interval?: number) => void;
  stopMonitoring: () => void;
  
  pauseTask: (gid: string) => Promise<void>;
  resumeTask: (gid: string) => Promise<void>;
  removeTask: (gid: string, force?: boolean) => Promise<void>;
  
  clearError: () => void;
  clearCompleted: () => void;
}

export const useDownloadMonitorStore = create<DownloadMonitorStore>((set, get) => ({
  activeTasks: [],
  waitingTasks: [],
  completedTasks: [],
  errorTasks: [],
  
  globalSpeed: {
    download: 0,
    upload: 0
  },
  
  taskCounts: {
    active: 0,
    waiting: 0,
    stopped: 0
  },
  
  isMonitoring: false,
  isLoading: false,
  error: null,
  lastUpdateTime: 0,
  
  monitorInterval: 2000,
  intervalId: null,

  fetchDownloadTasks: async () => {
    set({ isLoading: true, error: null });
    
    try {
      const response = await browserApi.runtime.sendMessage({
        action: 'getDownloadTasks'
      });
      
      if (response.success && response.data) {
        const { activeTasks, waitingTasks, completedTasks, errorTasks } = response.data;
        
        // 格式化派生字段
        const formatTasks = (tasks: DownloadTask[]): DownloadTask[] => {
          return tasks.map(task => ({
            ...task,
            formattedSpeed: formatSpeed(task.downloadSpeed),
            formattedTotal: formatFileSize(task.totalLength),
            formattedCompleted: formatFileSize(task.completedLength),
            eta: task.eta
          }));
        };
        
        set({
          activeTasks: formatTasks(activeTasks || []),
          waitingTasks: formatTasks(waitingTasks || []),
          completedTasks: formatTasks(completedTasks || []),
          errorTasks: formatTasks(errorTasks || []),
          lastUpdateTime: Date.now(),
          isLoading: false
        });
      } else {
        set({ 
          error: response.error || 'Failed to fetch download tasks',
          isLoading: false
        });
      }
    } catch (error) {
      set({ 
        error: error instanceof Error ? error.message : 'Failed to fetch download tasks',
        isLoading: false
      });
    }
  },

  fetchGlobalStat: async () => {
    try {
      const response = await browserApi.runtime.sendMessage({
        action: 'getGlobalStat'
      });
      
      if (response.success && response.data) {
        set({
          globalSpeed: {
            download: response.data.downloadSpeed || 0,
            upload: response.data.uploadSpeed || 0
          },
          taskCounts: {
            active: response.data.numActive || 0,
            waiting: response.data.numWaiting || 0,
            stopped: response.data.numStopped || 0
          }
        });
      }
    } catch {
      // 静默失败，不影响用户体验
    }
  },

  refreshAll: async () => {
    await Promise.all([
      get().fetchDownloadTasks(),
      get().fetchGlobalStat()
    ]);
  },

  startMonitoring: (interval?: number) => {
    const { stopMonitoring, refreshAll } = get();
    
    // 先停止现有的监控
    stopMonitoring();
    
    const newInterval = interval || get().monitorInterval;
    
    // 立即刷新一次
    refreshAll();
    
    // 设置定时器
    const intervalId = window.setInterval(() => {
      refreshAll();
    }, newInterval);
    
    set({
      isMonitoring: true,
      monitorInterval: newInterval,
      intervalId
    });
  },

  stopMonitoring: () => {
    const { intervalId } = get();
    
    if (intervalId !== null) {
      clearInterval(intervalId);
    }
    
    set({
      isMonitoring: false,
      intervalId: null
    });
  },

  pauseTask: async (gid: string) => {
    try {
      const response = await browserApi.runtime.sendMessage({
        action: 'pauseDownload',
        gid
      });
      
      if (response.success) {
        // 刷新任务列表
        get().fetchDownloadTasks();
      } else {
        throw new Error(response.error || 'Failed to pause download');
      }
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to pause download' });
      throw error;
    }
  },

  resumeTask: async (gid: string) => {
    try {
      const response = await browserApi.runtime.sendMessage({
        action: 'resumeDownload',
        gid
      });
      
      if (response.success) {
        get().fetchDownloadTasks();
      } else {
        throw new Error(response.error || 'Failed to resume download');
      }
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to resume download' });
      throw error;
    }
  },

  removeTask: async (gid: string, force: boolean = false) => {
    try {
      const action = force ? 'forceRemoveDownload' : 'removeDownload';
      const response = await browserApi.runtime.sendMessage({
        action,
        gid
      });
      
      if (response.success) {
        get().fetchDownloadTasks();
      } else {
        throw new Error(response.error || 'Failed to remove download');
      }
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to remove download' });
      throw error;
    }
  },

  clearError: () => {
    set({ error: null });
  },

  clearCompleted: () => {
    set({
      completedTasks: [],
      errorTasks: []
    });
  }
}));
