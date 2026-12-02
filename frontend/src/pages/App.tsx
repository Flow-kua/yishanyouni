import { useCallback, useEffect, useRef, useState } from 'react';
import { api, errorText, json } from '../services/api';
import { categories, Clothing, Draft, Health, Outfit, Page } from '../types';
import { Icon } from '../components/Icon';
import { Notice } from '../components/Modal';
import { UploadModal } from '../components/UploadModal';
import { ClothingDetail } from '../components/ClothingDetail';
import { OutfitDetail } from '../components/OutfitDetail';
import { Home } from './Home';
import { Nebula } from './Nebula';

const navigation: { id: Page; label: string; icon: string }[] = [{ id: 'home', label: '首页', icon: 'home' }, { id: 'wardrobe', label: '我的衣橱', icon: 'hanger' }, { id: 'nebula', label: '穿搭星云', icon: 'stars' }, { id: 'memories', label: '穿搭记忆', icon: 'book' }, { id: 'liukanshan', label: '刘看山', icon: 'mountain' }, { id: 'community', label: '穿搭社区', icon: 'community' }];
function currentPage(): Page { const hash = location.hash.slice(1); return navigation.some(n => n.id === hash) ? hash as Page : 'home'; }
function initialSelection(): string[] { try { const ids = JSON.parse(sessionStorage.getItem('yishan-selected') || '[]'); return Array.isArray(ids) ? [...new Set(ids.filter(x => typeof x === 'string'))] as string[] : []; } catch { return []; } }
function pendingSubmission(): { payload: string; key: string } | null { try { const saved = JSON.parse(sessionStorage.getItem('yishan-outfit-submit') || 'null'); return saved && typeof saved.payload === 'string' && typeof saved.key === 'string' ? saved : null; } catch { return null; } }

