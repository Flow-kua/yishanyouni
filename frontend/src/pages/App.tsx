import { AvatarPage } from '../features/avatar/AvatarPage';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, errorText, usesDeviceWardrobe } from '../services/api';
import { categories, Clothing, Draft, Health, Outfit, Page } from '../types';
import { Icon } from '../components/Icon';
import { Notice } from '../components/Modal';
import { UploadModal } from '../components/UploadModal';
import { ClothingDetail } from '../components/ClothingDetail';
import { OutfitDetail } from '../components/OutfitDetail';
import { TryOnDialog } from '../components/TryOnPanel';
import { Home } from './Home';
import { InteriorScene } from './InteriorScene';
import { PublicWardrobe } from './PublicWardrobe';
import { Intro } from '../components/Intro';
import { useSiteAudio } from '../hooks/useSiteAudio';

const nebulaUrl = '/assets/nebula/index.html';
const pages: readonly Page[] = ['home', 'wardrobe', 'nebula', 'memories', 'liukanshan', 'community'];
function currentRoute() {
  const [hash, search] = location.hash.slice(1).split('?', 2);
  const query = new URLSearchParams(search);
  const page = pages.find(candidate => candidate === hash) ?? 'home';
  return { page, core: query.get('core'), outfitId: query.get('outfit'), view: query.get('view') };
}

function MemoryPreview({ outfit }: { outfit: Outfit }) {
  const task = outfit.tryon_task;
  const result = task?.status === 'succeeded' ? task.result_url : null;
  const label = result ? (task?.provider === 'local' ? '本机搭配预览' : task?.is_mock ? '模拟试衣' : '试衣效果') : '衣物预览';
  return <div className={`mini-collage${result ? ' has-tryon-result' : ''}`}>
    {result ? <img src={result} alt={label} /> : outfit.items.slice(0, 3).map(item =>
      <img key={item.clothing_id} src={item.image_url} alt={item.name} />
    )}
    <span className="badge">{label}</span>
  </div>;
}

