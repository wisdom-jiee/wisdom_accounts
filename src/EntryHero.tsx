import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { personaImage } from './assets/persona';
import HeroVideo from './HeroVideo';

interface Props {
  text: string;
  setText: (text: string) => void;
  generating: boolean;
  ready: boolean;
  onGenerate: () => void;
  onReturn?: () => void;
  status: ReactNode;
  error: string;
  failureCount: number;
}

export default function EntryHero({text, setText, generating, ready, onGenerate, onReturn, status, error, failureCount}: Props) {
  const input = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    if (!input.current) return;
    input.current.style.height = 'auto';
    input.current.style.height = Math.min(input.current.scrollHeight, 168) + 'px';
  }, [text]);
  const canGenerate = ready && !generating && !!text.trim();
  return <section className={'hero' + (generating ? ' is-generating' : '')} aria-label="记一笔">
    <img className="hero-persona" src={personaImage} alt="" draggable={false}/>
    <HeroVideo generating={generating} failureCount={failureCount}/>
    <div className="hero-shade" aria-hidden="true"/>
    <div className="hero-content">
      <h1 className="hero-question">What did you pay for today?</h1>
      <form className="composer" onSubmit={e => { e.preventDefault(); if (canGenerate) onGenerate(); }}>
        <textarea ref={input} id="entry-text" aria-label="记账内容" aria-describedby={status ? "entry-hint" : undefined}
          placeholder="例如：午餐 28 元，微信支付" autoFocus rows={1} maxLength={10000} value={text} readOnly={generating}
          onChange={e => setText(e.target.value)}
          onKeyDown={e => {
            if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229) return;
            e.preventDefault();
            if (canGenerate && !e.repeat) e.currentTarget.form?.requestSubmit();
          }}/>
        <button className="composer-button" type="submit" disabled={!canGenerate}>{generating ? '正在生成…' : '记录'}</button>
      </form>
      {error && <p className="hero-error" role="alert">{error}</p>}
      {(status || onReturn) && <div id="entry-hint" className="hero-status">{status}
        {onReturn && <button type="button" className="action" onClick={onReturn} disabled={generating}>返回草稿</button>}
      </div>}
    </div>
  </section>;
}
