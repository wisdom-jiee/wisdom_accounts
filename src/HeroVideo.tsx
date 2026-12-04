import { useEffect, useRef, useState } from 'react';

const clips = {
  idle: ['待机 A.mp4', '待机 B.mp4', '待机 C.mp4', '待机 D.mp4'],
  generating: ['生成中 E.mp4', '生成中 F.mp4'],
  error: ['生成失败 G.mp4'],
} as const;
type Mode = keyof typeof clips;
type CachedClips = Record<string, string>;

export default function HeroVideo({generating, failureCount}: {generating: boolean; failureCount: number}) {
  const elements = useRef<(HTMLVideoElement | null)[]>([]);
  const urls = useRef<CachedClips>({});
  const active = useRef(0);
  const currentName = useRef('');
  const pendingMode = useRef<Mode>('idle');
  const failureSeen = useRef(failureCount);
  const [visible, setVisible] = useState<number | null>(null);
  const playing = useRef(false);
  const switchNow = useRef<() => void>(() => {});
  const sequence = useRef(0);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    const created: string[] = [];
    async function preload() {
      const names = Object.values(clips).flat();
      const results = await Promise.allSettled(names.map(async name => {
        const response = await fetch('/homepage-videos/' + encodeURIComponent(name), {signal: controller.signal});
        if (!response.ok) throw new Error('Video unavailable');
        const url = URL.createObjectURL(await response.blob());
        created.push(url);
        return [name, url] as const;
      }));
      if (cancelled) {
        created.forEach(URL.revokeObjectURL);
        return;
      }
      urls.current = Object.fromEntries(results.flatMap(result => result.status === 'fulfilled' ? [result.value] : []));
      startNext();
    }

    async function startNext(force = false) {
      if (cancelled || (playing.current && !force)) return;
      const desired = pendingMode.current;
      const failureAtStart = failureSeen.current;
      const options = clips[desired].filter(name => urls.current[name] && (clips[desired].length === 1 || name !== currentName.current));
      const available = options.length ? options : clips[desired].filter(name => urls.current[name]);
      if (!available.length) { if (!force) setVisible(null); return; }
      const attempt = ++sequence.current;
      const name = available[Math.floor(Math.random() * available.length)];
      const next = visibleIndex();
      const video = elements.current[next];
      if (!video) return;
      playing.current = true;
      video.onended = null;
      video.onerror = null;
      video.src = urls.current[name];
      video.currentTime = 0;
      try {
        await video.play();
        if (cancelled || attempt !== sequence.current) return;
        const previous = elements.current[active.current];
        if (previous && previous !== video) {
          previous.onended = null;
          previous.onerror = null;
          window.setTimeout(() => { if (!cancelled && active.current !== (1 - next)) previous.pause(); }, 450);
        }
        active.current = next;
        currentName.current = name;
        setVisible(next);
        video.onended = () => {
          if (cancelled || attempt !== sequence.current) return;
          if (desired === 'error' && pendingMode.current === 'error' && failureSeen.current === failureAtStart) pendingMode.current = 'idle';
          playing.current = false;
          startNext();
        };
        video.onerror = () => {
          if (cancelled || attempt !== sequence.current) return;
          delete urls.current[name];
          playing.current = false;
          setVisible(null);
          startNext();
        };
      } catch {
        if (attempt !== sequence.current || cancelled) return;
        playing.current = false;
        if (!force) setVisible(null);
      }
    }
    function visibleIndex() { return currentName.current ? 1 - active.current : active.current; }
    switchNow.current = () => { void startNext(true); };
    preload();
    return () => {
      cancelled = true;
      sequence.current++;
      switchNow.current = () => {};
      controller.abort();
      elements.current.forEach(video => { if (video) { video.onended = null; video.onerror = null; video.pause(); video.removeAttribute('src'); video.load(); } });
      created.forEach(URL.revokeObjectURL);
      urls.current = {};
      playing.current = false;
      currentName.current = '';
    };
  }, []);

  useEffect(() => {
    if (failureSeen.current !== failureCount) {
      failureSeen.current = failureCount;
      pendingMode.current = 'error';
      switchNow.current();
    } else if (generating) {
      pendingMode.current = 'generating';
      switchNow.current();
    } else if (pendingMode.current !== 'error') {
      pendingMode.current = 'idle';
    }
  }, [generating, failureCount]);

  return <div className="hero-video" aria-hidden="true">
    {[0, 1].map(index => <video key={index} ref={element => {elements.current[index] = element;}}
      className={visible === index ? 'hero-video-layer is-visible' : 'hero-video-layer'}
      muted playsInline preload="auto" tabIndex={-1}/>)}
  </div>;
}
