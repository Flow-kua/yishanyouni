import { FormEvent, useEffect, useRef, useState } from 'react';
import { api, errorText, json } from '../services/api';
import { Outfit, Story, TryOnTask } from '../types';
import { Icon } from './Icon';
import { Modal, Notice } from './Modal';

const taskLabels = { pending: '等待生成', processing: '正在生成试衣效果', succeeded: '试衣效果已生成', failed: '试衣未完成' };
type StoryGeneration = { id: string; status: 'pending' | 'processing' | 'succeeded' | 'failed'; error: string | null };

export function OutfitDetail({ initial, onClose, onChanged }: { initial: Outfit; onClose: () => void; onChanged: () => void }) {
  const [outfit, setOutfit] = useState(initial);
  const [title, setTitle] = useState(initial.story?.title || '');
  const [content, setContent] = useState(initial.story?.content || '');
  const [date, setDate] = useState(initial.story?.date || initial.created_at.slice(0, 10));
  const [busy, setBusy] = useState(false);
  const [generating, setGenerating] = useState(false);
  const generationId = useRef<string | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const task = outfit.tryon_task;
  const storyIsBlank = outfit.story && !outfit.story.title && !outfit.story.content && !outfit.story.card_image_ref;

  // 套装先显示，随后父级才创建试衣任务；接住异步返回的任务，保留用户正在写的故事。
  useEffect(() => {
    if (initial.tryon_task) setOutfit(current => ({ ...current, tryon_task: initial.tryon_task }));
  }, [initial.tryon_task?.id]);

  async function refresh() { try { setError(''); setOutfit(await api<Outfit>(`/outfits/${outfit.id}`)); } catch (e) { setError(errorText(e)); } }
  useEffect(() => {
    if (!task || !['pending', 'processing'].includes(task.status)) return;
    let stopped = false;
    const timer = window.setInterval(() => { void api<Outfit>(`/outfits/${outfit.id}`).then(o => { if (!stopped) setOutfit(o); }).catch(e => { if (!stopped) setError(errorText(e)); }); }, 1200);
    return () => { stopped = true; window.clearInterval(timer); };
  }, [outfit.id, task?.status]);
  useEffect(() => { void refresh(); }, []);
  useEffect(() => { generationId.current = null; }, [outfit.story?.id]);

  async function tryon() { setBusy(true); setError(''); try { const result = await api<TryOnTask>('/tryon/tasks', json('POST', { outfit_id: outfit.id })); setOutfit(o => ({ ...o, tryon_task: result })); onChanged(); } catch (e) { setError(errorText(e)); } finally { setBusy(false); } }
  async function save(e: FormEvent) { e.preventDefault(); if (!outfit.story) return; setBusy(true); setError(''); try { const story = await api<Story>(`/stories/${outfit.story.id}`, json('PATCH', { title, content, date })); setOutfit(o => ({ ...o, story })); setNotice('故事已保存，可以放心关闭。'); onChanged(); } catch (e) { setError(errorText(e)); } finally { setBusy(false); } }
  async function createStory() { setBusy(true); setError(''); try { const story = await api<Story>('/stories', json('POST', { outfit_id: outfit.id })); setOutfit(o => ({ ...o, story })); setTitle(''); setContent(''); setDate(story.date); setNotice(''); onChanged(); } catch (e) { setError(errorText(e)); } finally { setBusy(false); } }
  async function generateStory() {
    if (!storyIsBlank || !outfit.story || busy) return;
    const storyPath = `/stories/${outfit.story.id}`;
    setBusy(true);
    setGenerating(true);
    setError('');
    setNotice('');
    try {
      let generation = generationId.current
        ? await api<StoryGeneration>(`/story-generations/${generationId.current}`)
        : await api<StoryGeneration>(`${storyPath}/generations`, json('POST', {}));
      generationId.current = generation.id;
      const deadline = Date.now() + 60000;
      while (generation.status === 'pending' || generation.status === 'processing') {
        if (Date.now() >= deadline) throw new Error('故事仍在生成，可以稍后重试查看进度。');
        await new Promise(resolve => window.setTimeout(resolve, 1000));
        generation = await api<StoryGeneration>(`/story-generations/${generation.id}`);
      }
      if (generation.status === 'failed') {
        generationId.current = null;
        throw new Error(generation.error || '故事生成失败，请重试。');
      }
      const saved = await api<Story>(`${storyPath}/adopt`, json('POST', { generation_id: generation.id }));
      generationId.current = null;
      setOutfit(current => ({ ...current, story: saved }));
      setTitle(saved.title);
      setContent(saved.content);
      setDate(saved.date);
      setNotice('故事卡片已生成并保存。');
      onChanged();
    } catch (e) { setError(errorText(e)); }
    finally { setGenerating(false); setBusy(false); }
  }
  async function deleteStory() { if (!outfit.story || !window.confirm('删除这张故事卡片？文字将被删除，穿搭套装仍保留。')) return; setBusy(true); setError(''); try { await api(`/stories/${outfit.story.id}`, json('DELETE')); setOutfit(o => ({ ...o, story: null })); onChanged(); } catch (e) { setError(errorText(e)); } finally { setBusy(false); } }
  const close = () => { const s = outfit.story; if (s && (s.title !== title || s.content !== content || s.date !== date) && !window.confirm('故事还没有保存，确定关闭？')) return; onClose(); };
  return <Modal title="每一次穿搭，都有一段故事" onClose={close} wide>
    {error && <Notice retry={() => void refresh()}>{error}</Notice>}
    <div className="outfit-detail"><div><div className="outfit-preview">
      {task?.result_url && task.status === 'succeeded' ? <img src={task.result_url} alt={task.is_mock ? '模拟衣物拼图' : '试衣效果'} /> : <div className="collage">{outfit.items.map(c => <img key={c.clothing_id} src={c.image_url} alt={c.name} />)}</div>}
      {task?.is_mock && <span className="badge">模拟试衣</span>}
    </div>
      <p className="muted">{task ? taskLabels[task.status] : '还没有创建试衣任务'}</p>{task?.error && <p className="error-text">{task.error}</p>}
      <button className="secondary" disabled={busy || task?.status === 'pending' || task?.status === 'processing'} onClick={() => void tryon()}><Icon name="refresh" size={16} />{task?.status === 'failed' ? '重试试衣' : task ? '重新生成试衣效果' : '发起试衣'}</button>
      <h3>这次穿了什么</h3><div className="item-tags">{outfit.items.map(c => <span key={c.clothing_id}>{c.name}{c.deleted_at && <small> · 已移出衣橱</small>}</span>)}</div>
    </div><div>
      {outfit.story?.card_image_ref && <img className="saved-story-card" src={`/api/media/${encodeURIComponent(outfit.story.card_image_ref)}`} alt="故事卡片图" />}
      {outfit.story ? <form onSubmit={save} className="form-stack">
        <label>故事标题<input disabled={generating} maxLength={120} value={title} onChange={e => { setTitle(e.target.value); setNotice(''); }} placeholder="为这一天取个名字，也可以留空" /></label>
        <label>记忆日期<input disabled={generating} required type="date" value={date} onChange={e => { setDate(e.target.value); setNotice(''); }} /></label>
        <label>想留下的故事<textarea disabled={generating} rows={7} maxLength={10000} value={content} onChange={e => { setContent(e.target.value); setNotice(''); }} placeholder="天气、遇见的人，或只是今天的好心情……" /></label>
        <p className="fine-print">只属于你的本地记录 · {content.length}/10000</p>
        {notice && <p className="success-text" role="status">{notice}</p>}
        {storyIsBlank && <button className="secondary" type="button" disabled={busy || Boolean(title || content || date !== outfit.story.date)} onClick={() => void generateStory()}>{generating ? '正在生成故事…' : '生成故事'}</button>}
        <button className="primary" disabled={busy}>保存故事</button>
        <button className="text-button danger" type="button" disabled={busy} onClick={() => void deleteStory()}>删除故事卡片</button>
      </form> : <div className="empty-state"><Icon name="book" size={36} /><h3>穿搭还在，故事可以重新开始</h3><p>为这套搭配创建一张新的空白卡片。</p><button className="primary" disabled={busy} onClick={() => void createStory()}>创建故事卡片</button></div>}</div></div>
  </Modal>;
}
