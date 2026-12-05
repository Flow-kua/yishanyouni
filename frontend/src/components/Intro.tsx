import { useEffect, useMemo, useState } from 'react';
import './intro.css';

const welcomes = [
  '嗨！极光今天也很亮，一起去逛逛吧～',
  '欢迎回来，小山在这里等你很久啦！',
  '今天也要穿得开心呀，出发！',
  '雪停了，来挑一件喜欢的衣服吧。',
  '星空正好，和我一起找灵感吧！',
  '新的故事，从这一套穿搭开始。',
];

export function Intro({ onDone }: { onDone: () => void }) {
  const welcome = useMemo(() => welcomes[Math.floor(Math.random() * welcomes.length)], []);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const start = window.setTimeout(() => setLeaving(true), 4600);
    const end = window.setTimeout(onDone, 5300);
    return () => {
      window.clearTimeout(start);
      window.clearTimeout(end);
    };
  }, [onDone]);

  return (
    <div className={'intro' + (leaving ? ' is-leaving' : '')} onClick={onDone} role="presentation">
      <div className="intro-sky" aria-hidden="true" />
      <div className="intro-snow" aria-hidden="true">
        {Array.from({ length: 18 }, (_, i) => (
          <i key={i} style={{ left: `${(i * 37 + 9) % 100}%`, animationDelay: `${(i % 6) * -1.1}s`, animationDuration: `${5 + (i % 4)}s` }} />
        ))}
      </div>
      <div className="intro-stage" aria-hidden="true">
        <div className="intro-floe" />
        <picture>
          <source media="(prefers-reduced-motion: reduce)" srcSet="/ice-v2/characters/idle.png" />
          <img className="intro-hero" src="/ice-v2/characters/idle.gif" alt="" />
        </picture>
        <div className="intro-sparks"><i>✦</i><i>❄</i><i>✧</i><i>❄</i></div>
      </div>
      <div className="intro-copy">
        <h1>衣山有你</h1>
        <p className="intro-welcome">{welcome}</p>
        <p className="intro-hint">点击任意处跳过</p>
      </div>
    </div>
  );
}
