import { useEffect, useRef, useState } from 'react';
import { api, type ModelConfig } from '../api';

const presets = [
  { name: 'OpenAI', url: 'https://api.openai.com/v1' },
  { name: 'DeepSeek', url: 'https://api.deepseek.com/v1' },
];

export default function SettingsPage({
  config,
  onConfig,
}: {
  config: ModelConfig | null;
  onConfig: (c: ModelConfig) => void;
}) {
  const [mode, setMode] = useState<'provider' | 'custom'>('provider');
  const [baseURL, setBaseURL] = useState(presets[0].url);
  const [model, setModel] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [clearKey, setClearKey] = useState(false);
  const [models, setModels] = useState<string[]>([]);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const initialized = useRef(false);

  useEffect(() => {
    if (!config || initialized.current) return;
    initialized.current = true;
    setMode(!config.baseURL || presets.some((p) => p.url === config.baseURL) ? 'provider' : 'custom');
    setBaseURL(config.baseURL || presets[0].url);
    setModel(config.model || '');
  }, [config]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setStatus('');
    try {
      await action();
    } catch (e) {
      setStatus(e instanceof Error ? e.message : '操作失败');
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    const c = await api.saveConfig({ baseURL, model, apiKey, clearKey });
    onConfig(c);
    setApiKey('');
    setClearKey(false);
    return c;
  }

  return (
    <>
      <div className="heading">
        <div>
          <div className="eyebrow">MODEL CONFIGURATION</div>
          <h1>模型设置</h1>
          <p>连接模型服务，让记账更轻松。</p>
        </div>
      </div>

      <section className="model-settings" aria-label="模型配置">
        <div className="model-tabs" role="tablist" aria-label="服务类型">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'provider'}
            className={mode === 'provider' ? 'selected' : ''}
            onClick={() => {
              setMode('provider');
              setBaseURL(presets[0].url);
              setModels([]);
            }}
          >
            第三方模型提供商
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'custom'}
            className={mode === 'custom' ? 'selected' : ''}
            onClick={() => {
              setMode('custom');
              setModels([]);
            }}
          >
            自定义模型 API
          </button>
        </div>

        <p className="model-intro">
          {mode === 'provider'
            ? '从内置目录选择服务商，填写 API 密钥并选择模型。'
            : '连接中转站或自部署服务，填写兼容 OpenAI Chat Completions 的 API 地址和模型。'}
        </p>

        <div className="model-form">
          {mode === 'provider' ? (
            <div className="model-field model-short">
              <label htmlFor="provider">提供商</label>
              <select
                id="provider"
                value={baseURL}
                onChange={(e) => {
                  setBaseURL(e.target.value);
                  setModels([]);
                }}
              >
                {presets.map((p) => (
                  <option key={p.url} value={p.url}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <>
              <div className="model-field">
                <label htmlFor="base-url">API 地址</label>
                <input
                  id="base-url"
                  value={baseURL}
                  onChange={(e) => {
                    setBaseURL(e.target.value);
                    setModels([]);
                  }}
                  placeholder="https://gateway.example/v1"
                />
              </div>
              <div className="model-field model-short">
                <label htmlFor="protocol">API 协议</label>
                <select id="protocol" value="chat" disabled>
                  <option value="chat">OpenAI Chat Completions</option>
                </select>
              </div>
            </>
          )}

          <div className="model-field">
            <label htmlFor="api-key">
              API 密钥 <span>{config?.hasKey ? '（已配置）' : '（未配置）'}</span>
            </label>
            <input
              id="api-key"
              type="password"
              autoComplete="off"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={config?.hasKey ? '留空保留现有密钥' : '输入 API Key'}
            />
            <label className="model-check">
              <input
                type="checkbox"
                checked={clearKey}
                onChange={(e) => setClearKey(e.target.checked)}
              />{' '}
              清除已保存密钥
            </label>
          </div>

          <div className="model-divider" />
          <div className="model-catalog-head">
            <label htmlFor="model-id">模型目录</label>
            <button
              type="button"
              disabled={busy || !baseURL}
              onClick={() =>
                run(async () => {
                  await save();
                  setModels(await api.models());
                  setStatus('已获取模型列表，请选择或输入模型 ID');
                })
              }
            >
              获取可用模型
            </button>
          </div>

          <div className="model-field">
            <input
              id="model-id"
              list="model-list"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder="选择或手动输入模型 ID"
            />
            <datalist id="model-list">
              {models.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
            <p className="model-hint">
              {models.length
                ? `已获取 ${models.length} 个模型，也可以手动输入。`
                : '如果无法获取模型列表，仍可直接输入模型 ID。'}
            </p>
          </div>

          <p className="model-privacy">记账内容会发送至所配置的模型服务。测试连接会调用模型，可能产生少量费用。</p>

          <div className="model-actions">
            <button
              className="model-secondary"
              type="button"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  onConfig(await api.clearConfig());
                  setBaseURL(presets[0].url);
                  setMode('provider');
                  setModel('');
                  setApiKey('');
                  setClearKey(false);
                  setModels([]);
                  setStatus('配置已清除');
                })
              }
            >
              清除配置
            </button>
            <div>
              <button
                className="model-secondary"
                type="button"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await save();
                    await api.testModel();
                    setStatus('连接成功');
                  })
                }
              >
                测试连接
              </button>
              <button
                className="model-primary"
                type="button"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await save();
                    setStatus('配置已保存');
                  })
                }
              >
                {busy ? '处理中…' : '保存'}
              </button>
            </div>
          </div>
          {status && (
            <p className="model-status" role="status">
              {status}
            </p>
          )}
        </div>
      </section>
    </>
  );
}
