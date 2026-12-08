import { FormEvent, useEffect, useId, useRef, useState } from 'react';
import { api, errorText, json, usesDeviceWardrobe } from '../services/api';
import { generateDeviceTryOn, tryOnCapabilities } from '../services/deviceTryOn';
import type { TryOnCapabilities } from '../services/deviceTryOn';
import type { Outfit, TryOnGender, TryOnTask } from '../types';
import { Modal, Notice } from './Modal';
import { PublishAction } from './PublishAction';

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
  const [capabilities, setCapabilities] = useState<TryOnCapabilities>();
  const [configurationError, setConfigurationError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const changed = useRef(onChanged);
  changed.current = onChanged;
  const genderGroup = useId();
  const taskId = task?.id;
  const running = task?.status === 'pending' || task?.status === 'processing';
  const cloud = usesDeviceWardrobe && capabilities?.enabled;
  const selectionLimit = usesDeviceWardrobe ? capabilities?.max_items ?? null : maxItems;
  const model = gender ?? task?.gender ?? 'female';
  const defaults = task?.clothing_ids ?? outfit.items.map(item => item.clothing_id);
  const selected = chosen ?? (selectionLimit != null && defaults.length > selectionLimit ? [] : defaults);
  const configured = usesDeviceWardrobe ? capabilities !== undefined : maxItems !== undefined;
  const canSubmit = configured && selected.length > 0 && (selectionLimit == null || selected.length <= selectionLimit);
  const result = task?.status === 'succeeded' ? task.result_url : null;
  const localPreview = task?.provider === 'local';
  const previewLabel = result ? (localPreview ? '本机搭配预览' : task?.is_mock ? '模拟试衣' : '试衣效果') : '衣物预览';

  useEffect(() => {
    if (!usesDeviceWardrobe) return;
    let active = true;
    setConfigurationError('');
    void tryOnCapabilities()
      .then(configuration => { if (active) setCapabilities(configuration); })
      .catch(e => { if (active) setConfigurationError(errorText(e)); });
    return () => { active = false; };
  }, [attempt]);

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
      const next = cloud
        ? await generateDeviceTryOn(outfit, selected, model)
        : await api<TryOnTask>('/tryon/tasks', json('POST', { outfit_id: outfit.id, gender: model, clothing_ids: selected }));
      setTask(next);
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
    {(task || sending) && <p className="muted" role="status">
      {sending ? (cloud ? '正在生成试衣效果，请稍候。' : '正在生成…') : task && (localPreview ? '本机预览已生成。' : labels[task.status])}
    </p>}
    {task?.error && <p className="error-text" role="alert">{task.error}</p>}
    {error && <Notice>{error}</Notice>}
    <form className="form-stack" onSubmit={submit}>
      {(!usesDeviceWardrobe || cloud) && <fieldset disabled={running || sending}>
        <legend>试衣模特</legend>
        <div className="tryon-models">{models.map(option => <label key={option.value}>
          <input type="radio" name={genderGroup} checked={model === option.value} onChange={() => setGender(option.value)} />
          {option.label}
        </label>)}</div>
      </fieldset>}
      <fieldset disabled={running || sending}>
        <legend>{usesDeviceWardrobe && capabilities?.enabled === false ? '本次预览的衣物' : '本次试穿衣物'}</legend>
        <p className="fine-print">已选 {selected.length} / {selectionLimit ?? outfit.items.length} 件。选项只影响本次生成，整套穿搭仍保留。</p>
        <div className="tryon-options">{outfit.items.map(item => {
          const checked = selected.includes(item.clothing_id);
          return <label key={item.clothing_id}>
            <input type="checkbox" checked={checked} disabled={!checked && selectionLimit != null && selected.length >= selectionLimit} onChange={() => {
              setChosen(checked ? selected.filter(id => id !== item.clothing_id) : [...selected, item.clothing_id]);
            }} />
            {item.name}
          </label>;
        })}</div>
      </fieldset>
      {configurationError
        ? <Notice retry={() => setAttempt(value => value + 1)}>{configurationError}</Notice>
        : !configured && <p className="muted">正在读取试衣配置。</p>}
      {cloud && <p className="fine-print">生成时，选中的衣物照片会临时发给云端试衣服务。效果图先保存到此浏览器，之后可选择公开。</p>}
      {capabilities?.enabled === false && <p className="fine-print">云端试衣暂不可用，可以生成本机搭配预览。</p>}
      <div className="button-group">
        <button className="primary" disabled={running || sending || !canSubmit}>
          {usesDeviceWardrobe && !cloud
            ? (sending ? '正在生成预览…' : result ? '重新生成本机预览' : '生成本机预览')
            : (running || sending ? '试衣中…' : task?.status === 'failed' ? '重试试衣' : task ? '重新生成试衣效果' : '发起试衣')}
        </button>
        {result && onStory && <button type="button" className="secondary" disabled={sending} onClick={onStory}>写穿搭故事</button>}
      </div>
    </form>
    {usesDeviceWardrobe && result && onStory && <p className="fine-print">写穿搭故事会将本次搭配图片送去云端画水彩卡，成图保存在此浏览器。</p>}
    {usesDeviceWardrobe && result && (!localPreview || capabilities?.enabled === false) &&
      <PublishAction key={taskId} kind="outfit" item={outfit} disabled={sending} />}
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
