'use client';
import { useEffect, useState } from 'react';
import {
  AI_PROVIDERS,
  clearAiSettings,
  getAiSettings,
  saveAiSettings,
  testAiConnection,
  type AiProviderId,
  type AiSettings,
} from '@/lib/ai/client';

interface AiSettingsProps {
  open: boolean;
  onClose: () => void;
}

/** AI 解读设置弹窗：选服务商、填 Key、测试连接。Key 只存本浏览器 localStorage。 */
export default function AiSettings({ open, onClose }: AiSettingsProps) {
  const [provider, setProvider] = useState<AiProviderId>('tokenlab');
  const [apiKey, setApiKey] = useState('');
  const [model, setModel] = useState(AI_PROVIDERS.tokenlab.defaultModel);
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    const saved = getAiSettings();
    setProvider(saved?.provider ?? 'tokenlab');
    setApiKey(saved?.apiKey ?? '');
    setModel(
      saved?.model ?? AI_PROVIDERS[saved?.provider ?? 'tokenlab'].defaultModel,
    );
    setTestResult(null);
    setTesting(false);
  }, [open]);

  if (!open) return null;

  const providerInfo = AI_PROVIDERS[provider];

  const handleProviderChange = (id: AiProviderId) => {
    setProvider(id);
    setModel(AI_PROVIDERS[id].defaultModel);
    setTestResult(null);
  };

  const handleSave = () => {
    if (!apiKey.trim()) {
      setTestResult({ ok: false, message: '请先粘贴 API Key。' });
      return;
    }
    saveAiSettings({
      provider,
      apiKey: apiKey.trim(),
      model: model.trim() || providerInfo.defaultModel,
    });
    onClose();
  };

  const handleTest = async () => {
    if (!apiKey.trim()) {
      setTestResult({ ok: false, message: '请先粘贴 API Key。' });
      return;
    }
    setTesting(true);
    setTestResult(null);
    const result = await testAiConnection({
      provider,
      apiKey: apiKey.trim(),
      model: model.trim() || providerInfo.defaultModel,
    });
    setTestResult(result);
    setTesting(false);
  };

  const handleClear = () => {
    clearAiSettings();
    setApiKey('');
    setTestResult({ ok: true, message: '已清除本浏览器保存的 Key。' });
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 100,
        background: 'rgba(0,0,0,0.55)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(420px, 100%)',
          background: 'var(--t-card, #1a1a1a)',
          border: '1px solid var(--t-border, rgba(255,255,255,0.12))',
          borderRadius: '14px',
          padding: '20px',
          color: 'var(--t-text, #eee)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '4px',
          }}
        >
          <h3
            style={{
              fontSize: '14px',
              fontWeight: 600,
              color: 'var(--t-gold, #d4a843)',
            }}
          >
            AI 解读设置
          </h3>
          <button
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--t-faint, #888)',
              fontSize: '16px',
              cursor: 'pointer',
            }}
          >
            ✕
          </button>
        </div>
        <p
          style={{
            fontSize: '11px',
            lineHeight: 1.6,
            color: 'var(--t-faint, #999)',
            marginBottom: '14px',
          }}
        >
          Key
          只保存在本浏览器（localStorage），调用时只发给所选的模型服务商，不会上传到本站服务器。
        </p>

        <label
          style={{
            display: 'block',
            fontSize: '11px',
            color: 'var(--t-text2, #bbb)',
            marginBottom: '4px',
          }}
        >
          模型服务商
        </label>
        <select
          value={provider}
          onChange={(e) => handleProviderChange(e.target.value as AiProviderId)}
          style={{
            width: '100%',
            padding: '8px 10px',
            borderRadius: '8px',
            fontSize: '12px',
            background: 'var(--t-card, #222)',
            border: '1px solid var(--t-border, rgba(255,255,255,0.15))',
            color: 'var(--t-text, #eee)',
            marginBottom: '4px',
          }}
        >
          {(Object.keys(AI_PROVIDERS) as AiProviderId[]).map((id) => (
            <option key={id} value={id}>
              {AI_PROVIDERS[id].label}
            </option>
          ))}
        </select>
        <p
          style={{
            fontSize: '10px',
            color: 'var(--t-faint, #888)',
            marginBottom: '12px',
          }}
        >
          {providerInfo.keyHint}
        </p>

        <label
          style={{
            display: 'block',
            fontSize: '11px',
            color: 'var(--t-text2, #bbb)',
            marginBottom: '4px',
          }}
        >
          模型
        </label>
        <input
          type="text"
          value={model}
          onChange={(e) => setModel(e.target.value)}
          placeholder={providerInfo.defaultModel}
          style={{
            width: '100%',
            padding: '8px 10px',
            borderRadius: '8px',
            fontSize: '12px',
            background: 'var(--t-card, #222)',
            border: '1px solid var(--t-border, rgba(255,255,255,0.15))',
            color: 'var(--t-text, #eee)',
            marginBottom: '12px',
            boxSizing: 'border-box',
          }}
        />

        <label
          style={{
            display: 'block',
            fontSize: '11px',
            color: 'var(--t-text2, #bbb)',
            marginBottom: '4px',
          }}
        >
          API Key
        </label>
        <div style={{ display: 'flex', gap: '6px', marginBottom: '14px' }}>
          <input
            type={showKey ? 'text' : 'password'}
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder="粘贴你的 API Key"
            autoComplete="off"
            style={{
              flex: 1,
              minWidth: 0,
              padding: '8px 10px',
              borderRadius: '8px',
              fontSize: '12px',
              background: 'var(--t-card, #222)',
              border: '1px solid var(--t-border, rgba(255,255,255,0.15))',
              color: 'var(--t-text, #eee)',
              boxSizing: 'border-box',
            }}
          />
          <button
            onClick={() => setShowKey((v) => !v)}
            style={{
              padding: '0 10px',
              borderRadius: '8px',
              fontSize: '11px',
              cursor: 'pointer',
              background: 'transparent',
              border: '1px solid var(--t-border, rgba(255,255,255,0.15))',
              color: 'var(--t-text2, #bbb)',
              whiteSpace: 'nowrap',
            }}
          >
            {showKey ? '隐藏' : '显示'}
          </button>
        </div>

        {testResult && (
          <p
            style={{
              fontSize: '11px',
              marginBottom: '12px',
              color: testResult.ok ? '#4ade80' : '#f87171',
            }}
          >
            {testResult.message}
          </p>
        )}

        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            onClick={handleSave}
            style={{
              flex: 1,
              padding: '9px 0',
              borderRadius: '8px',
              fontSize: '12px',
              fontWeight: 600,
              cursor: 'pointer',
              background: 'rgba(212,168,67,0.9)',
              border: 'none',
              color: '#1a1a1a',
            }}
          >
            保存
          </button>
          <button
            onClick={handleTest}
            disabled={testing}
            style={{
              padding: '9px 14px',
              borderRadius: '8px',
              fontSize: '12px',
              cursor: testing ? 'wait' : 'pointer',
              background: 'transparent',
              border: '1px solid rgba(212,168,67,0.4)',
              color: 'var(--t-gold, #d4a843)',
              opacity: testing ? 0.5 : 1,
            }}
          >
            {testing ? '测试中…' : '测试连接'}
          </button>
          <button
            onClick={handleClear}
            style={{
              padding: '9px 12px',
              borderRadius: '8px',
              fontSize: '12px',
              cursor: 'pointer',
              background: 'transparent',
              border: '1px solid var(--t-border, rgba(255,255,255,0.15))',
              color: 'var(--t-faint, #999)',
            }}
          >
            清除
          </button>
        </div>
      </div>
    </div>
  );
}
