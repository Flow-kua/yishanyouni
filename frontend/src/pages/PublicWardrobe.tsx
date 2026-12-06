import { useEffect, useState } from 'react';
import { Notice } from '../components/Modal';
import { api, errorText } from '../services/api';
import type { Clothing, PublicWardrobeEntry } from '../types';

export function PublicWardrobe() {
  const [entries, setEntries] = useState<PublicWardrobeEntry[]>([]);
  const [samples, setSamples] = useState<Clothing[]>([]);
  const [tab, setTab] = useState<'outfit' | 'clothing'>('outfit');
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    void Promise.all([api<PublicWardrobeEntry[]>('/public/wardrobe'), api<Clothing[]>('/public/wardrobe/samples')])
      .then(([published, starter]) => {
        if (!active) return;
        setEntries(published);
        setSamples(starter);
      })
      .catch(e => { if (active) setError(errorText(e)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [attempt]);

  useEffect(() => {
    if (loading || error) return;
    let active = true;
    let checking = false;
    const refresh = async () => {
      if (checking || document.hidden) return;
      checking = true;
      try {
        const published = await api<PublicWardrobeEntry[]>('/public/wardrobe');
        if (active) setEntries(published);
      } catch {
        // 暂时失联时保留已经加载的公开列表。
      } finally {
        checking = false;
      }
    };
    const timer = window.setInterval(() => void refresh(), 15000);
    window.addEventListener('focus', refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [loading, error]);

  const visible = entries.filter(item => item.kind === tab);
  return <section aria-label="公开衣橱">
    <div className="filters">
      <button type="button" aria-pressed={tab === 'outfit'} className={tab === 'outfit' ? 'active' : ''} onClick={() => setTab('outfit')}>公开穿搭</button>
      <button type="button" aria-pressed={tab === 'clothing'} className={tab === 'clothing' ? 'active' : ''} onClick={() => setTab('clothing')}>公开衣物</button>
    </div>
    {loading ? <p className="muted" role="status">正在读取公开衣橱…</p>
      : error ? <Notice retry={() => setAttempt(value => value + 1)}>{error}</Notice>
      : (visible.length || (tab === 'clothing' && samples.length)) ? <div className="public-wardrobe-grid">
        {visible.map(item => <figure className="public-wardrobe-card" key={item.id}>
          <img src={item.image_url} alt={item.title} loading="lazy" />
          <figcaption>{item.title}{item.is_tryon && <span className="badge">真实试衣</span>}</figcaption>
        </figure>)}
        {tab === 'clothing' && samples.map(item => <figure className="public-wardrobe-card" key={item.id}>
          <img src={item.image_url} alt={item.name} loading="lazy" />
          <figcaption>{item.name}</figcaption>
        </figure>)}
      </div> : <p className="muted">{tab === 'outfit' ? '还没有公开的穿搭。生成预览后可以在这里分享。' : '还没有公开的衣物。'}</p>}
  </section>;
}
