import React, { useEffect, useState, useRef } from 'react';
import { browserApi } from '@/shared/utils/browserApi';
import { DEFAULT_SETTINGS, DEFAULT_RENAME_RULES, STORAGE_KEYS } from '@/shared/constants';
import type { ExtensionSettings } from '@/shared/types';
import { Download, Upload, RefreshCw, CheckCircle, AlertCircle, FileText, Trash2, ChevronDown, ChevronUp } from 'lucide-react';

interface ExportConfig {
  version: string;
  exportedAt: number;
  settings: Partial<ExtensionSettings>;
}

interface ImportResult {
  success: boolean;
  error?: string;
  importedKeys: string[];
}

function ImportExport() {
  const [settings, setSettings] = useState<ExtensionSettings>(DEFAULT_SETTINGS);
  const [saved, setSaved] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState(false);
  const [importedData, setImportedData] = useState<ExportConfig | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);
  
  // 选择要导入/导出的设置项
  const [exportOptions, setExportOptions] = useState({
    general: true,
    linkCapture: true,
    renameRules: true,
    connection: true,
    privacy: true
  });
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    const result = await browserApi.storage.get([STORAGE_KEYS.SETTINGS]);
    const storedSettings = result[STORAGE_KEYS.SETTINGS];

    if (storedSettings) {
      const mergedSettings = {
        ...DEFAULT_SETTINGS,
        ...storedSettings,
        renameRules: {
          ...DEFAULT_RENAME_RULES,
          ...storedSettings.renameRules
        }
      };
      setSettings(mergedSettings);
    }
  };

  // 构建导出配置
  const buildExportConfig = (): ExportConfig => {
    const config: Partial<ExtensionSettings> = {};

    if (exportOptions.general) {
      config.autoCapture = settings.autoCapture;
      config.showNotifications = settings.showNotifications;
      config.autoSend = settings.autoSend;
      config.minimizeAfterSend = settings.minimizeAfterSend;
      config.theme = settings.theme;
      config.language = settings.language;
      config.enableAnalytics = settings.enableAnalytics;
      config.debugMode = settings.debugMode;
    }

    if (exportOptions.linkCapture) {
      config.minFileSize = settings.minFileSize;
      config.fileTypes = settings.fileTypes;
      config.urlBlacklist = settings.urlBlacklist;
      config.domainWhitelist = settings.domainWhitelist;
    }

    if (exportOptions.renameRules) {
      config.renameRules = settings.renameRules;
    }

    if (exportOptions.connection) {
      config.aria2Config = settings.aria2Config;
    }

    if (exportOptions.privacy) {
      config.sendUserAgent = settings.sendUserAgent;
      config.sendReferer = settings.sendReferer;
      config.sendCookies = settings.sendCookies;
      config.sendAuthorization = settings.sendAuthorization;
    }

    return {
      version: '1.0',
      exportedAt: Date.now(),
      settings: config
    };
  };

  // 导出配置
  const handleExport = () => {
    const exportConfig = buildExportConfig();
    const jsonString = JSON.stringify(exportConfig, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    
    const timestamp = new Date().toISOString().slice(0, 10);
    const filename = `gdownload-settings-${timestamp}.json`;
    
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  // 导入配置
  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const content = e.target?.result as string;
        const importedConfig: ExportConfig = JSON.parse(content);
        
        // 验证导入的配置
        if (!importedConfig.version || !importedConfig.settings) {
          setImportError('Invalid configuration file format');
          return;
        }

        setImportedData(importedConfig);
        setImportError(null);
        setImportSuccess(false);
      } catch (error) {
        setImportError('Failed to parse configuration file. Please ensure it is a valid JSON file.');
        setImportedData(null);
      }
    };
    reader.onerror = () => {
      setImportError('Failed to read file');
    };
    reader.readAsText(file);

    // 重置 file input
    event.target.value = '';
  };

  // 应用导入的配置
  const applyImportedConfig = async () => {
    if (!importedData) return;

    try {
      // 合并导入的设置到现有设置
      const currentResult = await browserApi.storage.get([STORAGE_KEYS.SETTINGS]);
      const currentSettings = currentResult[STORAGE_KEYS.SETTINGS] || DEFAULT_SETTINGS;

      const mergedSettings = {
        ...currentSettings,
        ...importedData.settings,
        renameRules: importedData.settings.renameRules
          ? { ...currentSettings.renameRules, ...importedData.settings.renameRules }
          : currentSettings.renameRules
      };

      await browserApi.storage.set({ [STORAGE_KEYS.SETTINGS]: mergedSettings });
      setSettings(mergedSettings);
      setImportSuccess(true);
      setImportedData(null);
      setImportError(null);

      setTimeout(() => setImportSuccess(false), 3000);
    } catch (error) {
      setImportError('Failed to apply imported settings');
    }
  };

  // 预览导入的配置
  const renderImportPreview = () => {
    if (!importedData) return null;

    const { settings } = importedData;
    const items: { label: string; value: string }[] = [];

    if (settings.autoCapture !== undefined) {
      items.push({ label: 'Auto Capture', value: settings.autoCapture ? 'Enabled' : 'Disabled' });
    }
    if (settings.minFileSize !== undefined) {
      items.push({ label: 'Min File Size', value: `${(settings.minFileSize / 1024).toFixed(0)} KB` });
    }
    if (settings.fileTypes && settings.fileTypes.length > 0) {
      items.push({ label: 'File Types', value: settings.fileTypes.join(', ') });
    }
    if (settings.urlBlacklist && settings.urlBlacklist.length > 0) {
      items.push({ label: 'URL Blacklist', value: `${settings.urlBlacklist.length} entries` });
    }
    if (settings.domainWhitelist && settings.domainWhitelist.length > 0) {
      items.push({ label: 'Domain Whitelist', value: `${settings.domainWhitelist.length} entries` });
    }
    if (settings.renameRules?.enabled !== undefined) {
      items.push({ label: 'Rename Rules', value: settings.renameRules.enabled ? 'Enabled' : 'Disabled' });
    }
    if (settings.aria2Config?.url) {
      items.push({ label: 'aria2 URL', value: settings.aria2Config.url });
    }

    return (
      <div style={{
        backgroundColor: 'var(--fill-lighter)',
        borderRadius: 'var(--radius-base)',
        padding: 'var(--space-lg)',
        marginBottom: 'var(--space-lg)'
      }}>
        <h3 style={{
          fontSize: '14px',
          fontWeight: 600,
          marginBottom: 'var(--space-md)',
          color: 'var(--text-primary)'
        }}>
          Import Preview
        </h3>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
          gap: 'var(--space-md)'
        }}>
          {items.map((item, index) => (
            <div key={index} style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 'var(--space-xs)'
            }}>
              <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                {item.label}
              </span>
              <span style={{ fontSize: '13px', color: 'var(--text-primary)', fontWeight: 500 }}>
                {item.value}
              </span>
            </div>
          ))}
        </div>
        {items.length === 0 && (
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', fontStyle: 'italic' }}>
            No settings found in the imported file
          </p>
        )}
        <div style={{
          display: 'flex',
          gap: 'var(--space-md)',
          marginTop: 'var(--space-lg)'
        }}>
          <button
            onClick={applyImportedConfig}
            style={{
              padding: 'var(--space-sm) var(--space-lg)',
              backgroundColor: 'var(--color-primary)',
              color: 'white',
              border: 'none',
              borderRadius: 'var(--radius-base)',
              fontSize: '13px',
              fontWeight: 500,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 'var(--space-sm)'
            }}
          >
            <CheckCircle size={16} />
            Apply Settings
          </button>
          <button
            onClick={() => {
              setImportedData(null);
              setImportError(null);
            }}
            style={{
              padding: 'var(--space-sm) var(--space-lg)',
              backgroundColor: 'transparent',
              color: 'var(--text-secondary)',
              border: '1px solid var(--border-base)',
              borderRadius: 'var(--radius-base)',
              fontSize: '13px',
              fontWeight: 500,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 'var(--space-sm)'
            }}
          >
            <Trash2 size={16} />
            Cancel
          </button>
        </div>
      </div>
    );
  };

  const toggleExportOption = (key: keyof typeof exportOptions) => {
    setExportOptions(prev => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

  return (
    <div>
      <h1 style={{ fontSize: '24px', fontWeight: 600, marginBottom: 'var(--space-xl)' }}>
        Import / Export Settings
      </h1>

      {/* Success/Error Messages */}
      {saved && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 'var(--space-sm)',
          padding: 'var(--space-md)',
          backgroundColor: 'rgba(103, 194, 58, 0.1)',
          border: '1px solid rgba(103, 194, 58, 0.3)',
          borderRadius: 'var(--radius-base)',
          marginBottom: 'var(--space-lg)',
          color: 'var(--color-success)'
        }}>
          <CheckCircle size={18} />
          <span>Settings exported successfully!</span>
        </div>
      )}

      {importSuccess && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 'var(--space-sm)',
          padding: 'var(--space-md)',
          backgroundColor: 'rgba(103, 194, 58, 0.1)',
          border: '1px solid rgba(103, 194, 58, 0.3)',
          borderRadius: 'var(--radius-base)',
          marginBottom: 'var(--space-lg)',
          color: 'var(--color-success)'
        }}>
          <CheckCircle size={18} />
          <span>Settings imported and applied successfully!</span>
        </div>
      )}

      {importError && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 'var(--space-sm)',
          padding: 'var(--space-md)',
          backgroundColor: 'rgba(245, 108, 108, 0.1)',
          border: '1px solid rgba(245, 108, 108, 0.3)',
          borderRadius: 'var(--radius-base)',
          marginBottom: 'var(--space-lg)',
          color: 'var(--color-danger)'
        }}>
          <AlertCircle size={18} />
          <span>{importError}</span>
        </div>
      )}

      {/* Import Section */}
      <div className="options-section">
        <h2 className="options-section-title">Import Settings</h2>
        <p style={{
          fontSize: '13px',
          color: 'var(--text-secondary)',
          marginBottom: 'var(--space-lg)'
        }}>
          Import your configuration from a previously exported JSON file.
        </p>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json"
          onChange={handleFileSelect}
          style={{ display: 'none' }}
        />

        <button
          onClick={() => fileInputRef.current?.click()}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 'var(--space-sm)',
            padding: 'var(--space-md) var(--space-xl)',
            backgroundColor: 'var(--bg-white)',
            color: 'var(--text-primary)',
            border: '2px dashed var(--border-base)',
            borderRadius: 'var(--radius-base)',
            fontSize: '14px',
            fontWeight: 500,
            cursor: 'pointer',
            transition: 'all 0.2s'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.borderColor = 'var(--color-primary)';
            e.currentTarget.style.backgroundColor = 'rgba(64, 158, 255, 0.05)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.borderColor = 'var(--border-base)';
            e.currentTarget.style.backgroundColor = 'var(--bg-white)';
          }}
        >
          <Upload size={20} color="var(--color-primary)" />
          <span>Choose Configuration File</span>
        </button>

        {/* Import Preview */}
        {renderImportPreview()}
      </div>

      {/* Export Section */}
      <div className="options-section">
        <h2 className="options-section-title">Export Settings</h2>
        <p style={{
          fontSize: '13px',
          color: 'var(--text-secondary)',
          marginBottom: 'var(--space-lg)'
        }}>
          Export your current configuration to a JSON file for backup or migration.
        </p>

        {/* Advanced Options Toggle */}
        <button
          onClick={() => setShowAdvanced(!showAdvanced)}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 'var(--space-xs)',
            padding: '0',
            backgroundColor: 'transparent',
            border: 'none',
            color: 'var(--color-primary)',
            fontSize: '13px',
            fontWeight: 500,
            cursor: 'pointer',
            marginBottom: 'var(--space-md)'
          }}
        >
          {showAdvanced ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          <span>{showAdvanced ? 'Hide' : 'Show'} Advanced Options</span>
        </button>

        {/* Export Options */}
        {showAdvanced && (
          <div style={{
            backgroundColor: 'var(--fill-lighter)',
            borderRadius: 'var(--radius-base)',
            padding: 'var(--space-lg)',
            marginBottom: 'var(--space-lg)'
          }}>
            <h3 style={{
              fontSize: '13px',
              fontWeight: 600,
              marginBottom: 'var(--space-md)',
              color: 'var(--text-primary)'
            }}>
              Select Settings to Export
            </h3>
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
              gap: 'var(--space-md)'
            }}>
              {[
                { key: 'general' as const, label: 'General Settings', icon: <FileText size={14} /> },
                { key: 'linkCapture' as const, label: 'Link Capture', icon: <Upload size={14} /> },
                { key: 'renameRules' as const, label: 'Rename Rules', icon: <RefreshCw size={14} /> },
                { key: 'connection' as const, label: 'Connection', icon: <Download size={14} /> },
                { key: 'privacy' as const, label: 'Privacy', icon: <CheckCircle size={14} /> }
              ].map(({ key, label, icon }) => (
                <label
                  key={key}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 'var(--space-sm)',
                    cursor: 'pointer',
                    padding: 'var(--space-sm)',
                    borderRadius: 'var(--radius-base)',
                    transition: 'background-color 0.2s'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = 'var(--fill-light)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = 'transparent';
                  }}
                >
                  <input
                    type="checkbox"
                    checked={exportOptions[key]}
                    onChange={() => toggleExportOption(key)}
                    style={{
                      width: '16px',
                      height: '16px',
                      accentColor: 'var(--color-primary)',
                      cursor: 'pointer'
                    }}
                  />
                  {icon}
                  <span style={{ fontSize: '13px', color: 'var(--text-primary)' }}>
                    {label}
                  </span>
                </label>
              ))}
            </div>
          </div>
        )}

        {/* Export Button */}
        <button
          onClick={handleExport}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 'var(--space-sm)',
            padding: 'var(--space-md) var(--space-xl)',
            backgroundColor: 'var(--color-primary)',
            color: 'white',
            border: 'none',
            borderRadius: 'var(--radius-base)',
            fontSize: '14px',
            fontWeight: 500,
            cursor: 'pointer',
            transition: 'opacity 0.2s'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.opacity = '0.9';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.opacity = '1';
          }}
        >
          <Download size={20} />
          <span>Export Settings</span>
        </button>
      </div>

      {/* Info Section */}
      <div className="options-section">
        <h2 className="options-section-title">About Import / Export</h2>
        <div style={{
          fontSize: '13px',
          color: 'var(--text-secondary)',
          lineHeight: '1.6'
        }}>
          <p style={{ marginBottom: 'var(--space-md)' }}>
            <strong>Export</strong> saves your current settings to a JSON file. This includes:
          </p>
          <ul style={{
            listStyle: 'disc',
            paddingLeft: 'var(--space-xl)',
            marginBottom: 'var(--space-md)'
          }}>
            <li>General preferences (auto-capture, notifications, theme)</li>
            <li>Link capture settings (min file size, file types, blacklist/whitelist)</li>
            <li>Batch rename rules</li>
            <li>aria2 connection configuration</li>
            <li>Privacy & security settings</li>
          </ul>
          <p>
            <strong>Import</strong> applies settings from an exported JSON file. Existing settings 
            will be merged with the imported values. Always review the preview before applying.
          </p>
        </div>
      </div>
    </div>
  );
}

export default ImportExport;
