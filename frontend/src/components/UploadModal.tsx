import { FormEvent, useEffect, useRef, useState } from 'react';
import { api, errorText, json, usesDeviceWardrobe } from '../services/api';
import { categories, Category, Clothing, Draft, Attrs } from '../types';
import { AttributeFields, attrsFrom } from './AttributeFields';
import { Icon } from './Icon';
import { Modal, Notice } from './Modal';

export function UploadModal({ initial, maxMB, onClose, onSaved }: { initial: Draft | null; maxMB: number; onClose: () => void; onSaved: (c: Clothing) => void }) {
  const [draft, setDraft] = useState<Draft | null>(initial);
  const [preview, setPreview] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState(initial?.suggestions.name || '');
  const [category, setCategory] = useState<Category>(initial?.suggestions.category || '其他');
  const [color, setColor] = useState(initial?.suggestions.color || '');
  const [attrs, setAttrs] = useState<Attrs>(attrsFrom(initial?.suggestions));
  const [pending, setPending] = useState<'recognizing' | 'saving' | null>(null);
  const busy = pending !== null;
  const [error, setError] = useState('');
  const picker = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  useEffect(() => { if (!file) return; const url = URL.createObjectURL(file); setPreview(url); return () => URL.revokeObjectURL(url); }, [file]);

  async function recognize(next?: File) {
    if (busy || (!next && !file && !draft)) return;
    if (next) {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(next.type)) { setError('仅支持 JPEG、PNG、WebP 图片'); return; }
      if (next.size > maxMB * 1024 * 1024) { setError(`图片不能超过 ${maxMB} MB`); return; }
      setFile(next); setDraft(null);
      setName(''); setCategory('其他'); setColor(''); setAttrs(attrsFrom());
    }
    setPending('recognizing'); setError('');
    try {
      const form = new FormData();
      if (next || file) form.append('file', next || file!); else if (draft) form.append('image_ref', draft.image_ref);
      const result = await api<Draft>('/clothes/recognitions', { method: 'POST', body: form }, 45000);
      setDraft(result); setFile(null); setPreview('');
      if (result.status === 'succeeded' || result.provider === 'local') {
        setName(result.suggestions.name); setCategory(result.suggestions.category); setColor(result.suggestions.color); setAttrs(attrsFrom(result.suggestions));
      }
    } catch (e) { setError(errorText(e)); } finally { setPending(null); }
  }

  async function save(e: FormEvent) {
    e.preventDefault(); if (!draft || busy) return;
    setPending('saving'); setError('');
    try { onSaved(await api<Clothing>('/clothes', json('POST', { image_ref: draft.image_ref, name, category, color, ...attrs }))); }
    catch (e) { setError(errorText(e)); } finally { setPending(null); }
  }

  return <Modal title="把喜欢的衣物，放进衣橱" onClose={onClose}>
    <p className="muted">{usesDeviceWardrobe ? '选择照片并填写衣物信息，照片保存在此浏览器。' : '选择一张衣物照片，自动识别并填写衣物信息。'}</p>
    {error && <Notice>{error}</Notice>}
    <input ref={picker} type="file" accept="image/jpeg,image/png,image/webp" hidden style={{ display: 'none' }} onChange={e => { const f = e.target.files?.[0]; if (f) void recognize(f); e.target.value = ''; }} />
    <input ref={camera} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" hidden style={{ display: 'none' }} onChange={e => { const f = e.target.files?.[0]; if (f) void recognize(f); e.target.value = ''; }} />
    {draft || preview ? <div className="upload-preview"><img src={draft?.image_url || preview} alt="待确认衣物预览" /></div> : <button disabled={busy} className="upload-zone" onClick={() => picker.current?.click()}><Icon name="upload" size={32} /><strong>选择一张衣物照片</strong><span>JPEG、PNG、WebP · 最大 {maxMB} MB</span></button>}
    <div className="upload-actions"><button className="secondary" disabled={busy} onClick={() => picker.current?.click()}>{draft || preview ? '更换照片' : '选择文件'}</button><button className="secondary" disabled={busy} onClick={() => camera.current?.click()}><Icon name="camera" size={18} />拍照上传</button></div>
    {pending && <p className="loading" role="status">{pending === 'recognizing' && !usesDeviceWardrobe ? '正在识别衣物并填写信息…' : '正在保存，请稍等…'}</p>}
    {file && !busy && <button className="secondary" onClick={() => void recognize(file)}>{usesDeviceWardrobe ? '重试读取' : '重试上传'}</button>}
    {draft && <>{draft.provider !== 'local' && <div className="mock-note"><span className="badge">{draft.is_mock ? '模拟识别' : draft.provider === 'qwen' ? '千问识别' : 'AI 识别'}</span><p>{draft.error || draft.suggestions.notice || '请核对识别建议，可手动修改。'}</p><button className="text-button" disabled={busy} onClick={() => void recognize()}>重试识别</button></div>}
      <form onSubmit={save} className="form-stack"><label>衣物名称<input required maxLength={100} value={name} onChange={e => setName(e.target.value)} placeholder="例如：周末的白色衬衫" /></label>
        <div className="form-row"><label>类别<select aria-label="类别" value={category} onChange={e => setCategory(e.target.value as Category)}>{categories.map(c => <option key={c}>{c}</option>)}</select></label><label>颜色<input required maxLength={100} value={color} onChange={e => setColor(e.target.value)} placeholder="例如：奶白" /></label></div>
        <AttributeFields value={attrs} onChange={p => setAttrs(a => ({ ...a, ...p }))} category={category} />
        <button className="primary full" disabled={busy || !name.trim() || !color.trim()} type="submit"><Icon name="plus" size={18} />确认并加入衣橱</button></form></>}
    <p className="fine-print">照片保存在本机。未确认的上传可在衣橱「待确认照片」中继续编辑。</p>
  </Modal>;
}
