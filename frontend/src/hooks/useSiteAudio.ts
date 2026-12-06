import { useEffect, useRef } from 'react';

const BGM_SRC = '/assets/audio/intro-bgm.mp3';
const CLICK_SRC = '/assets/audio/click.mp3';
const BGM_VOLUME = 0.3;
const CLICK_VOLUME = 0.35;

/**
 * 全站音频：背景音乐只在开场动画期间播放，进入首页立即停止；全局点击音效。
 * 用 token 作废一切过期的异步播放/淡入回调，避免进入首页后音乐被重新拉起。
 */
export function useSiteAudio(introActive: boolean) {
  const bgmRef = useRef<HTMLAudioElement | null>(null);
  const clickBaseRef = useRef<HTMLAudioElement | null>(null);
  const introRef = useRef(introActive);
  introRef.current = introActive;
  const tokenRef = useRef(0);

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
      bgm.currentTime = 0;
      bgmRef.current = null;
      clickBaseRef.current = null;
    };
  }, []);

  useEffect(() => {
    const bgm = bgmRef.current;
    if (!bgm) return;

    const token = ++tokenRef.current; // 本次状态生效的令牌，旧的异步回调全部作废
    let fadeTimer = 0;
    let unlockAdded = false;

    const stopFade = () => {
      if (fadeTimer) {
        window.clearTimeout(fadeTimer);
        fadeTimer = 0;
      }
    };

    const fadeIn = () => {
      const start = bgm.volume;
      const t0 = performance.now();
      const step = () => {
        if (token !== tokenRef.current) return;
        const p = Math.min(1, (performance.now() - t0) / 700);
        bgm.volume = start + (BGM_VOLUME - start) * p;
        if (p < 1) fadeTimer = window.setTimeout(step, 30);
        else fadeTimer = 0;
      };
      step();
    };

    const tryPlay = () => {
      if (token !== tokenRef.current || !introRef.current) return;
      const p = bgm.play();
      if (p && typeof p.then === 'function') p.then(fadeIn).catch(() => {});
      else fadeIn();
    };

    stopFade();

    if (introActive) {
      bgm.pause();
      bgm.currentTime = 0;
      bgm.volume = 0;
      tryPlay();
      // 自动播放被浏览器拦截时，首次交互解锁（仅开场期间有效）
      const unlock = () => {
        if (token !== tokenRef.current || !introRef.current) return;
        tryPlay();
      };
      document.addEventListener('pointerdown', unlock, { capture: true });
      unlockAdded = true;
      return () => {
        stopFade();
        if (unlockAdded) document.removeEventListener('pointerdown', unlock, { capture: true });
      };
    }

    // 进入首页：立即停止，不淡出
    bgm.pause();
    bgm.currentTime = 0;
    bgm.volume = 0;
    return () => stopFade();
  }, [introActive]);

  useEffect(() => {
    const onClick = () => {
      const a = clickBaseRef.current;
      if (!a) return;
      // 复用同一个 <audio>：原来每次点击都 cloneNode 出一个新媒体元素并 play()，
      // 导航本身就是 click，等于切页前后同步走一遍"建元素→解码器→音频输出"，
      // 克隆体又不会 pause/释放，快速连点会堆出多个播放实例。
      try {
        a.currentTime = 0;
      } catch {
        /* 元数据未就绪时 currentTime 可能抛错，这一次不重置，直接播 */
      }
      void a.play().catch(() => {});
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);
}
