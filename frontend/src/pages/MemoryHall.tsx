import { useEffect, useMemo, useRef, useState } from 'react';
import { api, errorText, json, usesDeviceWardrobe } from '../services/api';
import { generateDeviceCardImage } from '../services/deviceCardImage';
import type { Outfit, Page, Story } from '../types';
import './memory-hall.css';

const SAMPLE_CARDS = [
  '/assets/memory-hall/cards/card_w_2_female.png',
  '/assets/memory-hall/cards/card_w_3_female.png',
  '/assets/memory-hall/cards/card_w_4_male.png',
  '/assets/memory-hall/cards/card_w_5_male.png',
  '/assets/memory-hall/cards/card_w_6_male.png',
];
const MONTHS = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
const WEEKDAYS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
const FILTERS = ['全部', '日常', '特别时刻', '季节记忆'] as const;
type Filter = typeof FILTERS[number];
type Stage = 'zoom' | 'flip' | 'spread';

// 直达生成的状态机：idle → pending（骨架卡呼吸）→ ready；失败停在 failed 由用户决定重试或改用拼贴卡
type GenState = 'idle' | 'pending' | 'failed';
const GEN_POLL_MS = 2500;
const GEN_TIMEOUT_MS = 90000;

interface CardImageResult { story_id: string; status: string; character: string; image_ref: string; image_url: string | null }
const BUDGET_WORDS = ['额度', 'BUDGET'];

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

// 中央插画来源优先级：story.image_url（B 阶段 AI 真图）→ 预生成样卡（裁中央插画区）。
// A 阶段演示一律用已生成的样卡图，不再直接铺试衣平铺图。
function illoSource(outfit: Outfit, index: number) {
  return outfit.story?.image_url || SAMPLE_CARDS[index % SAMPLE_CARDS.length];
}

function CardFace({ outfit, index }: { outfit: Outfit; index: number }) {
  const story = outfit.story;
  const d = cardDate(story?.date || outfit.created_at.slice(0, 10));
  const illo = illoSource(outfit, index);
  const generated = !story?.image_url; // 样卡需裁取中央插画区
  const mood = story?.mood ?? 2;
  return <div className="mh-card-face">
    <span className="mh-brand">衣山有你 · 穿搭记忆</span>
    <span className="mh-weather" aria-hidden="true">❄</span>
    <div className="mh-date"><strong>{d.big}</strong><span>{d.sub}</span></div>
    <span className="mh-vertical">穿搭记忆</span>
    <div className={`mh-illo${illo ? '' : ' is-empty'}${generated ? ' is-crop' : ''}`} style={illo ? { backgroundImage: `url(${illo})` } : undefined}>
      {!illo && <span>✦</span>}
    </div>
    <div className="mh-foot">
      <span className="mh-today">今日穿搭<i>☕</i><i>📖</i><i>❉</i></span>
      <span className="mh-hearts" aria-label={`心情 ${mood} / 3`}>{[1, 2, 3].map(n => <b key={n} className={n <= mood ? 'is-on' : ''}>♥</b>)}</span>
    </div>
  </div>;
}

// A 阶段轻量归类（C 阶段换后端自动归类）：冬夏衣物→季节记忆；心情满格→特别时刻；其余日常。
function autoCategory(outfit: Outfit): Exclude<Filter, '全部'> {
  const seasons = outfit.items.flatMap(item => item.season ?? []);
  if (seasons.includes('冬') || seasons.includes('夏')) return '季节记忆';
  if ((outfit.story?.mood ?? 0) >= 3 || outfit.story?.favorite) return '特别时刻';
  return '日常';
}

