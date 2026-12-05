import { useEffect, useState } from 'react';
import './walking-guide.css';

const actions = [
  '/ice-v2/characters/intro/standby.webp',
  '/ice-v2/characters/intro/greet.webp',
  '/ice-v2/characters/intro/sway.webp',
  '/ice-v2/characters/intro/sleepy.webp',
  '/ice-v2/characters/intro/computer.webp',
  '/ice-v2/characters/intro/dribble.webp',
] as const;

function pick<T>(arr: readonly T[], except?: T): T {
  if (arr.length <= 1) return arr[0];
  let i = Math.floor(Math.random() * arr.length);
  if (arr[i] === except) i = (i + 1 + Math.floor(Math.random() * (arr.length - 1))) % arr.length;
  return arr[i];
}

export function WalkingGuide({ className = '', label = '' }: { className?: string; label?: string }) {
  const [src, setSrc] = useState<string>(() => pick(actions));
  const [motion, setMotion] = useState({ x: 0, dir: 1 });

  // 时不时换一个不同的动作
  useEffect(() => {
    let id: number;
    const tick = () => {
      id = window.setTimeout(() => {
        setSrc(prev => pick(actions, prev as typeof actions[number]));
        tick();
      }, 4000 + Math.random() * 3000);
    };
    tick();
    return () => window.clearTimeout(id);
  }, []);

  // 在页面内左右走动，朝向跟随移动方向
  useEffect(() => {
    let id: number;
    const tick = () => {
      id = window.setTimeout(() => {
        setMotion(prev => {
          const x = (Math.random() - 0.5) * 140;
          return { x, dir: x < prev.x ? -1 : 1 };
        });
        tick();
      }, 2600 + Math.random() * 2200);
    };
    tick();
    return () => window.clearTimeout(id);
  }, []);

  return (
    <div className={'guide-walk ' + className}>
      <picture>
        <source media="(prefers-reduced-motion: reduce)" srcSet="/ice-v2/characters/idle.png" />
        <img
          className="guide-walk__img"
          src={src}
          alt={label}
          style={{ transform: `translateX(${motion.x}px) scaleX(${motion.dir})` }}
        />
      </picture>
    </div>
  );
}
