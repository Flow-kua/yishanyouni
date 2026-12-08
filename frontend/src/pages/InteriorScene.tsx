import { LiukanshanAvatar, useAppearance } from '../features/avatar/LiukanshanAvatar';
import { useState, type ReactNode } from 'react';
import { Icon } from '../components/Icon';
import { WalkingGuide } from '../components/WalkingGuide';
import type { Page } from '../types';
import './interior.css';

const scenes = {
  wardrobe: ['我的衣橱', '收集、搭配，记录属于你的穿搭故事', 'hanger'],
  liukanshan: ['刘看山的小窝', '走进雪屋，给今天的小山换个装扮', 'mountain'],
  nebula: ['穿搭星云', '在星云银河中，发现穿搭灵感', 'stars'],
  memories: ['穿搭记忆', '用穿搭，收藏生活中闪闪发光的瞬间', 'book'],
  community: ['公开衣橱', '浏览主动分享的衣物和穿搭', 'community'],
} as const;
type Interior = keyof typeof scenes;

function CurrentAvatar({ icon = false }: { icon?: boolean }) {
  const look = useAppearance();
  const [touched, setTouched] = useState(false);
  return icon ? <span className="ice-icon av-current-icon"><LiukanshanAvatar look={look} mood={look.mood}/></span>
    : <button type="button" className="is-guide av-current-guide" aria-label={`摸摸${look.name}`}
        onClick={() => setTouched(true)} onAnimationEnd={e => { if (e.animationName === 'av-hop') setTouched(false); }}>
        <span className={touched ? 'av-hop' : 'av-character-idle'}><LiukanshanAvatar look={look} mood={touched ? '惊喜' : look.mood}/></span>
      </button>;
}
function Landscape({ page }: { page: Interior }) {
  return <div className="is-landscape">
    <img className="ice-crystal" src="/assets/ice-v2/effects/crystal.webp" alt=""/>
    {page === 'nebula' && <div className="is-galaxy"><i/><b/></div>}
    {page === 'liukanshan' && <><i className="is-smoke"/><i className="is-windmill">✥</i></>}
    {page === 'memories' && <i className="is-fragments">✧　✦　✧</i>}
    {page === 'community' && <i className="is-pennants">▾ ▾ ▾</i>}
    {['wardrobe','memories','community'].includes(page) ? <CurrentAvatar/> : <WalkingGuide className="is-guide" label="刘看山" />}
  </div>;
}
export function InteriorScene({ page, navigate, children }: { page: Interior; navigate: (p: Page) => void; children: ReactNode }) {
  const [notices, setNotices] = useState(false);
  const [title, subtitle] = scenes[page];
  return <div className={'inside inside-' + page}>
    <header className="is-bar"><a className="is-brand" href="#home"><Icon name="mountain" size={32}/><span>衣山有你<small>WEAR YOUR STORY</small></span></a>
      <div className="is-tools">
        {page === 'liukanshan' && <a className="is-shortcut" href="#nebula">穿搭星云</a>}
        {page === 'nebula' && <a className="is-shortcut" href="#memories">穿搭记忆</a>}
        <button aria-expanded={notices} aria-label="通知" onClick={() => setNotices(!notices)}><img className="ice-icon" src="/assets/ice-v2/icons/bell.webp" alt="" /></button>
        {notices && <small role="status">暂无新通知</small>}
        <button aria-label="刘看山的小窝" onClick={() => navigate('liukanshan')}>{
          ['wardrobe', 'memories', 'community'].includes(page)
            ? <CurrentAvatar icon />
            : <img className="ice-icon" src="/assets/ice-v2/icons/avatar.webp" alt="" />
        }</button>
      </div>
    </header>
    <main className="is-stage"><div className="is-atmosphere" aria-hidden="true"/><header className="is-heading"><a href="#home"><img className="ice-icon" src="/assets/ice-v2/icons/back.webp" alt="" /> 返回世界地图</a><div><h1><img className="ice-icon" src={'/assets/ice-v2/icons/' + page + '.webp'} alt=""/><span>{title}</span></h1><p>{subtitle}</p></div></header>
      <Landscape page={page} /><section className="is-content" aria-label={title}>{children}</section>
    </main>
  </div>;
}
