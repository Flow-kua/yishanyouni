import { useState } from 'react';
import { Icon } from '../components/Icon';
import { WalkingGuide } from '../components/WalkingGuide';
import type { Page } from '../types';
import './world-map.css';

const islands = [
  { id: 'wardrobe', title: '我的衣橱', icon: 'hanger' },
  { id: 'liukanshan', title: '刘看山的小窝', icon: 'mountain' },
  { id: 'nebula', title: '穿搭星云', icon: 'stars' },
  { id: 'memories', title: '穿搭记忆', icon: 'book' },
  { id: 'community', title: '穿搭社区', icon: 'community' },
] as const;
const destinations = [{ id: 'home', title: '世界地图', icon: 'stars' }, ...islands.filter(island => island.id !== 'liukanshan')] as const;

export function Home({ onNavigate, onExplore, onUpload }: {
  onNavigate: (page: Page) => void;
  onExplore: () => void;
  onUpload: () => void;
}) {
  const [notice, setNotice] = useState(false);
  return <div className="world">
    <header className="world-bar">
      <a href="#home" className="world-brand"><Icon name="mountain" size={35}/><span>衣山有你<small>WEAR YOUR STORY</small></span></a>
      <nav aria-label="世界导航">{destinations.map(item => <button key={item.id} aria-current={item.id === 'home' ? 'page' : undefined} onClick={() => onNavigate(item.id)}><Icon name={item.icon} size={20}/>{item.title}</button>)}</nav>
      <div className="world-tools"><button aria-label="通知" aria-expanded={notice} onClick={() => setNotice(!notice)}><img className="ice-icon" src="/assets/ice-v2/icons/bell.webp" alt="" /></button>
      {notice && <span role="status">暂无新通知</span>}<button aria-label="进入刘看山的小窝" onClick={() => onNavigate('liukanshan')}><img className="ice-icon" src="/assets/ice-v2/icons/avatar.webp" alt="" /></button></div>
    </header>
    <main className="world-scene" aria-label="幻想世界地图">
      <div className="ice-drift" aria-hidden="true"><img src="/assets/ice-v2/effects/jelly.webp" alt=""/><img src="/assets/ice-v2/effects/spark.webp" alt=""/></div>
      <div className="world-islands">{islands.map(island => <button className={'world-island wi-' + island.id} key={island.id} onClick={() => onNavigate(island.id)}>
        <img src={'/assets/ice-v2/islands/' + island.id + '.webp'} alt="" draggable={false}/><span><img className="ice-icon" src={'/assets/ice-v2/icons/' + island.id + '.webp'} alt="" />{island.title}</span>
      </button>)}</div>
      <WalkingGuide className="ice-guide" label="刘看山" />
      <div className="world-invite">
        <h1>和刘看山一起，<br/>穿进更大的风格世界</h1>
        <div className="world-invite-actions">
          <button type="button" onClick={onExplore}>开始探索 <span aria-hidden="true">→</span></button>
          <button type="button" className="world-upload" onClick={onUpload}>上传衣物</button>
        </div>
      </div>
    </main>
  </div>;
}
