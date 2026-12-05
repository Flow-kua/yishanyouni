import { useEffect, useRef, useState } from 'react';
import './walking-guide.css';

const actions = [
  '/ice-v2/characters/intro/standby.webp',
  '/ice-v2/characters/intro/greet.webp',
  '/ice-v2/characters/intro/sway.webp',
  '/ice-v2/characters/intro/sleepy.webp',
  '/ice-v2/characters/intro/computer.webp',
  '/ice-v2/characters/intro/dribble.webp',
] as const;
const GREET = '/ice-v2/characters/intro/greet.webp';
const STAND = '/ice-v2/characters/intro/standby.webp';

function pick<T>(arr: readonly T[], except?: T): T {
  if (arr.length <= 1) return arr[0];
  let i = Math.floor(Math.random() * arr.length);
  if (arr[i] === except) i = (i + 1 + Math.floor(Math.random() * (arr.length - 1))) % arr.length;
  return arr[i];
}

export function WalkingGuide({ className = '', label = '' }: { className?: string; label?: string }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const [src, setSrc] = useState<string>(() => pick(actions));

  // 贴地跟随鼠标走动：逐帧步进 + 脚步弹跳，不翻转朝向
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const wrap = wrapRef.current;
    const img = imgRef.current;
    if (!wrap || !img) return;

    let baseCenter = 0;
    let wrapTop = 0;
    let range = 240;
    let curX = 0;
    let targetX = 0;
    let step = 0;
    let raf = 0;
    let mouseX = -9999;
    let mouseY = -9999;
    let greeting = false;

    const measure = () => {
      const r = wrap.getBoundingClientRect();
      baseCenter = r.left + r.width / 2;
      wrapTop = r.top;
      range = Math.max(120, Math.min(280, window.innerWidth * 0.22));
    };
    measure();

    const onMove = (e: MouseEvent) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
      const desired = e.clientX - baseCenter;
      targetX = Math.max(-range, Math.min(range, desired));
    };
    const onLeave = () => { mouseX = -9999; mouseY = -9999; targetX = 0; };

    const frame = () => {
      const dx = targetX - curX;
      const moving = Math.abs(dx) > 1.5;
      if (moving) {
        const speed = Math.min(Math.abs(dx), 2.8);
        curX += Math.sign(dx) * speed;
        step += speed * 0.1;
      } else {
        curX = targetX;
      }
      const bob = moving ? Math.abs(Math.sin(step)) * 5 : 0;
      img.style.transform = `translate(${curX}px, ${-bob}px)`;

      // 鼠标靠近看山时停下打招呼，离开后恢复待机
      const near = Math.abs(mouseX - (baseCenter + curX)) < 70 && Math.abs(mouseY - wrapTop) < 160;
      if (near && !greeting) {
        greeting = true;
        setSrc(GREET);
      } else if (!near && greeting && !moving) {
        greeting = false;
        setSrc(STAND);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    window.addEventListener('mousemove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    window.addEventListener('resize', measure);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseleave', onLeave);
      window.removeEventListener('resize', measure);
    };
  }, []);

  // 平时时不时换一个不同的动作（互动打招呼时不打断）
  useEffect(() => {
    let id: number;
    const tick = () => {
      id = window.setTimeout(() => {
        setSrc(prev => (prev === GREET ? STAND : pick(actions, prev as typeof actions[number])));
        tick();
      }, 5000 + Math.random() * 3000);
    };
    tick();
    return () => window.clearTimeout(id);
  }, []);

  return (
    <div className={'guide-walk ' + className} ref={wrapRef}>
      <picture>
        <source media="(prefers-reduced-motion: reduce)" srcSet="/ice-v2/characters/idle.png" />
        <img ref={imgRef} className="guide-walk__img" src={src} alt={label} />
      </picture>
    </div>
  );
}
