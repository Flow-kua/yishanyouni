import { useState } from 'react';
import { categories, Clothing } from '../types';
import { Icon } from '../components/Icon';
import { Assistant } from '../components/Assistant';

export function Nebula({ clothes, selected, setSelected, onConfirm, busy, onUpload, onDetail, style, setStyle }: { clothes: Clothing[]; selected: string[]; setSelected: (ids: string[]) => void; onConfirm: () => void; busy: boolean; onUpload: () => void; onDetail: (c: Clothing) => void; style: string; setStyle: (s: string) => void }) {
  const [category, setCategory] = useState('全部');
  const [assistant, setAssistant] = useState(true);
  const [replace, setReplace] = useState<number | null>(null);
  const chosen = selected.map(id => clothes.find(c => c.id === id)).filter((c): c is Clothing => !!c);
  function choose(c: Clothing) {
    if (replace !== null) { if (!selected.includes(c.id)) setSelected(selected.map((id, i) => i === replace ? c.id : id)); setReplace(null); }
    else setSelected(selected.includes(c.id) ? selected.filter(id => id !== c.id) : selected.length < 20 ? [...selected, c.id] : selected);
  }
  return <><div className="page-heading"><div><span className="eyebrow">穿搭星云</span><h1>让灵感，一件件发生。</h1><p>从任意一件喜欢的衣物开始，每一次选择都是新的可能。</p></div><button className="secondary" onClick={() => setAssistant(!assistant)}><Icon name="chat" size={18} />{assistant ? '收起助手' : '打开助手'}</button></div>
    <div className={`nebula-layout ${assistant ? '' : 'no-assistant'}`}><section className="nebula-main"><div className="selection-box"><div className="section-line"><h3>此刻的选择 <span className="count">{chosen.length}</span></h3><div className="button-group"><button className="text-button" disabled={!selected.length || busy} onClick={() => { setSelected(selected.slice(0, -1)); setReplace(null); }}><Icon name="back" size={16} />上一层</button><button className="text-button" disabled={!selected.length || busy} onClick={() => { setSelected([]); setReplace(null); }}>清空重选</button></div></div>
      {!chosen.length ? <div className="selection-empty"><Icon name="stars" size={26} /><p>点击下方衣物，点亮你的第一颗星。</p></div> : <div className="selected-items">{chosen.map((c, i) => <div key={c.id} className={`selected-item ${replace === i ? 'replacing' : ''}`}><img src={c.image_url} alt={c.name} /><div><small>第 {i + 1} 层</small><strong>{c.name}</strong><div><button className="text-button" onClick={() => setReplace(replace === i ? null : i)} disabled={busy}>{replace === i ? '取消替换' : '替换'}</button><button className="text-button" disabled={busy} onClick={() => { setSelected(selected.filter(id => id !== c.id)); setReplace(null); }}>移除</button></div></div></div>)}</div>}
      <div className="selection-footer"><label>穿搭风格（可选）<input maxLength={100} value={style} onChange={e => setStyle(e.target.value)} placeholder="例如：周末散步" /></label><button className="primary" disabled={!chosen.length || busy} onClick={onConfirm}><Icon name="check" size={18} />{busy ? '正在保存…' : '确认这套穿搭'}</button></div>
    </div>
    <div className="section-line"><h2>{replace !== null ? `为第 ${replace + 1} 层换一件衣物` : `第 ${chosen.length + 1} 层 · 发现下一件`}</h2><span className="muted">{clothes.length} 件可用衣物</span></div>
    <div className="filters">{['全部', ...categories].map(c => <button key={c} className={category === c ? 'active' : ''} onClick={() => setCategory(c)}>{c}</button>)}</div>
    {!clothes.length ? <div className="empty-state"><Icon name="hanger" size={40} /><h3>星云，从一件衣物开始</h3><p>先为衣橱添两件熟悉的衣物吧。</p><button className="primary" onClick={onUpload}>上传第一件衣物</button></div> : <div className="clothing-grid nebula-grid">{clothes.filter(c => category === '全部' || c.category === category).map(c => <article className={`clothing-card ${selected.includes(c.id) ? 'chosen' : ''}`} key={c.id}><button className="clothing-image" onClick={() => choose(c)} disabled={busy || (replace !== null && selected.includes(c.id))} aria-label={`${selected.includes(c.id) ? '移除' : '选择'}${c.name}`} aria-pressed={selected.includes(c.id)}><img src={c.image_url} alt={c.name} loading="lazy" /><span className="select-circle">{selected.includes(c.id) ? <Icon name="check" size={16} /> : <Icon name="plus" size={16} />}</span></button><div className="clothing-info"><h3>{c.name}</h3><p>{c.category} · {c.color}</p><button className="text-button" onClick={() => onDetail(c)}>查看历史与故事</button></div></article>)}</div>}
    {!!clothes.length && !clothes.some(c => category === '全部' || c.category === category) && <p className="empty-inline">这个类别还没有衣物，试试其他类别。</p>}
    </section>{assistant && <Assistant selected={selected} onApply={(ids, nextStyle) => { setSelected(ids.filter(id => clothes.some(c => c.id === id))); setStyle(nextStyle); setReplace(null); }} />}</div></>;
}