export function App() {
  const [page, setPage] = useState<Page>(currentPage);
  const [clothes, setClothes] = useState<Clothing[]>([]);
  const [outfits, setOutfits] = useState<Outfit[]>([]);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [selected, setSelectedState] = useState<string[]>(initialSelection);
  const [style, setStyle] = useState('');
  const [category, setCategory] = useState('全部');
  const [health, setHealth] = useState<Health | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [upload, setUpload] = useState(false);
  const [uploadDraft, setUploadDraft] = useState<Draft | null>(null);
  const [clothing, setClothing] = useState<Clothing | null>(null);
  const [outfit, setOutfit] = useState<Outfit | null>(null);
  const [saving, setSaving] = useState(false);
  const lock = useRef(false);
  const submitKey = useRef<{ payload: string; key: string } | null>(pendingSubmission());

  const refresh = useCallback(async () => {
    setError('');
    try {
      const [nextClothes, nextOutfits, nextDrafts, nextHealth] = await Promise.all([api<Clothing[]>('/clothes'), api<Outfit[]>('/outfits'), api<Draft[]>('/clothes/drafts'), api<Health>('/health')]);
      setClothes(nextClothes); setOutfits(nextOutfits); setDrafts(nextDrafts); setHealth(nextHealth);
      setSelectedState(previous => { const valid = previous.filter(id => nextClothes.some(c => c.id === id)); sessionStorage.setItem('yishan-selected', JSON.stringify(valid)); return valid; });
    } catch (e) { setError(errorText(e)); } finally { setLoading(false); }
  }, []);
  useEffect(() => { void refresh(); const hash = () => setPage(currentPage()); window.addEventListener('hashchange', hash); return () => window.removeEventListener('hashchange', hash); }, [refresh]);
  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(''), 4500); return () => clearTimeout(timer); }, [toast]);
  function navigate(p: Page) { setPage(p); location.hash = p; window.scrollTo({ top: 0 }); }
  function setSelected(ids: string[]) { setSelectedState(ids); sessionStorage.setItem('yishan-selected', JSON.stringify(ids)); }
  function openUpload(draft: Draft | null = null) { setUploadDraft(draft); setUpload(true); }
  function openOutfit(o: Outfit) { setClothing(null); setOutfit(o); }
  async function confirmOutfit() {
    if (lock.current || !selected.length) return;
    lock.current = true; setSaving(true); setError('');
    try {
      const payload = JSON.stringify({ clothing_ids: selected, style });
      // 网络响应丢失后，重试沿用同一键；选择或风格改变才产生新键。
      if (submitKey.current?.payload !== payload) submitKey.current = { payload, key: crypto.randomUUID() };
      sessionStorage.setItem('yishan-outfit-submit', JSON.stringify(submitKey.current));
      const saved = await api<Outfit>('/outfits', { ...json('POST', JSON.parse(payload)), headers: { 'Idempotency-Key': submitKey.current!.key } });
      setOutfit(saved); navigate('memories'); setToast('穿搭与空白故事已保存');
      try { const task = await api<Outfit['tryon_task']>('/tryon/tasks', json('POST', { outfit_id: saved.id })); setOutfit(current => current?.id === saved.id ? { ...current, tryon_task: task } : current); }
      catch (e) { setToast(`套装已保存；${errorText(e)}。可在详情中重试模拟试衣。`); }
      setSelected([]); setStyle(''); submitKey.current = null; sessionStorage.removeItem('yishan-outfit-submit'); void refresh();
    } catch (e) { setError(errorText(e)); } finally { lock.current = false; setSaving(false); }
  }
  const filtered = clothes.filter(c => category === '全部' || c.category === category);

  return <div className="app-shell"><a className="skip-link" href="#main-content" onClick={e => { e.preventDefault(); document.getElementById("main-content")?.focus(); }}>跳到主要内容</a><aside className="sidebar"><button className="brand" onClick={() => navigate('home')}><span className="brand-symbol"><Icon name="hanger" size={26} /></span><span>衣衫有你<small>WEAR YOUR STORY</small></span></button><p className="nav-caption">你的穿搭小世界</p><nav aria-label="主导航">{navigation.map(n => <button key={n.id} className={`nav-item ${page === n.id ? 'active' : ''}`} onClick={() => navigate(n.id)} aria-current={page === n.id ? 'page' : undefined}><Icon name={n.icon} size={21} /><span>{n.label}</span>{n.id === 'community' && <small>即将</small>}</button>)}</nav><div className="sidebar-bottom"><div className="sidebar-thought"><Icon name="heart" size={20} /><p>不必拥有很多，<br />也能穿出自己的故事。</p></div><div className="demo-person"><span>我</span><div><strong>本地演示衣橱</strong><small>记录只保存在这台电脑</small></div></div></div></aside>
    <div className="workspace"><header className="topbar"><span>{navigation.find(n => n.id === page)?.label}</span><div><span className="local-chip">单用户本地演示</span><span className="avatar" aria-label="本地演示身份">我</span></div></header><main id="main-content" className="main-content" tabIndex={-1}>
      {error && <Notice retry={() => void refresh()}>{error}</Notice>}
      {loading ? <div className="empty-state" role="status"><Icon name="hanger" size={36} /><h2>正在打开你的衣橱…</h2></div> : <>
      {page === 'home' && <Home count={clothes.length} outfits={outfits} onNavigate={navigate} onUpload={() => openUpload()} onOutfit={openOutfit} />}
      {page === 'wardrobe' && <><div className="page-heading"><div><span className="eyebrow">我的衣橱</span><h1>熟悉的衣物，新的喜欢。</h1><p>这里收着你的日常，也藏着下一次搭配的灵感。</p></div><button className="primary" onClick={() => openUpload()}><Icon name="plus" size={18} />上传衣物</button></div><div className="section-line"><div className="filters">{['全部', ...categories].map(c => <button key={c} className={category === c ? 'active' : ''} onClick={() => setCategory(c)}>{c}</button>)}</div><span className="muted">共 {clothes.length} 件</span></div>
        {!!drafts.length && <div className="draft-list"><strong>待确认照片 · {drafts.length}</strong><p>上次上传的照片还在，确认属性就能加入衣橱。</p><div>{drafts.map((d, i) => <button key={d.image_ref} onClick={() => openUpload(d)} aria-label={`继续确认第 ${i + 1} 张照片`}><img src={d.image_url} alt="待确认衣物" /><span>继续确认</span></button>)}</div></div>}
        {filtered.length ? <div className="clothing-grid">{filtered.map(c => <article key={c.id} className="clothing-card"><button className="clothing-image" onClick={() => setClothing(c)} aria-label={`查看${c.name}`}><img src={c.image_url} alt={c.name} loading="lazy" /></button><div className="clothing-info"><h3>{c.name}</h3><p>{c.category} · {c.color}</p></div></article>)}<button className="add-clothing" onClick={() => openUpload()}><Icon name="plus" size={30} /><span>再添一件喜欢</span></button></div> : <div className="empty-state"><div className="feature-icon lavender"><Icon name="hanger" size={36} /></div><h2>{clothes.length ? '这个分类，等你来填满' : '让第一件衣物，住进这里'}</h2><p>上传照片、确认属性，开始整理自己的数字衣橱。</p><button className="primary" onClick={() => openUpload()}>上传衣物</button><small>支持 JPEG、PNG、WebP · 最大 {health?.max_upload_mb || 8} MB</small></div>}</>}
      {page === 'nebula' && <Nebula clothes={clothes} selected={selected} setSelected={setSelected} onConfirm={() => void confirmOutfit()} busy={saving} onUpload={() => openUpload()} onDetail={setClothing} style={style} setStyle={setStyle} />}
      {page === 'memories' && <><div className="page-heading"><div><span className="eyebrow">穿搭记忆</span><h1>把那一天，穿在回忆里。</h1><p>一套搭配，一张卡片，一段只属于你的故事。</p></div><button className="primary" onClick={() => navigate('nebula')}><Icon name="plus" size={18} />新建穿搭</button></div>{outfits.length ? <div className="memory-grid">{outfits.map(o => <button className="memory-card" key={o.id} onClick={() => openOutfit(o)}><div className="mini-collage">{o.items.slice(0, 3).map(c => <img key={c.clothing_id} src={c.image_url} alt={c.name} />)}<span className="badge">Mock 预览</span></div><span className="memory-date">{o.story?.date || new Date(o.created_at).toLocaleDateString('zh-CN')} · {o.items.length} 件衣物</span><h3>{o.story?.title || '等你命名的一天'}</h3><p>{o.story?.content.slice(0, 75) || (o.story ? '故事还是空白，随时回来写几句。' : '卡片已删除，套装仍保留，可重新创建。')}</p></button>)}</div> : <div className="empty-state"><Icon name="book" size={42} /><h2>故事还未开始，衣橱已在等你</h2><p>在星云里确认一次搭配，就会自动留下穿搭和空白故事。</p><button className="primary" onClick={() => navigate('nebula')}>开始第一套搭配</button></div>}</>}
      {(page === 'liukanshan' || page === 'community') && <div className="placeholder-page"><div className={`placeholder-art ${page}`}><Icon name={page === 'liukanshan' ? 'mountain' : 'community'} size={90} /></div><span className="eyebrow">{page === 'liukanshan' ? '刘看山' : '穿搭社区'}</span><h1>{page === 'liukanshan' ? '一个新的伙伴，正在路上。' : '让喜欢，在这里相遇。'}</h1><p>{page === 'liukanshan' ? '刘看山形象待授权 / 接入。当前为中性占位图，尚未使用知乎形象素材。' : '穿搭社区建设中，发布、评论、点赞暂未开放。'}</p>{page === 'liukanshan' && <p className="fine-print">当前未与知乎建立合作或授权关系。</p>}<button className="secondary" onClick={() => navigate('home')}>返回首页</button></div>}
      </>}
    </main><footer className="app-footer"><span>衣衫有你 · 让穿搭有故事</span><span>衣物与故事真实保存 · AI 能力为 Mock 演示</span></footer></div>
    {toast && <div className="toast" role="status"><Icon name="check" size={18} />{toast}</div>}
    {upload && <UploadModal initial={uploadDraft} maxMB={health?.max_upload_mb || 8} onClose={() => { setUpload(false); void refresh(); }} onSaved={c => { setUpload(false); setToast(`「${c.name}」已加入衣橱`); void refresh(); }} />}
    {clothing && <ClothingDetail clothing={clothing} onClose={() => setClothing(null)} onChanged={() => void refresh()} onOutfit={openOutfit} />}
    {outfit && <OutfitDetail key={outfit.id} initial={outfit} onClose={() => { setOutfit(null); void refresh(); }} onChanged={() => void refresh()} />}
  </div>;
}
