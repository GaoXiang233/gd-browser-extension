import React, { useEffect, useState } from 'react';
import { browserApi } from '@/shared/utils/browserApi';
import { DEFAULT_SETTINGS, DEFAULT_RENAME_RULES, STORAGE_KEYS } from '@/shared/constants';
import type { ExtensionSettings, RenameRules, NumberingFormat, NumberingPosition } from '@/shared/types';
import { t } from '@/shared/utils/i18n';
import { applyRenameRules, splitFilename } from '@/shared/utils/urlParser';

function RenameRules() {
  const [settings, setSettings] = useState<ExtensionSettings>(DEFAULT_SETTINGS);
  const [saved, setSaved] = useState(false);
  const [previewFilenames, setPreviewFilenames] = useState<string[]>([]);

  const sampleFilenames = [
    'My Video File.mp4',
    'Document_2024.pdf',
    'Archive (version 1).zip',
    'Image.File..png'
  ];

  useEffect(() => {
    loadSettings();
  }, []);

  useEffect(() => {
    updatePreview();
  }, [settings.renameRules]);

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

  const updatePreview = () => {
    if (settings.renameRules.enabled) {
      const previews = sampleFilenames.map((filename, index) => 
        applyRenameRules(filename, settings.renameRules, index)
      );
      setPreviewFilenames(previews);
    } else {
      setPreviewFilenames(sampleFilenames);
    }
  };

  const saveSettings = async () => {
    await browserApi.storage.set({ [STORAGE_KEYS.SETTINGS]: settings });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const updateRenameRules = (updates: Partial<RenameRules>) => {
    setSettings({
      ...settings,
      renameRules: {
        ...settings.renameRules,
        ...updates
      }
    });
  };

  const resetToDefaults = () => {
    updateRenameRules(DEFAULT_RENAME_RULES);
  };

  const numberingFormats: { value: NumberingFormat; label: string }[] = [
    { value: 'default', label: '1, 2, 3...' },
    { value: 'twoDigits', label: '01, 02, 03...' },
    { value: 'threeDigits', label: '001, 002, 003...' }
  ];

  const numberingPositions: { value: NumberingPosition; label: string; example: string }[] = [
    { value: 'prefix', label: 'Prefix', example: '1_filename.ext' },
    { value: 'suffix', label: 'Suffix', example: 'filename_1.ext' },
    { value: 'replace', label: 'Replace', example: '1.ext' }
  ];

  return (
    <div>
      <h1 style={{ fontSize: '24px', fontWeight: 600, marginBottom: 'var(--space-xl)' }}>
        Batch Rename Rules
      </h1>

      {/* Enable Toggle */}
      <div className="options-section">
        <h2 className="options-section-title">Enable Rename Rules</h2>
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-md)' }}>
          <label className="form-label" style={{ marginBottom: 0 }}>
            Apply rename rules when sending downloads
          </label>
          <input
            type="checkbox"
            checked={settings.renameRules.enabled}
            onChange={(e) => updateRenameRules({ enabled: e.target.checked })}
            style={{ width: '18px', height: '18px' }}
          />
        </div>
      </div>

      {/* Prefix and Suffix */}
      <div className="options-section">
        <h2 className="options-section-title">Prefix & Suffix</h2>
        
        <div className="form-item">
          <label className="form-label">Prefix</label>
          <input
            type="text"
            className="form-input"
            value={settings.renameRules.prefix}
            onChange={(e) => updateRenameRules({ prefix: e.target.value })}
            placeholder="e.g., download_"
            disabled={!settings.renameRules.enabled}
          />
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Text to add at the beginning of the filename
          </div>
        </div>

        <div className="form-item">
          <label className="form-label">Suffix</label>
          <input
            type="text"
            className="form-input"
            value={settings.renameRules.suffix}
            onChange={(e) => updateRenameRules({ suffix: e.target.value })}
            placeholder="e.g., _backup"
            disabled={!settings.renameRules.enabled}
          />
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Text to add at the end of the filename (before extension)
          </div>
        </div>
      </div>

      {/* Numbering */}
      <div className="options-section">
        <h2 className="options-section-title">Numbering</h2>
        
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-md)', marginBottom: 'var(--space-md)' }}>
          <label className="form-label" style={{ marginBottom: 0 }}>
            Enable sequential numbering
          </label>
          <input
            type="checkbox"
            checked={settings.renameRules.numberingEnabled}
            onChange={(e) => updateRenameRules({ numberingEnabled: e.target.checked })}
            style={{ width: '18px', height: '18px' }}
            disabled={!settings.renameRules.enabled}
          />
        </div>

        {settings.renameRules.numberingEnabled && (
          <>
            <div className="form-item">
              <label className="form-label">Start Number</label>
              <input
                type="number"
                className="form-input"
                value={settings.renameRules.numberingStart}
                onChange={(e) => updateRenameRules({ numberingStart: parseInt(e.target.value) || 1 })}
                min="1"
                disabled={!settings.renameRules.enabled}
              />
            </div>

            <div className="form-item">
              <label className="form-label">Step</label>
              <input
                type="number"
                className="form-input"
                value={settings.renameRules.numberingStep}
                onChange={(e) => updateRenameRules({ numberingStep: parseInt(e.target.value) || 1 })}
                min="1"
                disabled={!settings.renameRules.enabled}
              />
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                Increment between numbers (e.g., 2 for 1, 3, 5...)
              </div>
            </div>

            <div className="form-item">
              <label className="form-label">Number Format</label>
              <div style={{ display: 'flex', gap: 'var(--space-sm)', flexWrap: 'wrap' }}>
                {numberingFormats.map(format => (
                  <button
                    key={format.value}
                    onClick={() => updateRenameRules({ numberingFormat: format.value })}
                    style={{
                      padding: '8px 16px',
                      fontSize: '13px',
                      borderRadius: 'var(--radius-base)',
                      border: settings.renameRules.numberingFormat === format.value 
                        ? '2px solid var(--color-primary)' 
                        : '1px solid var(--border-base)',
                      backgroundColor: settings.renameRules.numberingFormat === format.value 
                        ? 'var(--fill-extra-light)' 
                        : 'transparent',
                      cursor: 'pointer',
                      fontWeight: settings.renameRules.numberingFormat === format.value ? 600 : 400
                    }}
                    disabled={!settings.renameRules.enabled}
                  >
                    {format.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="form-item">
              <label className="form-label">Number Position</label>
              <div style={{ display: 'flex', gap: 'var(--space-sm)', flexWrap: 'wrap' }}>
                {numberingPositions.map(pos => (
                  <button
                    key={pos.value}
                    onClick={() => updateRenameRules({ numberingPosition: pos.value })}
                    style={{
                      padding: '8px 16px',
                      fontSize: '13px',
                      borderRadius: 'var(--radius-base)',
                      border: settings.renameRules.numberingPosition === pos.value 
                        ? '2px solid var(--color-primary)' 
                        : '1px solid var(--border-base)',
                      backgroundColor: settings.renameRules.numberingPosition === pos.value 
                        ? 'var(--fill-extra-light)' 
                        : 'transparent',
                      cursor: 'pointer',
                      fontWeight: settings.renameRules.numberingPosition === pos.value ? 600 : 400
                    }}
                    disabled={!settings.renameRules.enabled}
                  >
                    <div style={{ fontWeight: 600 }}>{pos.label}</div>
                    <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                      {pos.example}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="form-item">
              <label className="form-label">Separator</label>
              <input
                type="text"
                className="form-input"
                value={settings.renameRules.numberingSeparator}
                onChange={(e) => updateRenameRules({ numberingSeparator: e.target.value })}
                placeholder="e.g., _ or -"
                maxLength={3}
                disabled={!settings.renameRules.enabled}
              />
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                Character between number and filename (default: _)
              </div>
            </div>
          </>
        )}
      </div>

      {/* Character Filtering */}
      <div className="options-section">
        <h2 className="options-section-title">Character Filtering</h2>
        
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-md)', marginBottom: 'var(--space-md)' }}>
          <label className="form-label" style={{ marginBottom: 0 }}>
            Filter special characters
          </label>
          <input
            type="checkbox"
            checked={settings.renameRules.filterSpecialChars}
            onChange={(e) => updateRenameRules({ filterSpecialChars: e.target.checked })}
            style={{ width: '18px', height: '18px' }}
            disabled={!settings.renameRules.enabled}
          />
        </div>
        <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: 'var(--space-md)' }}>
          Removes Windows/Mac incompatible characters: {`< > : " / \\ | ? *`}
        </div>

        <div className="form-item">
          <label className="form-label">Additional characters to remove (optional)</label>
          <input
            type="text"
            className="form-input"
            value={settings.renameRules.customCharsToRemove}
            onChange={(e) => updateRenameRules({ customCharsToRemove: e.target.value })}
            placeholder="e.g., @#$"
            disabled={!settings.renameRules.enabled}
          />
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Additional characters to remove from filenames
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-md)', marginBottom: 'var(--space-md)' }}>
          <label className="form-label" style={{ marginBottom: 0 }}>
            Replace spaces
          </label>
          <input
            type="checkbox"
            checked={settings.renameRules.replaceSpaces}
            onChange={(e) => updateRenameRules({ replaceSpaces: e.target.checked })}
            style={{ width: '18px', height: '18px' }}
            disabled={!settings.renameRules.enabled}
          />
        </div>

        {settings.renameRules.replaceSpaces && (
          <div className="form-item">
            <label className="form-label">Space replacement</label>
            <input
              type="text"
              className="form-input"
              value={settings.renameRules.spaceReplacement}
              onChange={(e) => updateRenameRules({ spaceReplacement: e.target.value })}
              placeholder="e.g., _ or -"
              maxLength={3}
              disabled={!settings.renameRules.enabled}
            />
          </div>
        )}
      </div>

      {/* Case Conversion */}
      <div className="options-section">
        <h2 className="options-section-title">Case Conversion</h2>
        
        <div style={{ display: 'flex', gap: 'var(--space-sm)', flexWrap: 'wrap' }}>
          <button
            onClick={() => updateRenameRules({ lowercase: false, uppercase: false })}
            style={{
              padding: '8px 16px',
              fontSize: '13px',
              borderRadius: 'var(--radius-base)',
              border: !settings.renameRules.lowercase && !settings.renameRules.uppercase
                ? '2px solid var(--color-primary)' 
                : '1px solid var(--border-base)',
              backgroundColor: !settings.renameRules.lowercase && !settings.renameRules.uppercase
                ? 'var(--fill-extra-light)' 
                : 'transparent',
              cursor: 'pointer',
              fontWeight: !settings.renameRules.lowercase && !settings.renameRules.uppercase ? 600 : 400
            }}
            disabled={!settings.renameRules.enabled}
          >
            No Change
          </button>
          <button
            onClick={() => updateRenameRules({ lowercase: true, uppercase: false })}
            style={{
              padding: '8px 16px',
              fontSize: '13px',
              borderRadius: 'var(--radius-base)',
              border: settings.renameRules.lowercase
                ? '2px solid var(--color-primary)' 
                : '1px solid var(--border-base)',
              backgroundColor: settings.renameRules.lowercase
                ? 'var(--fill-extra-light)' 
                : 'transparent',
              cursor: 'pointer',
              fontWeight: settings.renameRules.lowercase ? 600 : 400
            }}
            disabled={!settings.renameRules.enabled}
          >
            lowercase
          </button>
          <button
            onClick={() => updateRenameRules({ lowercase: false, uppercase: true })}
            style={{
              padding: '8px 16px',
              fontSize: '13px',
              borderRadius: 'var(--radius-base)',
              border: settings.renameRules.uppercase
                ? '2px solid var(--color-primary)' 
                : '1px solid var(--border-base)',
              backgroundColor: settings.renameRules.uppercase
                ? 'var(--fill-extra-light)' 
                : 'transparent',
              cursor: 'pointer',
              fontWeight: settings.renameRules.uppercase ? 600 : 400
            }}
            disabled={!settings.renameRules.enabled}
          >
            UPPERCASE
          </button>
        </div>
      </div>

      {/* Preview */}
      <div className="options-section">
        <h2 className="options-section-title">Preview</h2>
        <div style={{ fontSize: '14px', color: 'var(--text-secondary)', marginBottom: 'var(--space-md)' }}>
          Preview of how your files will be renamed:
        </div>
        <div style={{
          padding: 'var(--space-md)',
          background: 'var(--fill-extra-light)',
          borderRadius: 'var(--radius-base)',
          border: '1px solid var(--border-base)',
          fontFamily: 'monospace',
          fontSize: '13px'
        }}>
          {sampleFilenames.map((original, index) => (
            <div key={index} style={{
              display: 'flex',
              alignItems: 'center',
              gap: 'var(--space-md)',
              padding: '8px 0',
              borderBottom: index < sampleFilenames.length - 1 ? '1px solid var(--border-lighter)' : 'none'
            }}>
              <div style={{
                minWidth: '30px',
                color: 'var(--text-secondary)'
              }}>
                {index + 1}.
              </div>
              <div style={{
                textDecoration: 'line-through',
                color: 'var(--text-secondary)',
                minWidth: '40%'
              }}>
                {original}
              </div>
              <div style={{ color: 'var(--text-secondary)' }}>→</div>
              <div style={{
                color: settings.renameRules.enabled ? 'var(--color-primary)' : 'var(--text-primary)',
                fontWeight: 600
              }}>
                {previewFilenames[index]}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Action Buttons */}
      <div style={{ display: 'flex', gap: 'var(--space-md)' }}>
        <button className="form-button" onClick={saveSettings}>
          {t('save')}
        </button>
        <button 
          className="form-button"
          onClick={resetToDefaults}
          style={{ background: 'var(--fill-light)' }}
        >
          Reset to Defaults
        </button>

        {saved && (
          <div style={{
            padding: '8px 16px',
            color: 'var(--color-success)',
            fontSize: '14px',
            display: 'flex',
            alignItems: 'center'
          }}>
            ✓ {t('saved')}
          </div>
        )}
      </div>
    </div>
  );
}

export { RenameRules };