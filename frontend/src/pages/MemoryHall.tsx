import { useEffect, useMemo, useRef, useState } from 'react';
import { api, errorText, json } from '../services/api';
import type { Outfit, Page, Story } from '../types';
import './memory-hall.css';

const SAMPLE_CARDS = [
  '/assets/memory-hall/cards/card_w_1_female.png',
  '/assets/memory-hall/cards/card_w_2_female.png',
  '/assets/memory-hall/cards/card_w_3_female.png',
  '/assets/memory-hall/cards/card_w_4_male.png',
  '/assets/memory-hall/cards/card_w_5_male.png',
  '/assets/memory-hall/cards/card_w_6_male.png',
  '/assets/memory-hall/cards/card_q_1_female.png',
];
const MONTHS = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
const WEEKDAYS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
const FILTERS = ['全部', '日常', '特别时刻', '季节记忆'] as const;
type Filter = typeof FILTERS[number];
type Stage = 'zoom' | 'flip' | 'spread';

function cardDate(value: string) {
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return { big: '-- / --', sub: 'MEMORY' };
  return {
    big: `${String(date.getMonth() + 1).padStart(2, '0')} / ${String(date.getDate()).padStart(2, '0')}`,
    sub: `${MONTHS[date.getMonth()]} · ${WEEKDAYS[(date.getDay() + 6) % 7]}`,
  };
}

// 'YYYY-MM-DD' → '11月18日'（去掉前导零）
function shortDate(value: string) {
  const [y, m, d] = value.split('-');
  if (!y || !m || !d) return value;
  return `${Number(m)}月${Number(d)}日`;
}

// A 阶段：卡面插画 = story.image_url（B 阶段真图）；否则按索引映射现成样卡做演示缓存。
function frontImage(outfit: Outfit, index: number) {
  return outfit.story?.image_url || SAMPLE_CARDS[index % SAMPLE_CARDS.length];
}

// A 阶段轻量归类（C 阶段换后端自动归类）：冬夏衣物→季节记忆；心情满格→特别时刻；其余日常。
function autoCategory(outfit: Outfit): Exclude<Filter, '全部'> {
  const seasons = outfit.items.flatMap(item => item.season ?? []);
  if (seasons.includes('冬') || seasons.includes('夏')) return '季节记忆';
  if ((outfit.story?.mood ?? 0) >= 3 || outfit.story?.favorite) return '特别时刻';
  return '日常';
}

