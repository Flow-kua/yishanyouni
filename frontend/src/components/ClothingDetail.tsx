import { FormEvent, useEffect, useState } from 'react';
import { api, errorText, json, usesDeviceWardrobe } from '../services/api';
import { categories, Category, Clothing, Outfit, Attrs } from '../types';
import { AttributeFields, attrsFrom } from './AttributeFields';
import { Icon } from './Icon';
import { Modal, Notice } from './Modal';
import { PublishAction } from './PublishAction';

export function ClothingDetail({ clothing, onClose, onChanged, onOutfit, onStartNebula }: { clothing: Clothing; onClose: () => void; onChanged: () => void; onOutfit: (o: Outfit) => void; onStartNebula: (id: string) => void }) {
  const [name, setName] = useState(clothing.name);
  const [category, setCategory] = useState<Category>(clothing.category);
  const [color, setColor] = useState(clothing.color);
  const [attrs, setAttrs] = useState<Attrs>(attrsFrom(clothing));
  const [related, setRelated] = useState<Outfit[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  async function load() { try { setError(''); setRelated(await api<Outfit[]>(`/clothes/${clothing.id}/outfits`)); setLoaded(true); } catch (e) { setError(errorText(e)); } }
  useEffect(() => { void load(); }, [clothing.id]);
  async function save(e: FormEvent) { e.preventDefault(); setBusy(true); try { await api(`/clothes/${clothing.id}`, json('PATCH', { name, category, color, ...attrs })); onChanged(); onClose(); } catch (e) { setError(errorText(e)); } finally { setBusy(false); } }
  async function remove() {
    if (!window.confirm(`将「${clothing.name}」移出衣橱？历史穿搭和故事仍保留。`)) return;
    setBusy(true); try { await api(`/clothes/${clothing.id}`, json('DELETE')); onChanged(); onClose(); } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  }
  return <Modal title="衣物的小档案" onClose={onClose}>
    {error && <Notice retry={() => void load()}>{error}</Notice>}
    <div className="upload-preview"><img src={clothing.image_url} alt={clothing.name} /></div>
    <button type="button" className="secondary full" disabled={busy} onClick={() => onStartNebula(clothing.id)}><Icon name="stars" size={18} />以这件衣物进入星云</button>
    <form onSubmit={save} className="form-stack"><label>衣物名称<input required maxLength={100} value={name} onChange={e => setName(e.target.value)} /></label><div className="form-row"><label>类别<select aria-label="类别" value={category} onChange={e => setCategory(e.target.value as Category)}>{categories.map(c => <option key={c}>{c}</option>)}</select></label><label>颜色<input required maxLength={100} value={color} onChange={e => setColor(e.target.value)} /></label></div><AttributeFields value={attrs} onChange={p => setAttrs(a => ({ ...a, ...p }))} category={category} /><button className="primary" disabled={busy || !name.trim() || !color.trim()}>保存属性</button></form>
    <div className="section-line"><h3>它参与过的穿搭</h3><span>{related.length} 套</span></div>
    {!loaded ? <p className="muted">正在读取关联记录…</p> : related.length === 0 ? <p className="muted">还没有故事，从这件衣物开始一次新搭配吧。</p> : <div className="related-list">{related.map(o => <button key={o.id} className="related-card" onClick={() => onOutfit(o)}><span>{o.story?.title || '未命名的穿搭'}</span><small>{o.story?.content ? o.story.content.slice(0, 60) : '故事还没写，记忆已经留下。'}</small></button>)}</div>}
    {usesDeviceWardrobe && <PublishAction kind="clothing" item={clothing} />}
    <button className="danger text-button" disabled={busy} onClick={() => void remove()}><Icon name="trash" size={16} />移出衣橱</button>
  </Modal>;
}
