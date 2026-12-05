import { FormEvent, useEffect, useState } from 'react';
import { api, errorText, json } from '../services/api';
import { categories, Category, Clothing, colorGroups, ColorGroup, fits, Fit, materials, Material, OccasionTag, occasionTags, Outfit, Pattern, patterns, SeasonTag, seasonTags, StyleTag, styleTags } from '../types';
import { Icon } from './Icon';
import { Modal, Notice } from './Modal';

export function ClothingDetail({ clothing, onClose, onChanged, onOutfit }: { clothing: Clothing; onClose: () => void; onChanged: () => void; onOutfit: (o: Outfit) => void }) {
  const [name, setName] = useState(clothing.name);
  const [category, setCategory] = useState<Category>(clothing.category);
  const [color, setColor] = useState(clothing.color);
  const [material, setMaterial] = useState<Material | null>(clothing.material ?? null);
  const [pattern, setPattern] = useState<Pattern | null>(clothing.pattern ?? null);
  const [style, setStyle] = useState<StyleTag[] | null>(clothing.style ?? null);
  const [season, setSeason] = useState<SeasonTag[] | null>(clothing.season ?? null);
  const [occasion, setOccasion] = useState<OccasionTag[] | null>(clothing.occasion ?? null);
  const [fit, setFit] = useState<Fit | null>(clothing.fit ?? null);
  const [colorGroup, setColorGroup] = useState<ColorGroup | null>(clothing.color_group ?? null);
  const [related, setRelated] = useState<Outfit[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  async function load() { try { setError(''); setRelated(await api<Outfit[]>(`/clothes/${clothing.id}/outfits`)); setLoaded(true); } catch (e) { setError(errorText(e)); } }
  useEffect(() => { void load(); }, [clothing.id]);
  async function save(e: FormEvent) { e.preventDefault(); setBusy(true); try { await api(`/clothes/${clothing.id}`, json('PATCH', { name, category, color, material, pattern, style, season, occasion, fit, color_group: colorGroup })); onChanged(); onClose(); } catch (e) { setError(errorText(e)); } finally { setBusy(false); } }
  async function remove() {
    if (!window.confirm(`将「${clothing.name}」移出衣橱？历史穿搭和故事仍保留。`)) return;
    setBusy(true); try { await api(`/clothes/${clothing.id}`, json('DELETE')); onChanged(); onClose(); } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  }
  return <Modal title="衣物的小档案" onClose={onClose}>
    {error && <Notice retry={() => void load()}>{error}</Notice>}
    <div className="upload-preview"><img src={clothing.image_url} alt={clothing.name} /></div>
    <form onSubmit={save} className="form-stack"><label>衣物名称<input required maxLength={100} value={name} onChange={e => setName(e.target.value)} /></label><div className="form-row"><label>类别<select aria-label="类别" value={category} onChange={e => setCategory(e.target.value as Category)}>{categories.map(c => <option key={c}>{c}</option>)}</select></label><label>颜色<input required maxLength={100} value={color} onChange={e => setColor(e.target.value)} /></label></div>
      <div className="form-row"><label>材质<select aria-label="材质" value={material ?? ''} onChange={e => setMaterial(e.target.value ? e.target.value as Material : null)}><option value="">未填写</option>{materials.map(value => <option key={value} value={value}>{value}</option>)}</select></label><label>图案<select aria-label="图案" value={pattern ?? ''} onChange={e => setPattern(e.target.value ? e.target.value as Pattern : null)}><option value="">未填写</option>{patterns.map(value => <option key={value} value={value}>{value}</option>)}</select></label></div>
      <div className="form-row"><label>版型<select aria-label="版型" value={fit ?? ''} onChange={e => setFit(e.target.value ? e.target.value as Fit : null)}><option value="">未填写</option>{fits.map(value => <option key={value} value={value}>{value}</option>)}</select></label><label>色系<select aria-label="色系" value={colorGroup ?? ''} onChange={e => setColorGroup(e.target.value ? e.target.value as ColorGroup : null)}><option value="">未填写</option>{colorGroups.map(value => <option key={value} value={value}>{value}</option>)}</select></label></div>
      <label>风格<div className="filters">{styleTags.map(value => <button type="button" key={value} className={style?.includes(value) ? 'active' : ''} onClick={() => setStyle(current => { const next = current ?? []; const updated = next.includes(value) ? next.filter(item => item !== value) : [...next, value]; return updated.length ? updated : null; })}>{value}</button>)}</div></label>
      <label>季节<div className="filters">{seasonTags.map(value => <button type="button" key={value} className={season?.includes(value) ? 'active' : ''} onClick={() => setSeason(current => { const next = current ?? []; const updated = next.includes(value) ? next.filter(item => item !== value) : [...next, value]; return updated.length ? updated : null; })}>{value}</button>)}</div></label>
      <label>场合<div className="filters">{occasionTags.map(value => <button type="button" key={value} className={occasion?.includes(value) ? 'active' : ''} onClick={() => setOccasion(current => { const next = current ?? []; const updated = next.includes(value) ? next.filter(item => item !== value) : [...next, value]; return updated.length ? updated : null; })}>{value}</button>)}</div></label>
      <button className="primary" disabled={busy || !name.trim() || !color.trim()}>保存属性</button></form>
    <div className="section-line"><h3>它参与过的穿搭</h3><span>{related.length} 套</span></div>
    {!loaded ? <p className="muted">正在读取关联记录…</p> : related.length === 0 ? <p className="muted">还没有故事，从这件衣物开始一次新搭配吧。</p> : <div className="related-list">{related.map(o => <button key={o.id} className="related-card" onClick={() => onOutfit(o)}><span>{o.story?.title || '未命名的穿搭'}</span><small>{o.story?.content ? o.story.content.slice(0, 60) : '故事还没写，记忆已经留下。'}</small></button>)}</div>}
    <button className="danger text-button" disabled={busy} onClick={() => void remove()}><Icon name="trash" size={16} />移出衣橱</button>
  </Modal>;
}