export function MemoryHall({ outfits, navigate, onChanged, onOpenDetail }: {
  outfits: Outfit[];
  navigate: (p: Page) => void;
  onChanged: () => void;
  onOpenDetail: (o: Outfit) => void;
}) {
  const [filter, setFilter] = useState<Filter>('全部');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [viewer, setViewer] = useState<Story | null>(null);
  const [stage, setStage] = useState<Stage>('zoom');
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ title: '', content: '', mood: 2 as 1 | 2 | 3 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const flipTimer = useRef<number | null>(null);

  const list = useMemo(() => {
    const ordered = [...outfits].sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
    return filter === '全部' ? ordered : ordered.filter(o => autoCategory(o) === filter);
  }, [outfits, filter]);

  const selected = useMemo(() => {
    const found = list.find(o => o.id === selectedId);
    return found ?? list[0] ?? null;
  }, [list, selectedId]);

  const index = selected ? outfits.findIndex(o => o.id === selected.id) : -1;
  const date = cardDate(selected?.story?.date || selected?.created_at.slice(0, 10) || '');
  const title = selected?.story?.title || '等你命名的一天';
  const mood = selected?.story?.mood ?? 2;

  // 查看器状态机：放大 → 翻转（4 秒）→ 摊开
  useEffect(() => {
    if (!viewer) return;
    setStage('zoom'); setEditing(false); setError('');
    flipTimer.current = window.setTimeout(() => setStage('flip'), 700);
    return () => { if (flipTimer.current) window.clearTimeout(flipTimer.current); };
  }, [viewer]);
  useEffect(() => {
    if (stage !== 'flip') return;
    flipTimer.current = window.setTimeout(() => setStage('spread'), 4000);
    return () => { if (flipTimer.current) window.clearTimeout(flipTimer.current); };
  }, [stage]);

  function openViewer(outfit: Outfit) {
    if (!outfit.story) return;
    setDraft({ title: outfit.story.title, content: outfit.story.content, mood: outfit.story.mood ?? 2 });
    setViewer(outfit.story);
  }
  function cycle(direction: 1 | -1) {
    if (list.length < 2) return;
    const at = list.findIndex(o => o.id === selected?.id);
    setSelectedId(list[(at + direction + list.length) % list.length].id);
  }
  async function patchStory(sid: string, body: Record<string, unknown>, after?: () => void) {
    setBusy(true); setError('');
    try { const story = await api<Story>(`/stories/${sid}`, json('PATCH', body)); setViewer(story); after?.(); onChanged(); }
    catch (e) { setError(errorText(e)); }
    finally { setBusy(false); }
  }
  function saveDiary() { void patchStory(viewer!.id, { title: draft.title, content: draft.content, mood: draft.mood }, () => setEditing(false)); }
  function toggleFavorite() {
    const target = selected?.story;
    if (!target) return;
    void patchStory(target.id, { favorite: !target.favorite });
  }

  const viewerOutfit = viewer ? outfits.find(o => o.story?.id === viewer.id) ?? null : null;
  const viewerImage = viewer ? viewer.image_url || frontImage(viewerOutfit ?? { story: viewer, created_at: viewer.date, items: [] } as unknown as Outfit, Math.max(0, outfits.findIndex(o => o.story?.id === viewer.id))) : '';

  return <section className="memory-hall" aria-label="北极极光水彩记忆馆">
    <div className="mh-title">
      <h1>穿搭记忆</h1>
      <p>把每一次穿搭，<br />都变成值得收藏的故事。</p>
    </div>

    <div className="mh-stage">
      {selected ? <>
        <article className="mh-front-card" style={{ backgroundImage: `url(${frontImage(selected, index)})` }} aria-label="当前记忆卡片正面">
          <span className={`mh-star${selected.story?.favorite ? ' is-on' : ''}`} role="button" tabIndex={0}
            aria-label={selected.story?.favorite ? '取消收藏' : '收藏'}
            onClick={toggleFavorite} onKeyDown={e => { if (e.key === 'Enter') toggleFavorite(); }}>★</span>
        </article>
        <button className="mh-cycle" onClick={() => cycle(1)} disabled={list.length < 2} aria-label="切换到下一条记忆">⇄</button>
        <article className="mh-back-card">
          <h3>穿搭日记</h3>
          <p className="mh-back-text">{selected.story?.content || '这一天还没有写下故事。点收藏栏里的卡片，把当时的心情记下来。'}</p>
          <span className="mh-back-quill">✒</span>
        </article>
      </> : <button className="mh-empty-guide" onClick={() => navigate('nebula')}>
        <span>❄</span><strong>第一张记忆卡，等你亲手写下</strong>
        <p>去穿搭星云挑一套衣服，回来生成你的极光水彩记忆卡。</p>
      </button>}
    </div>

    <div className="mh-collection">
      <header>
        <h2><i>★</i>我的记忆收藏</h2>
        <div className="mh-filters" role="tablist">
          {FILTERS.map(f => <button key={f} role="tab" aria-selected={filter === f} className={filter === f ? 'is-active' : ''} onClick={() => setFilter(f)}>{f}</button>)}
        </div>
      </header>
      <div className="mh-rail">
        {list.map(o => {
          const at = outfits.findIndex(x => x.id === o.id);
          return <button key={o.id} className={`mh-thumb${selected?.id === o.id ? ' is-current' : ''}`} onClick={() => { setSelectedId(o.id); openViewer(o); }}>
            <span className="mh-thumb-img" style={{ backgroundImage: `url(${frontImage(o, at)})` }} />
            {o.story?.favorite && <i className="mh-thumb-star">★</i>}
            <span className="mh-thumb-meta"><strong>{o.story?.title || '等你命名的一天'}</strong><small>{shortDate(o.story?.date || o.created_at.slice(0, 10))}</small></span>
          </button>;
        })}
        <button className="mh-add" onClick={() => navigate('nebula')}><span>＋记录更多<br />穿搭故事</span></button>
      </div>
    </div>

    {viewer && <div className="mh-viewer" role="dialog" aria-modal="true" aria-label="记忆卡片查看器" onClick={() => { if (!editing) setViewer(null); }}>
      <div className={`mh-viewer-body is-${stage}`} onClick={e => e.stopPropagation()}>
        <div className="mh-flip-scene">
          <div className="mh-flip-inner">
            <div className="mh-face mh-face-front" style={{ backgroundImage: `url(${viewerImage})` }} />
            <div className="mh-face mh-face-back">
              <h3>穿搭日记</h3>
              <p>{viewer.content || '（虚线行等待你的故事……）'}</p>
              <span className="mh-back-quill">✒</span>
            </div>
          </div>
        </div>
        {stage === 'spread' && <div className="mh-viewer-tools">
          <div className="mh-mood" aria-label={`心情 ${mood} / 3`}>{[1, 2, 3].map(n => <button key={n} className={draft.mood >= n ? 'is-on' : ''} onClick={() => setDraft(d => ({ ...d, mood: n as 1 | 2 | 3 }))} aria-label={`心情 ${n} 格`}>♥</button>)}</div>
          <button className="mh-tool-primary" onClick={() => setEditing(v => !v)}>{editing ? '收起编辑' : '✎ 编辑/更新日记'}</button>
          <button onClick={() => { const o = outfits.find(x => x.story?.id === viewer.id); if (o) { setViewer(null); onOpenDetail(o); } }}>卡片详情</button>
          <button className="mh-tool-close" onClick={() => setViewer(null)}>关闭</button>
        </div>}
        {stage === 'spread' && editing && <div className="mh-editor">
          <input value={draft.title} maxLength={120} placeholder="给这一天起个名字" onChange={e => setDraft(d => ({ ...d, title: e.target.value }))} />
          <textarea value={draft.content} maxLength={10000} rows={5} placeholder="今天的穿搭故事…（可以先跳过，以后回来补）" onChange={e => setDraft(d => ({ ...d, content: e.target.value }))} />
          <div className="mh-editor-actions">
            <button className="primary" disabled={busy} onClick={saveDiary}>{busy ? '保存中…' : '保存日记'}</button>
            <button onClick={() => setEditing(false)}>稍后再写</button>
          </div>
          {error && <p className="mh-error">{error}</p>}
        </div>}
        {stage === 'spread' && !editing && error && <p className="mh-error">{error}</p>}
        {stage !== 'spread' && <button className="mh-skip" onClick={() => setStage('spread')}>跳过动画</button>}
      </div>
    </div>}
  </section>;
}
