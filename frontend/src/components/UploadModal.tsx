import { FormEvent, useEffect, useRef, useState } from 'react';
import { api, errorText, json } from '../services/api';
import { categories, Category, Clothing, colorGroups, ColorGroup, Draft, fits, Fit, materials, Material, OccasionTag, occasionTags, Pattern, patterns, SeasonTag, seasonTags, StyleTag, styleTags } from '../types';
import { Icon } from './Icon';
import { Modal, Notice } from './Modal';

export function UploadModal({ initial, maxMB, onClose, onSaved }: { initial: Draft | null; maxMB: number; onClose: () => void; onSaved: (c: Clothing) => void }) {
  const [draft, setDraft] = useState<Draft | null>(initial);
  const [preview, setPreview] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState(initial?.suggestions.name || '');
  const [category, setCategory] = useState<Category>(initial?.suggestions.category || '其他');
  const [color, setColor] = useState(initial?.suggestions.color || '');
  const [material, setMaterial] = useState<Material | null>(initial?.suggestions.material ?? null);
  const [pattern, setPattern] = useState<Pattern | null>(initial?.suggestions.pattern ?? null);
  const [style, setStyle] = useState<StyleTag[] | null>(initial?.suggestions.style ?? null);
  const [season, setSeason] = useState<SeasonTag[] | null>(initial?.suggestions.season ?? null);
  const [occasion, setOccasion] = useState<OccasionTag[] | null>(initial?.suggestions.occasion ?? null);
  const [fit, setFit] = useState<Fit | null>(initial?.suggestions.fit ?? null);
  const [colorGroup, setColorGroup] = useState<ColorGroup | null>(initial?.suggestions.color_group ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const picker = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  useEffect(() => { if (!file) return; const url = URL.createObjectURL(file); setPreview(url); return () => URL.revokeObjectURL(url); }, [file]);

  async function recognize(next?: File) {
    if (next) {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(next.type)) { setError('仅支持 JPEG、PNG、WebP 图片'); return; }
      if (next.size > maxMB * 1024 * 1024) { setError(`图片不能超过 ${maxMB} MB`); return; }
      setFile(next); setDraft(null);
    }
    setBusy(true); setError('');
    try {
      const form = new FormData();
      if (next || file) form.append('file', next || file!); else if (draft) form.append('image_ref', draft.image_ref);
      const result = await api<Draft>('/clothes/recognitions', { method: 'POST', body: form });
      setDraft(result); setFile(null); setPreview('');
      setName(result.suggestions.name); setCategory(result.suggestions.category); setColor(result.suggestions.color);
      setMaterial(result.suggestions.material ?? null); setPattern(result.suggestions.pattern ?? null);
      setStyle(result.suggestions.style ?? null); setSeason(result.suggestions.season ?? null); setOccasion(result.suggestions.occasion ?? null);
      setFit(result.suggestions.fit ?? null); setColorGroup(result.suggestions.color_group ?? null);
    } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  }

  async function save(e: FormEvent) {
    e.preventDefault(); if (!draft || busy) return;
    setBusy(true); setError('');
    try { onSaved(await api<Clothing>('/clothes', json('POST', { image_ref: draft.image_ref, name, category, color, material, pattern, style, season, occasion, fit, color_group: colorGroup }))); }
    catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  }

  return <Modal title="把喜欢的衣物，放进衣橱" onClose={onClose}>
    <p className="muted">上传一张衣物照片，再为它填好小档案。</p>
    {error && <Notice>{error}</Notice>}
    <input ref={picker} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={e => { const f = e.target.files?.[0]; if (f) void recognize(f); e.target.value = ''; }} />
    <input ref={camera} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" hidden onChange={e => { const f = e.target.files?.[0]; if (f) void recognize(f); e.target.value = ''; }} />
    {draft || preview ? <div className="upload-preview"><img src={draft?.image_url || preview} alt="待确认衣物预览" /></div> : <button disabled={busy} className="upload-zone" onClick={() => picker.current?.click()}><Icon name="upload" size={32} /><strong>选择一张衣物照片</strong><span>JPEG、PNG、WebP · 最大 {maxMB} MB</span></button>}
    <div className="upload-actions"><button className="secondary" disabled={busy} onClick={() => picker.current?.click()}>{draft || preview ? '更换照片' : '选择文件'}</button><button className="secondary" disabled={busy} onClick={() => camera.current?.click()}><Icon name="camera" size={18} />拍照上传</button></div>
    {busy && <p className="loading" role="status">正在保存，请稍等…</p>}
    {file && !busy && <button className="secondary" onClick={() => void recognize(file)}>重试上传</button>}
    {draft && <><div className="mock-note"><span className="badge">模拟识别</span><p>{draft.error || '没有分析图片内容。以下为默认建议，请确认或手动修改。'}</p><button className="text-button" disabled={busy} onClick={() => void recognize()}>重试识别</button></div>
      <form onSubmit={save} className="form-stack"><label>衣物名称<input required maxLength={100} value={name} onChange={e => setName(e.target.value)} placeholder="例如：周末的白色衬衫" /></label>
        <div className="form-row"><label>类别<select aria-label="类别" value={category} onChange={e => setCategory(e.target.value as Category)}>{categories.map(c => <option key={c}>{c}</option>)}</select></label><label>颜色<input required maxLength={100} value={color} onChange={e => setColor(e.target.value)} placeholder="例如：奶白" /></label></div>
        <div className="form-row"><label>材质<select aria-label="材质" value={material ?? ''} onChange={e => setMaterial(e.target.value ? e.target.value as Material : null)}><option value="">未填写</option>{materials.map(value => <option key={value} value={value}>{value}</option>)}</select></label><label>图案<select aria-label="图案" value={pattern ?? ''} onChange={e => setPattern(e.target.value ? e.target.value as Pattern : null)}><option value="">未填写</option>{patterns.map(value => <option key={value} value={value}>{value}</option>)}</select></label></div>
        <div className="form-row"><label>版型<select aria-label="版型" value={fit ?? ''} onChange={e => setFit(e.target.value ? e.target.value as Fit : null)}><option value="">未填写</option>{fits.map(value => <option key={value} value={value}>{value}</option>)}</select></label><label>色系<select aria-label="色系" value={colorGroup ?? ''} onChange={e => setColorGroup(e.target.value ? e.target.value as ColorGroup : null)}><option value="">未填写</option>{colorGroups.map(value => <option key={value} value={value}>{value}</option>)}</select></label></div>
        <label>风格<div className="filters">{styleTags.map(value => <button type="button" key={value} className={style?.includes(value) ? 'active' : ''} onClick={() => setStyle(current => { const next = current ?? []; const updated = next.includes(value) ? next.filter(item => item !== value) : [...next, value]; return updated.length ? updated : null; })}>{value}</button>)}</div></label>
        <label>季节<div className="filters">{seasonTags.map(value => <button type="button" key={value} className={season?.includes(value) ? 'active' : ''} onClick={() => setSeason(current => { const next = current ?? []; const updated = next.includes(value) ? next.filter(item => item !== value) : [...next, value]; return updated.length ? updated : null; })}>{value}</button>)}</div></label>
        <label>场合<div className="filters">{occasionTags.map(value => <button type="button" key={value} className={occasion?.includes(value) ? 'active' : ''} onClick={() => setOccasion(current => { const next = current ?? []; const updated = next.includes(value) ? next.filter(item => item !== value) : [...next, value]; return updated.length ? updated : null; })}>{value}</button>)}</div></label>
        <button className="primary full" disabled={busy || !name.trim() || !color.trim()} type="submit"><Icon name="plus" size={18} />确认并加入衣橱</button></form></>}
    <p className="fine-print">照片保存在本机。未确认的上传可在衣橱「待确认照片」中继续编辑。</p>
  </Modal>;
}