export function App() {
  const [route, setRoute] = useState(currentRoute);
  const { page, core, outfitId, view } = route;
  const [intro, setIntro] = useState(() => route.page === 'home' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const finishIntro = useCallback(() => setIntro(false), []);
  useSiteAudio(intro && page === 'home');
  const [clothes, setClothes] = useState<Clothing[]>([]);
  const [outfits, setOutfits] = useState<Outfit[]>([]);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [category, setCategory] = useState('全部');
  const [listView, setListView] = useState(false);
  const [sortName, setSortName] = useState(false);
  const [health, setHealth] = useState<Health | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [upload, setUpload] = useState(false);
  const [uploadDraft, setUploadDraft] = useState<Draft | null>(null);
  const [clothing, setClothing] = useState<Clothing | null>(null);
  const [outfit, setOutfit] = useState<Outfit | null>(null);
  const [linkedOutfitError, setLinkedOutfitError] = useState('');
  const nebulaFrame = useRef<HTMLIFrameElement>(null);
  const [nebulaTryon, setNebulaTryon] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setError('');
    try {
      const [nextClothes, nextOutfits, nextDrafts, nextHealth] = await Promise.all([api<Clothing[]>('/clothes'), api<Outfit[]>('/outfits'), api<Draft[]>('/clothes/drafts'), api<Health>('/health')]);
      setClothes(nextClothes); setOutfits(nextOutfits); setDrafts(nextDrafts); setHealth(nextHealth);
    } catch (e) { setError(errorText(e)); } finally { setLoading(false); }
  }, []);
  useEffect(() => {
    void refresh();
    const onHashChange = (event: HashChangeEvent) => {
      const next = currentRoute();
      setRoute(next);
      if (next.page !== 'nebula') setNebulaTryon(null);
      // 从星云返回时补拉数据：挪到下一帧，别和切页渲染挤在同一个任务里
      if (new URL(event.oldURL).hash.split('?', 1)[0] === '#nebula' && next.page !== 'nebula') {
        window.setTimeout(() => void refresh(), 0);
      }
    };
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) void refresh();
    };
    window.addEventListener('hashchange', onHashChange);
    window.addEventListener('pageshow', onPageShow);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
      window.removeEventListener('pageshow', onPageShow);
    };
  }, [refresh]);
  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (event.origin !== location.origin || event.source !== nebulaFrame.current?.contentWindow) return;
      const message = event.data;
      if (message?.type === 'yishan:open-tryon' && typeof message.outfitId === 'string' && /^[a-f0-9]{32}$/.test(message.outfitId)) {
        setNebulaTryon(message.outfitId);
      }
    }
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);
  useEffect(() => {
    if (page !== 'memories' || !outfitId) return;
    let active = true;
    setLinkedOutfitError('');
    void api<Outfit>(`/outfits/${encodeURIComponent(outfitId)}`)
      .then(result => { if (active) setOutfit(result); })
      .catch(e => { if (active) setLinkedOutfitError(errorText(e)); });
    return () => { active = false; };
  }, [outfitId, page]);
  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(''), 4500); return () => clearTimeout(timer); }, [toast]);
  function navigate(p: Page, core: string | null = null) {
    location.hash = core ? `${p}?${new URLSearchParams({ core })}` : p;
    setRoute(currentRoute());
    window.scrollTo({ top: 0 });
  }
  function openUpload(draft: Draft | null = null) { setUploadDraft(draft); setUpload(true); }
  function openOutfit(o: Outfit) { setClothing(null); setOutfit(o); }
  function syncNebulaTryon(type = 'yishan:tryon-updated') {
    nebulaFrame.current?.contentWindow?.postMessage({ type, outfitId: nebulaTryon }, location.origin);
  }
  // 只在数据/筛选/排序变化时重算，避免 toast、弹窗等任意 state 变化都重跑一次 filter + localeCompare 排序
  const filtered = useMemo(() => {
    const list = clothes.filter(c => category === '全部' || c.category === category);
    return sortName ? [...list].sort((a, b) => a.name.localeCompare(b.name, 'zh-CN')) : list;
  }, [clothes, category, sortName]);

  if (page === 'nebula') {
    const params = new URLSearchParams({ layout: 'full' });
    if (!usesDeviceWardrobe) params.set('mode', 'server-demo');
    if (core) params.set('core', core);
    if (outfitId) params.set('outfit', outfitId);
    if (view === 'preview') params.set('view', view);
    return <>
      <main className="nebula-workspace"><iframe ref={nebulaFrame} className="nebula-frame" src={`${nebulaUrl}?${params}`} title="穿搭星云" /></main>
      {nebulaTryon && <TryOnDialog key={nebulaTryon} id={nebulaTryon} maxItems={health?.tryon_max_items}
        onChanged={() => { syncNebulaTryon(); void refresh(); }}
        onClose={() => { syncNebulaTryon(); setNebulaTryon(null); }}
        onStory={() => { syncNebulaTryon('yishan:write-story'); setNebulaTryon(null); }}
      />}
    </>;
  }

  const needsData = page === 'wardrobe' || page === 'memories';
  return <>
    {page === 'home' ? <>
      <Home onNavigate={navigate} onExplore={() => navigate(clothes.length ? 'nebula' : 'wardrobe')} onUpload={() => openUpload()} />
      {intro && <Intro onDone={finishIntro} />}
    </> : <InteriorScene page={page} navigate={navigate}>
      {error && needsData && <Notice retry={() => void refresh()}>{error}</Notice>}
      {page === 'memories' && outfitId && linkedOutfitError && <Notice>{linkedOutfitError}</Notice>}
      {page === 'liukanshan' && <AvatarPage />}
      {page === 'community' && <PublicWardrobe />}
      {needsData && (loading ? <div className="empty-state" role="status"><Icon name="hanger" size={36} /><h2>正在打开你的衣橱…</h2></div> : <>
      {page === 'wardrobe' && <><div className="page-heading"><div><span className="eyebrow">我的衣橱</span><h1>熟悉的衣物，新的喜欢。</h1><p>这里收着你的日常，也藏着下一次搭配的灵感。</p></div><button className="primary" onClick={() => openUpload()}><Icon name="plus" size={18} />上传衣物</button></div><div className="section-line"><div className="filters">{['全部', ...categories].map(c => <button key={c} className={category === c ? 'active' : ''} onClick={() => setCategory(c)}>{c}</button>)}</div><div className="is-view"><span>共 {filtered.length} 件</span><select aria-label="衣物排序" value={sortName ? "name" : "default"} onChange={e => setSortName(e.target.value === "name")}><option value="default">默认顺序</option><option value="name">按名称</option></select><button aria-pressed={listView} onClick={() => setListView(!listView)}>{listView ? "切换网格" : "切换列表"}</button></div></div>
        {!!drafts.length && <div className="draft-list"><strong>待确认照片 · {drafts.length}</strong><p>上次上传的照片还在，确认属性就能加入衣橱。</p><div>{drafts.map((d, i) => <button key={d.image_ref} onClick={() => openUpload(d)} aria-label={`继续确认第 ${i + 1} 张照片`}><img src={d.image_url} alt="待确认衣物" /><span>继续确认</span></button>)}</div></div>}
        {filtered.length ? <div className={listView ? "clothing-grid is-list" : "clothing-grid"}>{filtered.map(c => <article key={c.id} className="clothing-card"><button className="clothing-image" onClick={() => setClothing(c)} aria-label={`查看${c.name}`}><img src={c.image_url} alt={c.name} loading="lazy" decoding="async" /></button><div className="clothing-info"><h3>{c.name}</h3><p>{c.category} · {c.color}</p></div></article>)}<button className="add-clothing" onClick={() => openUpload()}><Icon name="plus" size={30} /><span>再添一件喜欢</span></button></div> : <div className="empty-state"><div className="feature-icon lavender"><Icon name="hanger" size={36} /></div><h2>{clothes.length ? '这个分类，等你来填满' : '让第一件衣物，住进这里'}</h2><p>上传照片、确认属性，开始整理自己的数字衣橱。</p><small>支持 JPEG、PNG、WebP · 最大 {health?.max_upload_mb || 8} MB</small></div>}</>}
      {page === 'memories' && <><div className="page-heading"><div><span className="eyebrow">穿搭记忆</span><h1>把那一天，穿在回忆里。</h1><p>一套搭配，一张卡片，一段只属于你的故事。</p></div><button className="primary" onClick={() => navigate('nebula')}><Icon name="plus" size={18} />新建穿搭</button></div><div className="is-archive"><div>{outfits.length ? <div className="memory-grid">{outfits.map(o => <button className="memory-card" key={o.id} onClick={() => openOutfit(o)}><MemoryPreview outfit={o} /><span className="memory-date">{o.story?.date || new Date(o.created_at).toLocaleDateString('zh-CN')} · {o.items.length} 件衣物</span><h3>{o.story?.title || '等你命名的一天'}</h3><p>{o.story?.content.slice(0, 75) || (o.story ? '故事还是空白，随时回来写几句。' : '卡片已删除，套装仍保留，可重新创建。')}</p></button>)}</div> : <div className="empty-state"><Icon name="book" size={42} /><h2>故事还未开始，衣橱已在等你</h2><p>在星云里确认一次搭配，就会自动留下穿搭和空白故事。</p></div>}</div><aside className="is-feature"><Icon name="book"/><h2>最近的记忆</h2>{outfits.length ? <button onClick={() => openOutfit(outfits[0])}>{outfits[0].items[0] && <img src={outfits[0].items[0].image_url} alt={outfits[0].items[0].name}/>}<strong>{outfits[0].story?.title || '等你命名的一天'}</strong></button> : <p>保存第一套穿搭后，可以在这里回看。</p>}</aside></div></>}
      </>)}
    </InteriorScene>}
    {toast && <div className="toast" role="status"><Icon name="check" size={18} />{toast}</div>}
    {upload && <UploadModal initial={uploadDraft} maxMB={health?.max_upload_mb || 8} onClose={() => { setUpload(false); void refresh(); }} onSaved={c => { setUpload(false); setToast(`「${c.name}」已加入衣橱`); void refresh(); }} />}
    {clothing && <ClothingDetail clothing={clothing} onClose={() => setClothing(null)} onChanged={() => void refresh()} onOutfit={openOutfit} onStartNebula={id => { setClothing(null); navigate('nebula', id); }} />}
    {outfit && (!outfitId || (page === 'memories' && outfitId === outfit.id)) && <OutfitDetail key={outfit.id} initial={outfit} maxTryonItems={health?.tryon_max_items} onClose={() => {
      setOutfit(null);
      if (page === 'memories' && outfitId) {
        history.replaceState(history.state, '', '#memories');
        setRoute(currentRoute());
      }
      void refresh();
    }} onChanged={() => void refresh()} />}
  </>;
}