export function MemoryHall({ outfits, generateFor, navigate, onChanged, onOpenDetail, onConsumeGenerate }: {
  outfits: Outfit[];
  generateFor?: string | null;
  navigate: (p: Page) => void;
  onChanged: () => void;
  onOpenDetail: (o: Outfit) => void;
  onConsumeGenerate?: () => void;
}) {
  const [filter, setFilter] = useState<Filter>('全部');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [viewer, setViewer] = useState<Story | null>(null);
  const [stage, setStage] = useState<Stage>('zoom');
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ title: '', content: '', mood: 2 as 1 | 2 | 3 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [gen, setGen] = useState<GenState>('idle');
  const [genTarget, setGenTarget] = useState<string | null>(null);
  const [genError, setGenError] = useState('');
  const [budgetOut, setBudgetOut] = useState(false);
  const flipTimer = useRef<number | null>(null);
  const genJob = useRef(0);

  // 试衣页「写穿搭故事」直达：带着 outfit id 进来就立刻开工，不等用户点任何按钮
  useEffect(() => {
    if (!generateFor) return;
    setSelectedId(generateFor);
    onConsumeGenerate?.();
    void runGenerate(generateFor);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [generateFor]);

  // 卸载或切页时让在跑的轮询失效，避免往已卸载的组件里写 state
  useEffect(() => () => { genJob.current += 1; }, []);

  async function runGenerate(outfitId: string) {
    const job = ++genJob.current;
    setGenTarget(outfitId);
    setGen('pending'); setGenError(''); setBudgetOut(false);
    try {
      if (usesDeviceWardrobe) {
        const outfit = await api<Outfit>(`/outfits/${outfitId}`);
        await generateDeviceCardImage(outfit);
      } else {
        await api<CardImageResult>(`/card-images/${outfitId}`, { method: 'POST' }, 8 * 60 * 1000);
      }
    } catch (e) {
      if (genJob.current !== job) return;
      const text = errorText(e);
      // 额度用完是终态：不给「重试」，只留「改用拼贴卡」
      setBudgetOut(BUDGET_WORDS.some(word => text.includes(word)));
      setGen('failed'); setGenError(text);
      return;
    }
    if (genJob.current !== job) return;
    await pollUntilReady(outfitId, job);
  }

  async function useCollage() {
    if (!genTarget) return;
    const outfitId = genTarget;
    const job = ++genJob.current;
    if (!usesDeviceWardrobe) {
      setGen('idle'); setGenTarget(null);
      return;
    }
    setGen('pending');
    try {
      const outfit = await api<Outfit>(`/outfits/${outfitId}`);
      const items = outfit.items;
      const preview = await window.LocalWardrobe.makePreview(items);
      await window.LocalWardrobe.saveStoryImage(outfitId, preview, null);
      if (genJob.current !== job) return;
      setGen('idle'); setGenTarget(null); setSelectedId(outfitId); onChanged();
    } catch (e) {
      if (genJob.current !== job) return;
      setGen('failed'); setGenError(errorText(e));
    }
  }

  async function pollUntilReady(outfitId: string, job: number) {
    const deadline = Date.now() + GEN_TIMEOUT_MS;
    while (genJob.current === job) {
      if (Date.now() > deadline) {
        setGen('failed'); setGenError('这张卡片画得太久，先歇一会儿再试。');
        return;
      }
      await new Promise(r => window.setTimeout(r, GEN_POLL_MS));
      if (genJob.current !== job) return;
      try {
        const next = await api<Outfit>(`/outfits/${outfitId}`);
        if (genJob.current !== job) return;
        if (next.story?.status === 'ready' && next.story.image_url) {
          setGen('idle'); setGenTarget(null);
          setSelectedId(outfitId);
          onChanged();
          return;
        }
        if (next.story?.status === 'failed') {
          setGen('failed'); setGenError('这次没画出来，可以重试一次。');
          return;
        }
      } catch { /* 轮询时网络抖一下就继续等，超时兜底 */ }
    }
  }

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

  const viewerOutfit = viewer ? outfits.find(o => o.story?.id === viewer.id) ?? ({ story: viewer, created_at: viewer.date, items: [], tryon_task: null } as unknown as Outfit) : null;

  return <section className="memory-hall" aria-label="北极极光水彩记忆馆">
    <div className="mh-title">
      <h1>穿搭记忆</h1>
      <p>把每一次穿搭，都变成值得收藏的故事。</p>
    </div>

    <div className="mh-stage">
      {gen === 'pending' && <article className="mh-front-card is-gen" aria-live="polite">
        <div className="mh-gen-face"><span>✦</span><strong>正在生成你的记忆卡</strong><small>水彩干透大约要一分钟，先去收藏栏看看别的</small></div>
      </article>}
      {gen === 'failed' && <article className="mh-front-card is-gen is-failed">
        <div className="mh-gen-face">
          <span>❄</span>
          <strong>这张卡片没画成</strong>
          <small>{genError}</small>
          <div className="mh-gen-actions">
            {!budgetOut && genTarget && <button className="primary" onClick={() => { void runGenerate(genTarget); }}>重试生成</button>}
            <button onClick={() => { void useCollage(); }}>改用拼贴卡</button>
          </div>
        </div>
      </article>}
      {gen === 'idle' && (selected ? <>
        <article className="mh-front-card" aria-label="当前记忆卡片正面">
          <CardFace outfit={selected} index={Math.max(0, index)} />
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
        {(!selected.story?.image_url || (usesDeviceWardrobe && !selected.story?.character)) && <button className="mh-gen-cta"
          onClick={() => { void runGenerate(selected.id); }}>
          ✦ 使用搭配图片生成云端水彩卡
        </button>}
      </> : <button className="mh-empty-guide" onClick={() => navigate('nebula')}>
        <span>❄</span><strong>第一张记忆卡，等你亲手写下</strong>
        <p>去穿搭星云挑一套衣服，回来生成你的极光水彩记忆卡。</p>
      </button>)}
    </div>

    <div className="mh-collection">
      <header>
        <h2><i>★</i>我的记忆收藏</h2>
        <div className="mh-filters" role="tablist">
          {FILTERS.map(f => <button key={f} role="tab" aria-selected={filter === f} className={filter === f ? 'is-active' : ''} onClick={() => setFilter(f)}>{f}</button>)}
        </div>
      </header>
      <div className="mh-rail">
        {(gen === 'pending' || gen === 'failed') && <div className={`mh-thumb mh-thumb-gen is-${gen}`} aria-live="polite">
          <span className="mh-gen-illo" />
          <span className="mh-thumb-meta">
            <strong>{gen === 'pending' ? '正在画这张记忆卡…' : '这张还没画成'}</strong>
            <small>{gen === 'pending' ? '念念和小山正在上色' : '可以重试，或先用手绘拼贴卡'}</small>
          </span>
        </div>}
        {list.map(o => {
          const at = outfits.findIndex(x => x.id === o.id);
          return <button key={o.id} className={`mh-thumb${selected?.id === o.id ? ' is-current' : ''}`} onClick={() => { setSelectedId(o.id); openViewer(o); }}>
            <span className="mh-thumb-img" style={{ backgroundImage: `url(${illoSource(o, at)})` }} />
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
            <div className="mh-face mh-face-front">{viewerOutfit && <CardFace outfit={viewerOutfit} index={Math.max(0, outfits.findIndex(o => o.id === viewerOutfit.id))} />}</div>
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
