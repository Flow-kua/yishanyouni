import { useCallback, useMemo, useState } from 'react';
import './intro.css';

const welcomes = [
  '嗨！极光今天也很亮，一起去逛逛吧～',
  '欢迎回来，小山在这里等你很久啦！',
  '今天也要穿得开心呀，出发！',
  '雪停了，来挑一件喜欢的衣服吧。',
  '星空正好，和我一起找灵感吧！',
  '新的故事，从这一套穿搭开始。',
];

const actions = [
  { name: 'greet', src: '/assets/ice-v2/characters/intro/greet.webp' },
  { name: 'standby', src: '/assets/ice-v2/characters/intro/standby.webp' },
  { name: 'computer', src: '/assets/ice-v2/characters/intro/computer.webp' },
  { name: 'sway', src: '/assets/ice-v2/characters/intro/sway.webp' },
  { name: 'sleepy', src: '/assets/ice-v2/characters/intro/sleepy.webp' },
  { name: 'dribble', src: '/assets/ice-v2/characters/intro/dribble.webp' },
];

export function Intro({ onDone }: { onDone: () => void }) {
  const welcome = useMemo(() => welcomes[Math.floor(Math.random() * welcomes.length)], []);
  const action = useMemo(() => actions[Math.floor(Math.random() * actions.length)], []);
  const [leaving, setLeaving] = useState(false);

  const close = useCallback(() => {
    if (leaving) return;
    setLeaving(true);
    window.setTimeout(onDone, 520);
  }, [leaving, onDone]);

  return (
    <div className={'intro' + (leaving ? ' is-leaving' : '')} onClick={close} role="presentation">
      <div className="intro-sky" aria-hidden="true" />
      <div className="intro-snow" aria-hidden="true">
        {Array.from({ length: 18 }, (_, i) => (
          <i key={i} style={{ left: `${(i * 37 + 9) % 100}%`, animationDelay: `${(i % 6) * -1.1}s`, animationDuration: `${5 + (i % 4)}s` }} />
        ))}
      </div>
      <div className="intro-stage" aria-hidden="true">
        <img className="intro-hero" data-action={action.name} src={action.src} alt="" />
        <div className="intro-sparks"><i>✦</i><i>❄</i><i>✧</i><i>❄</i></div>
      </div>
      <div className="intro-copy">
        <h1>衣山有你</h1>
        <p className="intro-welcome">{welcome}</p>
        <button type="button" className="intro-hint" autoFocus>进入世界地图</button>
      </div>
    </div>
  );
}
