import { useEffect, useRef, type FormEvent, type KeyboardEvent } from 'react';
import type { Draft } from '../types';
import { personaImage } from '../assets/persona';
import Fields from '../components/Fields';

export default function RecordPage({
  text,
  onTextChange,
  generating,
  modelLog,
  configured,
  drafts,
  draftWarnings,
  accounts,
  busy,
  onGenerate,
  onDraftChange,
  onDraftRemove,
  onSubmitDrafts,
}: {
  text: string;
  onTextChange: (value: string) => void;
  generating: boolean;
  modelLog: string;
  configured: boolean;
  drafts: Draft[];
  draftWarnings: Record<string, string[]>;
  accounts: string[];
  busy: boolean;
  onGenerate: () => void;
  onDraftChange: (d: Draft) => void;
  onDraftRemove: (id: string) => void;
  onSubmitDrafts: (e: FormEvent) => void;
}) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const draftsRef = useRef<HTMLElement>(null);
  const prevDraftCount = useRef(0);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 168)}px`;
  }, [text]);

  useEffect(() => {
    if (drafts.length > prevDraftCount.current) {
      draftsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    prevDraftCount.current = drafts.length;
  }, [drafts.length]);

  const submitComposer = (e: FormEvent) => {
    e.preventDefault();
    if (!generating && text.trim()) onGenerate();
  };

  const onComposerKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (!generating && text.trim()) onGenerate();
    }
  };

  return (
    <>
      <section className={generating ? 'hero is-generating' : 'hero'} aria-label="记一笔">
        <img className="hero-persona" src={personaImage} alt="" aria-hidden="true" draggable={false} />
        <div className="hero-shade" aria-hidden="true" />
        <div className="hero-scan" aria-hidden="true" />
        <div className="hero-content">
          <h1 className="hero-question">What did you pay for today?</h1>
          <form className="composer" onSubmit={submitComposer}>
            <label className="sr-only" htmlFor="record-text">
              记账内容
            </label>
            <textarea
              id="record-text"
              ref={textareaRef}
              rows={1}
              maxLength={10000}
              value={text}
              onChange={(e) => onTextChange(e.target.value)}
              onKeyDown={onComposerKey}
              autoFocus
            />
            <button
              type="submit"
              className="composer-button"
              disabled={generating || !text.trim()}
            >
              {generating ? '正在生成…' : '生成记录'}
            </button>
          </form>
          {generating && (
            <p className="hero-status" role="status">
              <span className="led-dot" aria-hidden="true" />
              正在理解你的记录…
            </p>
          )}
          {!configured && !generating && (
            <p className="hero-status muted">先到「模型设置」连接模型服务，即可开始记账。</p>
          )}
          {modelLog && (
            <details className="model-log" open={generating}>
              <summary>模型响应</summary>
              <pre>{modelLog}</pre>
            </details>
          )}
        </div>
      </section>

      {drafts.length > 0 && (
        <section className="drafts" ref={draftsRef} aria-label="待确认草稿">
          <form onSubmit={onSubmitDrafts}>
            {drafts.map((draft, i) => (
              <article className="entry" key={draft.id}>
                <div className="entry-top">
                  <strong>
                    草稿 {i + 1}
                    <span className="type-chip">{draft.type}</span>
                  </strong>
                  <button
                    type="button"
                    className="icon-button"
                    title="移除这一条"
                    aria-label={`移除草稿 ${i + 1}`}
                    onClick={() => onDraftRemove(draft.id)}
                  >
                    ×
                  </button>
                </div>
                {draftWarnings[draft.id]?.length > 0 && (
                  <p className="notice inline">{draftWarnings[draft.id].join('；')}</p>
                )}
                <Fields draft={draft} accounts={accounts} onChange={onDraftChange} />
              </article>
            ))}
            <div className="savebar">
              <span>请检查并补全生成的记录</span>
              <button className="primary" disabled={busy}>
                {busy ? '保存中…' : `保存 ${drafts.length} 条记录`}
              </button>
            </div>
          </form>
        </section>
      )}
    </>
  );
}
