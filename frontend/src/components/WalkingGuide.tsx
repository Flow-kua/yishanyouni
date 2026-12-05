import { useEffect, useState } from 'react';
import './walking-guide.css';

const actions = [
  '/assets/ice-v2/characters/avatar-v3/standby.webp',
  '/assets/ice-v2/characters/avatar-v3/greet.webp',
  '/assets/ice-v2/characters/avatar-v3/sway.webp',
  '/assets/ice-v2/characters/avatar-v3/sleepy.webp',
  '/assets/ice-v2/characters/avatar-v3/computer.webp',
  '/assets/ice-v2/characters/avatar-v3/dribble.webp',
] as const;

function pick<T>(arr: readonly T[], except?: T): T {
  if (arr.length <= 1) return arr[0];
  let i = Math.floor(Math.random() * arr.length);
  if (arr[i] === except) i = (i + 1 + Math.floor(Math.random() * (arr.length - 1))) % arr.length;
  return arr[i];
}

export function WalkingGuide({ className = '', label = '' }: { className?: string; label?: string }) {
  const [src, setSrc] = useState<string>(() => pick(actions));

  // 自动换动作放慢：每 12-20 秒换一个，避免过于频繁
  useEffect(() => {
    let id: number;
    const tick = () => {
      id = window.setTimeout(() => {
        setSrc(prev => pick(actions, prev as typeof actions[number]));
        tick();
      }, 12000 + Math.random() * 8000);
    };
    tick();
    return () => window.clearTimeout(id);
  }, []);

  // 每次鼠标点击都随机做一个动作作为反馈
  useEffect(() => {
    const onClick = () => setSrc(prev => pick(actions, prev as typeof actions[number]));
    window.addEventListener('click', onClick);
    return () => window.removeEventListener('click', onClick);
  }, []);

  return (
    <div className={'guide-walk ' + className}>
      <picture>
        <source media="(prefers-reduced-motion: reduce)" srcSet="/assets/ice-v2/characters/idle.png" />
        <img className="guide-walk__img" src={src} alt={label} />
      </picture>
    </div>
  );
}
