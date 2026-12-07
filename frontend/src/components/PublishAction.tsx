import { LiukanshanAvatar, useAppearance } from '../features/avatar/LiukanshanAvatar';
import { avatarImage } from '../features/avatar/avatarImage';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { api, errorText } from '../services/api';
import type { Clothing, Outfit } from '../types';
import { Notice } from './Modal';

type Props = { kind: 'clothing'; item: Clothing; disabled?: boolean } | { kind: 'outfit'; item: Outfit; disabled?: boolean };
type Publication = Awaited<ReturnType<Window['LocalWardrobe']['publication']>>;

async function blobFrom(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('无法读取预览图。');
  return response.blob();
}

export function PublishAction(props: Props) {
  const look = useAppearance();
  const avatar = useRef<SVGSVGElement>(null);
  const { kind, item } = props;
  const [publication, setPublication] = useState<Publication>();
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [preview, setPreview] = useState('');
  const [isTryOn, setIsTryOn] = useState(false);
  const [keepPrivate, setKeepPrivate] = useState(false);
  const [title, setTitle] = useState(kind === 'clothing' ? props.item.name : props.item.style || '我的穿搭');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    void window.LocalWardrobe.publication(item.id)
      .then(record => { if (active) setPublication(record); })
      .catch(e => { if (active) setError(errorText(e)); });
    return () => { active = false; };
  }, [item.id]);

  useEffect(() => {
    if (!photo) return;
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  async function prepare() {
    setError('');
    setBusy(true);
    try {
      if (props.kind === 'clothing') {
        setPhoto(await blobFrom(props.item.image_url));
      } else {
        const outfit = await api<Outfit>(`/outfits/${item.id}`);
        const image = outfit.tryon_task?.result_url;
        const original = image ? await blobFrom(image) : await window.LocalWardrobe.makePreview(outfit.items);
        if (!avatar.current) throw new Error('角色预览未就绪');
        const sprite = await avatarImage(avatar.current);
        const outfitImage = await createImageBitmap(original);
        const canvas = document.createElement('canvas');
        canvas.width = outfitImage.width; canvas.height = outfitImage.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('无法生成公开预览');
        ctx.drawImage(outfitImage, 0, 0);
        outfitImage.close();
        const size = Math.min(canvas.width, canvas.height) * .30;
        ctx.drawImage(sprite, canvas.width - size, canvas.height - size, size, size);
        setPhoto(await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('预览图生成失败')), 'image/png')));
        setIsTryOn(Boolean(image && outfit.tryon_task?.provider === 'aidge'));
      }
    } catch (e) { setError(errorText(e)); }
    finally { setBusy(false); }
  }

  async function publish(event: FormEvent) {
    event.preventDefault();
    if (!photo || !title.trim() || busy) return;
    setError('');
    setBusy(true);
    try {
      await window.LocalWardrobe.publish(item.id, {
        kind, title: title.trim(), blob: photo, isTryOn,
        ...(props.kind === 'clothing' ? { category: props.item.category, color: props.item.color } : {}),
      });
      setPublication(await window.LocalWardrobe.publication(item.id));
      setPhoto(null);
    } catch (e) {
      setError(errorText(e));
      setPublication(await window.LocalWardrobe.publication(item.id).catch(() => undefined));
    }
    finally { setBusy(false); }
  }

  async function withdraw() {
    if (!publication || !window.confirm('撤回后，这条内容会从公开衣橱移除。确定撤回？')) return;
    setBusy(true);
    setError('');
    try {
      await window.LocalWardrobe.withdraw(publication);
      setPublication(undefined);
    } catch (e) { setError(errorText(e)); }
    finally { setBusy(false); }
  }

  return <section className="publish-action" aria-label="公开设置">
    {kind === 'outfit' && <div hidden><LiukanshanAvatar look={look} mood={look.mood} imageRef={avatar}/></div>}
    {error && <Notice>{error}</Notice>}
    {publication && !publication.publicId && <p className="fine-print" role="status">上次公开请求的结果待确认。可以重试查看结果。</p>}
    {publication?.publicId ? <>
      <p className="success-text" role="status">已公开到共享衣橱。</p>
      <button type="button" className="text-button" disabled={busy || props.disabled} onClick={() => void withdraw()}>撤回公开</button>
    </> : photo ? <form className="form-stack" onSubmit={publish}>
      <label>公开名称<input required maxLength={120} value={title} onChange={e => setTitle(e.target.value)} /></label>
      {preview && <div className="publish-preview"><img src={preview} alt="即将公开的图片" /></div>}
      <p className="fine-print">{kind === 'clothing' ? '确认后，衣物照片、名称、类别和颜色将公开。' : '确认后，只有这里显示的名称和预览图会公开。故事与单件原图仍保存在本机。'}</p>
      <div className="button-group">
        <button className="primary" disabled={busy || props.disabled || !title.trim()}>确认公开</button>
        <button type="button" className="secondary" disabled={busy || props.disabled} onClick={() => { setPhoto(null); setKeepPrivate(true); }}>
          {publication ? '关闭预览' : '仅保存在本机'}
        </button>
      </div>
    </form> : <>
      {!publication && <p className="fine-print" role="status">{keepPrivate ? '已选择仅保存在此浏览器。' : '已保存在此浏览器。公开前，其他设备看不到。'}</p>}
      <div className="button-group">
        {kind === 'outfit' && !publication && !keepPrivate && <button type="button" className="secondary"
          disabled={busy || props.disabled} onClick={() => setKeepPrivate(true)}>仅保存在本机</button>}
        <button type="button" className="secondary" disabled={busy || props.disabled} onClick={() => void prepare()}>
          {busy ? '正在准备预览…' : '公开到衣橱'}
        </button>
      </div>
    </>}
  </section>;
}
