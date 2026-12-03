import { FormEvent, useEffect, useState } from 'react';
import { api, errorText, json } from '../services/api';
import { Outfit, Story, TryOnTask } from '../types';
import { Icon } from './Icon';
import { Modal, Notice } from './Modal';

export const taskLabels = { pending: '等待生成', processing: '正在制作衣物拼图', succeeded: '模拟拼图已完成', failed: '模拟试衣未完成' };

export function OutfitDetail({ initial, onClose, onChanged }: { initial: Outfit; onClose: () => void; onChanged: () => void }) {
  const [outfit, setOutfit] = useState(initial);
  const [title, setTitle] = useState(initial.story?.title || '');
  const [content, setContent] = useState(initial.story?.content || '');
  const [date, setDate] = useState(initial.story?.date || initial.created_at.slice(0, 10));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const task = outfit.tryon_task;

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

  async function tryon() { setBusy(true); setError(''); try { const result = await api<TryOnTask>('/tryon/tasks', json('POST', { outfit_id: outfit.id })); setOutfit(o => ({ ...o, tryon_task: result })); onChanged(); } catch (e) { setError(errorText(e)); } finally { setBusy(false); } }
  async function save(e: FormEvent) { e.preventDefault(); if (!outfit.story) return; setBusy(true); setError(''); try { const story = await api<Story>(`/stories/${outfit.story.id}`, json('PATCH', { title, content, date })); setOutfit(o => ({ ...o, story })); setNotice('故事已保存，可以放心关闭。'); onChanged(); } catch (e) { setError(errorText(e)); } finally { setBusy(false); } }
  async function createStory() { setBusy(true); setError(''); try { const story = await api<Story>('/stories', json('POST', { outfit_id: outfit.id })); setOutfit(o => ({ ...o, story })); setTitle(''); setContent(''); setDate(story.date); setNotice(''); onChanged(); } catch (e) { setError(errorText(e)); } finally { setBusy(false); } }
  async function deleteStory() { if (!outfit.story || !window.confirm('删除这张故事卡片？文字将被删除，穿搭套装仍保留。')) return; setBusy(true); setError(''); try { await api(`/stories/${outfit.story.id}`, json('DELETE')); setOutfit(o => ({ ...o, story: null })); onChanged(); } catch (e) { setError(errorText(e)); } finally { setBusy(false); } }
  const close = () => { const s = outfit.story; if (s && (s.title !== title || s.content !== content || s.date !== date) && !window.confirm('故事还没有保存，确定关闭？')) return; onClose(); };
  return <Modal title="每一次穿搭，都有一段故事" onClose={close} wide>
    {error && <Notice retry={() => void refresh()}>{error}</Notice>}
    <div className="outfit-detail"><div><div className="outfit-preview">{task?.result_url && task.status === 'succeeded' ? <img src={task.result_url} alt="模拟衣物拼图，不是真人试衣" /> : <div className="collage">{outfit.items.map(c => <img key={c.clothing_id} src={c.image_url} alt={c.name} />)}</div>}<span className="badge">Mock · 衣物拼图</span></div>
      <p className="muted">{task ? taskLabels[task.status] : '还没有创建模拟试衣任务'}</p>{task?.error && <p className="error-text">{task.error}</p>}<p className="fine-print">这是衣物组合预览，不是真人试衣。生成状态不会影响故事保存。</p>
      <button className="secondary" disabled={busy || task?.status === 'pending' || task?.status === 'processing'} onClick={() => void tryon()}><Icon name="refresh" size={16} />{task?.status === 'failed' ? '重试模拟试衣' : task ? '重新生成拼图' : '生成模拟拼图'}</button>
      <h3>这次穿了什么</h3><div className="item-tags">{outfit.items.map(c => <span key={c.clothing_id}>{c.name}{c.deleted_at && <small> · 已移出衣橱</small>}</span>)}</div>
    </div><div>{outfit.story ? <form onSubmit={save} className="form-stack"><label>故事标题<input maxLength={120} value={title} onChange={e => { setTitle(e.target.value); setNotice(''); }} placeholder="为这一天取个名字，也可以留空" /></label><label>记忆日期<input required type="date" value={date} onChange={e => { setDate(e.target.value); setNotice(''); }} /></label><label>想留下的故事<textarea rows={7} maxLength={10000} value={content} onChange={e => { setContent(e.target.value); setNotice(''); }} placeholder="天气、遇见的人，或只是今天的好心情……" /></label><p className="fine-print">只属于你的本地记录 · {content.length}/10000</p>{notice && <p className="success-text" role="status">{notice}</p>}<button className="primary" disabled={busy}>保存故事</button><button className="text-button danger" type="button" disabled={busy} onClick={() => void deleteStory()}>删除故事卡片</button></form> : <div className="empty-state"><Icon name="book" size={36} /><h3>穿搭还在，故事可以重新开始</h3><p>为这套搭配创建一张新的空白卡片。</p><button className="primary" disabled={busy} onClick={() => void createStory()}>创建故事卡片</button></div>}</div></div>
  </Modal>;
}
