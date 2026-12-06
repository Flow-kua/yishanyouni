import { FormEvent, useEffect, useId, useRef, useState } from 'react';
import { api, errorText, json } from '../services/api';
import type { Outfit, TryOnGender, TryOnTask } from '../types';
import { Modal, Notice } from './Modal';

const labels = { pending: '等待生成', processing: '正在生成试衣效果', succeeded: '试衣效果已生成', failed: '试衣未完成' };
const models = [{ value: 'female', label: '女模特' }, { value: 'male', label: '男模特' }] as const;

type PanelProps = {
  outfit: Outfit;
  maxItems: number | null | undefined;
  onChanged: () => void;
  onStory?: () => void;
};

export function TryOnPanel({ outfit, maxItems, onChanged, onStory }: PanelProps) {
  const [task, setTask] = useState(outfit.tryon_task);
  const [gender, setGender] = useState<TryOnGender | null>(null);
  const [chosen, setChosen] = useState<string[] | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const changed = useRef(onChanged);
  changed.current = onChanged;
  const genderGroup = useId();
  const taskId = task?.id;
  const running = task?.status === 'pending' || task?.status === 'processing';
  const model = gender ?? task?.gender ?? 'female';
  const defaults = task?.clothing_ids ?? outfit.items.map(item => item.clothing_id);
  const selected = chosen ?? (maxItems != null && defaults.length > maxItems ? [] : defaults);
  const canSubmit = maxItems !== undefined && selected.length > 0 && (maxItems === null || selected.length <= maxItems);
  const result = task?.status === 'succeeded' ? task.result_url : null;
  const previewLabel = result ? (task?.is_mock ? '模拟试衣' : '试衣效果') : '衣物预览';

  useEffect(() => {
    setTask(current => current ?? outfit.tryon_task);
  }, [outfit.tryon_task]);

  useEffect(() => {
    if (!running || !taskId) return;
    let stopped = false;
    let timer: number;
    async function poll() {
      try {
        const next = await api<TryOnTask>(`/tryon/tasks/${taskId}`);
        if (stopped) return;
        setTask(next);
        setError('');
        if (next.status === 'succeeded' || next.status === 'failed') {
          changed.current();
          return;
        }
      } catch (e) {
        if (stopped) return;
        setError(`暂时无法读取进度，正在重试。 ${errorText(e)}`);
      }
      timer = window.setTimeout(poll, 1200);
    }
    timer = window.setTimeout(poll, 1200);
    return () => { stopped = true; window.clearTimeout(timer); };
  }, [running, taskId]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!canSubmit || running || sending) return;
    setSending(true);
    setError('');
    try {
      setTask(await api<TryOnTask>('/tryon/tasks', json('POST', {
        outfit_id: outfit.id,
        gender: model,
        clothing_ids: selected,
      })));
      changed.current();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setSending(false);
    }
  }

  return <section className="tryon-panel" aria-label="试衣设置">
    <div className="outfit-preview">
      {result ? <img src={result} alt={previewLabel} />
        : <div className="collage">{outfit.items.slice(0, 6).map(item => <img key={item.clothing_id} src={item.image_url} alt={item.name} />)}</div>}
      <span className="badge">{previewLabel}</span>
    </div>
    {task && <p className="muted" role="status">{labels[task.status]}</p>}
    {task?.error && <p className="error-text" role="alert">{task.error}</p>}
    {error && <Notice>{error}</Notice>}
    <form className="form-stack" onSubmit={submit}>
      <fieldset disabled={running || sending}>
        <legend>试衣模特</legend>
        <div className="tryon-models">{models.map(option => <label key={option.value}>
          <input type="radio" name={genderGroup} checked={model === option.value} onChange={() => setGender(option.value)} />
          {option.label}
        </label>)}</div>
      </fieldset>
      <fieldset disabled={running || sending}>
        <legend>本次试穿衣物</legend>
        <p className="fine-print">已选 {selected.length} / {maxItems ?? outfit.items.length} 件。试衣选项只用于本次生成，整套穿搭仍保留。</p>
        <div className="tryon-options">{outfit.items.map(item => {
          const checked = selected.includes(item.clothing_id);
          return <label key={item.clothing_id}>
            <input type="checkbox" checked={checked} disabled={!checked && maxItems != null && selected.length >= maxItems} onChange={() => {
              setChosen(checked ? selected.filter(id => id !== item.clothing_id) : [...selected, item.clothing_id]);
            }} />
            {item.name}
          </label>;
        })}</div>
      </fieldset>
      {maxItems === undefined && <p className="muted">正在等待试衣配置。<button type="button" className="text-button" onClick={onChanged}>重新读取</button></p>}
      <div className="button-group">
        <button className="primary" disabled={running || sending || !canSubmit}>
          {running || sending ? '试衣中…' : task?.status === 'failed' ? '重试试衣' : task ? '重新生成试衣效果' : '发起试衣'}
        </button>
        {result && onStory && <button type="button" className="secondary" onClick={onStory}>写穿搭故事</button>}
      </div>
    </form>
  </section>;
}

export function TryOnDialog({ id, maxItems, onClose, onChanged, onStory }: Omit<PanelProps, 'outfit'> & { id: string; onClose: () => void }) {
  const [outfit, setOutfit] = useState<Outfit | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setError('');
    void api<Outfit>(`/outfits/${encodeURIComponent(id)}`)
      .then(result => { if (active) setOutfit(result); })
      .catch(e => { if (active) setError(errorText(e)); });
    return () => { active = false; };
  }, [attempt, id]);
  return <Modal title="虚拟试衣" wide onClose={onClose}>
    {error ? <Notice retry={() => setAttempt(value => value + 1)}>{error}</Notice>
      : outfit ? <TryOnPanel outfit={outfit} maxItems={maxItems} onChanged={onChanged} onStory={onStory} />
      : <p className="muted" role="status">正在读取这套穿搭…</p>}
  </Modal>;
}
