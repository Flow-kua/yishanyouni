import { useEffect, useRef } from 'react';

const BGM_SRC = '/audio/intro-bgm.mp3';
const CLICK_SRC = '/audio/click.mp3';
const BGM_VOLUME = 0.3;
const CLICK_VOLUME = 0.35;

function fadeTo(audio: HTMLAudioElement, target: number, duration: number, onEnd?: () => void): number {
  const start = audio.volume;
  const t0 = performance.now();
  let id = 0;
  const step = () => {
    const p = Math.min(1, (performance.now() - t0) / duration);
    audio.volume = Math.max(0, Math.min(1, start + (target - start) * p));
    if (p >= 1) {
      window.clearInterval(id);
      onEnd?.();
    }
  };
  id = window.setInterval(step, 30);
  return id;
}

/**
 * 全站音频：开场背景音乐（进入首页淡出停止）+ 全局点击音效。
 * 浏览器可能拦截自动播放，此时在首次交互后再启动背景音乐。
 */
export function useSiteAudio(introActive: boolean) {
  const bgmRef = useRef<HTMLAudioElement | null>(null);
  const clickBaseRef = useRef<HTMLAudioElement | null>(null);
  const fadeTimerRef = useRef<number | null>(null);
  const introRef = useRef(introActive);
  introRef.current = introActive;

  useEffect(() => {
    const bgm = new Audio(BGM_SRC);
    bgm.loop = true;
    bgm.preload = 'auto';
    bgm.volume = 0;
    bgmRef.current = bgm;

    const clickBase = new Audio(CLICK_SRC);
    clickBase.preload = 'auto';
    clickBase.volume = CLICK_VOLUME;
    clickBaseRef.current = clickBase;

    return () => {
      bgm.pause();
      bgmRef.current = null;
      clickBaseRef.current = null;
      if (fadeTimerRef.current !== null) window.clearInterval(fadeTimerRef.current);
    };
  }, []);

  // 背景音乐：开场淡入播放，进入首页淡出停止
  useEffect(() => {
    const bgm = bgmRef.current;
    if (!bgm) return;
    if (fadeTimerRef.current !== null) {
      window.clearInterval(fadeTimerRef.current);
      fadeTimerRef.current = null;
    }

    const startFade = () => {
      fadeTimerRef.current = fadeTo(bgm, BGM_VOLUME, 700);
    };

    if (introActive) {
      bgm.currentTime = 0;
      const p = bgm.play();
      if (p && typeof p.then === 'function') {
        p.then(startFade).catch(() => {
          // 自动播放被浏览器拦截：首次交互后启动（仍处开场时才启动）
          const unlock = () => {
            if (!introRef.current) return;
            const p2 = bgm.play();
            if (p2 && typeof p2.then === 'function') p2.then(startFade).catch(() => {});
            else startFade();
          };
          document.addEventListener('pointerdown', unlock, { once: true, capture: true });
        });
      } else {
        startFade();
      }
    } else {
      fadeTimerRef.current = fadeTo(bgm, 0, 450, () => { bgm.pause(); bgm.currentTime = 0; });
    }
  }, [introActive]);

  // 全站点击音效
  useEffect(() => {
    const onClick = () => {
      const base = clickBaseRef.current;
      if (!base) return;
      const a = base.cloneNode() as HTMLAudioElement;
      a.volume = CLICK_VOLUME;
      void a.play().catch(() => {});
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);
}
