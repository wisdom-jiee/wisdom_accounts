import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { api, type ModelConfig } from './api';
import {
  categories,
  defaultAccounts,
  today,
  toDraft,
  toTransaction,
  type Draft,
  type Transaction,
} from './types';
import type { PageKey } from './lib/ledger';
import TopNav from './components/TopNav';
import EditRecordModal from './components/EditRecordModal';
import RecordPage from './pages/RecordPage';
import ReviewPage from './pages/ReviewPage';
import AllRecordsPage from './pages/AllRecordsPage';
import SettingsPage from './pages/SettingsPage';
import './style.css';

function App() {
  const [records, setRecords] = useState<Transaction[]>([]);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [editing, setEditing] = useState<Draft | null>(null);
  const [page, setPage] = useState<PageKey>('record');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [config, setConfig] = useState<ModelConfig | null>(null);
  const [text, setText] = useState('');
  const [generating, setGenerating] = useState(false);
  const [modelLog, setModelLog] = useState('');
  const [draftWarnings, setDraftWarnings] = useState<Record<string, string[]>>({});

  useEffect(() => {
    api.config().then(setConfig).catch(() => {});
  }, []);

  useEffect(() => {
    api.list().then(setRecords).catch((e) => setError(`无法连接后端：${e.message}`));
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [page]);

  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(''), 5000);
    return () => window.clearTimeout(timer);
  }, [message]);

  const accounts = useMemo(
    () => [...new Set([...defaultAccounts, ...records.flatMap((t) => [t.account, t.toAccount]).filter(Boolean)])],
    [records],
  );

  const refresh = async () => setRecords(await api.list());

  async function generate() {
    if (!config?.configured) {
      setError('请先配置模型');
      setPage('settings');
      return;
    }
    setGenerating(true);
    setError('');
    setMessage('');
    setModelLog('正在连接模型服务…');
    try {
      const result = await api.generateStream(text, today(), accounts, categories, (event) => {
        if (event.type === 'status') setModelLog(event.message || '');
        if (event.type === 'delta') {
          setModelLog(
            (previous) =>
              previous +
              (previous.includes('模型返回：') ? '' : '\n\n模型返回：\n') +
              (event.content || ''),
          );
        }
      });
      setDrafts((prev) => [...prev, ...result.map(({ warnings: _warnings, ...draft }) => draft)]);
      setDraftWarnings((prev) => ({
        ...prev,
        ...Object.fromEntries(result.map((d) => [d.id, d.warnings])),
      }));
      setModelLog((previous) => previous + '\n\n解析完成，已生成草稿。');
      setText('');
      setMessage(`已追加 ${result.length} 条草稿，请检查后保存`);
    } catch (e) {
      const detail = e instanceof Error ? e.message : '生成失败';
      setModelLog((previous) => previous + '\n\n生成失败：' + detail);
      setError(detail);
    } finally {
      setGenerating(false);
    }
  }

  async function submitDrafts(e: FormEvent) {
    e.preventDefault();
    try {
      if (!drafts.length) throw new Error('请先添加记录');
      const values = drafts.map(toTransaction);
      setBusy(true);
      await api.create(values);
      setDrafts([]);
      setDraftWarnings({});
      setMessage(`已保存 ${values.length} 条记录`);
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : '保存失败');
    } finally {
      setBusy(false);
    }
  }

  async function saveEdit(e: FormEvent) {
    e.preventDefault();
    if (!editing) return;
    try {
      setBusy(true);
      await api.update(toTransaction(editing));
      setEditing(null);
      await refresh();
      setMessage('修改已保存');
    } catch (e) {
      setError(e instanceof Error ? e.message : '保存失败');
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (!confirm('确定删除这条记录吗？删除后统计会随之更新。')) return;
    try {
      await api.remove(id);
      await refresh();
      setMessage('记录已删除');
    } catch (e) {
      setError(e instanceof Error ? e.message : '删除失败');
    }
  }

  function backup() {
    const blob = new Blob([JSON.stringify({ version: 1, records }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `account-backup-${today()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function changeDraft(next: Draft) {
    setDrafts((prev) => prev.map((d) => (d.id === next.id ? next : d)));
  }

  function removeDraft(id: string) {
    setDrafts((prev) => prev.filter((d) => d.id !== id));
    setDraftWarnings((prev) => {
      const { [id]: _removed, ...rest } = prev;
      return rest;
    });
  }

  return (
    <>
      <TopNav page={page} onNavigate={setPage} />

      <div className="notice-stack" aria-live="polite">
        {error && (
          <div className="notice error" role="alert">
            <span>{error}</span>
            <button type="button" aria-label="关闭" onClick={() => setError('')}>
              ×
            </button>
          </div>
        )}
        {message && (
          <div className="notice success" role="status">
            <span>{message}</span>
            <button type="button" aria-label="关闭" onClick={() => setMessage('')}>
              ×
            </button>
          </div>
        )}
      </div>

      {page === 'record' ? (
        <main className="record-main">
          <RecordPage
            text={text}
            onTextChange={setText}
            generating={generating}
            modelLog={modelLog}
            configured={Boolean(config?.configured)}
            drafts={drafts}
            draftWarnings={draftWarnings}
            accounts={accounts}
            busy={busy}
            onGenerate={generate}
            onDraftChange={changeDraft}
            onDraftRemove={removeDraft}
            onSubmitDrafts={submitDrafts}
          />
        </main>
      ) : (
        <main className="page-shell">
          {page === 'all' ? (
            <AllRecordsPage
              records={records}
              onEdit={(t) => setEditing(toDraft(t))}
              onDelete={remove}
              onBackup={backup}
            />
          ) : page === 'settings' ? (
            <SettingsPage config={config} onConfig={setConfig} />
          ) : (
            <ReviewPage records={records} onEdit={(t) => setEditing(toDraft(t))} onDelete={remove} />
          )}
        </main>
      )}

      {editing && (
        <EditRecordModal
          draft={editing}
          accounts={accounts}
          busy={busy}
          onChange={setEditing}
          onClose={() => setEditing(null)}
          onSubmit={saveEdit}
        />
      )}
    </>
  );
}

export default App;
