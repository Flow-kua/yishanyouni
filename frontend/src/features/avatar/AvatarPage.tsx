import { useEffect, useRef, useState } from 'react';
import './avatar.css';

import { themes, themeFor, themeImage } from './avatarThemes';

import { LiukanshanAvatar, groups, initial, options, pieces, readLook, saveAppearance, scales, type Look } from './LiukanshanAvatar';
import { loadImage, avatarImage } from './avatarImage';
async function renderCard(look: Look, svg: SVGSVGElement) {
  const canvas = document.createElement('canvas');
  canvas.width = 900;
  canvas.height = 1100;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  const [background, character] = await Promise.all([loadImage('/assets/ice-v2/interiors/liukanshan.webp'), avatarImage(svg)]);
  const scale = Math.max(900 / background.width, 1100 / background.height);
  const width = background.width * scale;
  const height = background.height * scale;
  ctx.drawImage(background, (900 - width) / 2, (1100 - height) / 2, width, height);
  ctx.fillStyle = '#21184b99';
  ctx.fillRect(52, 52, 796, 996);
  ctx.strokeStyle = '#ffe9b5';
  ctx.lineWidth = 3;
  ctx.strokeRect(52, 52, 796, 996);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff2c7';
  ctx.font = '34px sans-serif';
  ctx.fillText('衣山有你 · 刘看山的极光衣帽间', 450, 155, 725);
  ctx.drawImage(character, 25, 100, 850, 850);
  ctx.font = 'bold 68px sans-serif';
  ctx.fillText(look.name, 450, 835, 725);
  ctx.fillStyle = '#fff';
  ctx.font = '32px sans-serif';
  ctx.fillText([look.fur, look.custom ? '自由搭配' : themeFor(look.themeId).name, look.mood].join(' · '), 450, 900, 725);
  return canvas.toDataURL('image/png');
}

export function AvatarPage() {
  const [look, setLook] = useState(readLook);
  const [reactions, setReactions] = useState(0);
  const [reacting, setReacting] = useState(false);
  const [message, setMessage] = useState('');
  const [exporting, setExporting] = useState(false);
  const [card, setCard] = useState('');
  const character = useRef<SVGSVGElement>(null);
  const timer = useRef<number>();
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const displayName = look.name.trim() || initial.name;
  function update<K extends keyof Look>(field: K, value: Look[K]) {
    setLook(previous => ({ ...previous, [field]: value }));
    setMessage('');
    setCard('');
    if (field === 'mood') setReacting(false);
  }
  function reactToTouch() {
    window.clearTimeout(timer.current);
    setReactions(count => count + 1);
    setReacting(true);
    timer.current = window.setTimeout(() => setReacting(false), 1200);
  }
  async function save() {
    const saved = { ...look, name: displayName };
    try {
      await saveAppearance(saved);
      setLook(saved);
      setMessage('已保存到此浏览器');
    } catch {
      setMessage('保存失败，请检查服务连接或浏览器存储后重试');
    }
  }
  async function share() {
    if (!character.current) return;
    setExporting(true);
    setMessage('');
    try {
      const image = await renderCard({ ...look, name: displayName, mood: reacting ? (reactions % 2 ? '惊喜' : '眨眼') : look.mood }, character.current);
      setCard(image);
      setMessage('分享卡已生成，可以下载 PNG。');
    } catch {
      setMessage('分享卡生成失败，请重试');
    } finally {
      setExporting(false);
    }
  }

  return <section className="av-studio" aria-label="极光衣帽间">
    <div className="av-preview">
      <div className="av-cabin" aria-hidden="true"/>
      <div className="av-preview-copy">
        <h2>{displayName}</h2>
        <p>{look.fur} · {look.custom ? '自由搭配' : themeFor(look.themeId).name}</p>
      </div>
      <button type="button" className="av-character" aria-label={`摸摸${displayName}`} onClick={reactToTouch}>
        <span className="av-character-idle">
          <span key={reactions} className={reacting ? 'av-hop' : undefined}>
            <LiukanshanAvatar look={look} mood={reacting ? (reactions % 2 ? '惊喜' : '眨眼') : look.mood} imageRef={character}/>
          </span>
        </span>
      </button>
      <div className="av-touch" role="status">{reacting ? (reactions % 2 ? '嘿！一起去看极光吗？' : '眨眨眼，收到你的招呼啦！') : '点一下刘看山打声招呼'}</div>
    </div>
    <form className="av-editor" onSubmit={event => { event.preventDefault(); save(); }}>
      <h2>极光衣帽间</h2>
      <label htmlFor="av-name">专属昵称</label>
      <input id="av-name" maxLength={16} required value={look.name} onChange={event => update('name', event.target.value)}/>
      <fieldset className="av-proportions">
        <legend>角色比例</legend>
        {scales.map(([key, label]) => <label key={key}>
          <span>{label}</span><input type="range" aria-label={label} min={85} max={115} value={look[key]}
            onChange={event => update(key, event.target.valueAsNumber)}/><output>{look[key]}%</output>
        </label>)}
      </fieldset>
      <div className="av-groups">{groups.map(([key, title]) => <fieldset key={key}>
        <legend>{title}</legend>
        <div className="av-options">{options[key].map(option => <button type="button" key={option} aria-pressed={look[key] === option} onClick={() => update(key, option)}>
          {option}
        </button>)}</div>
      </fieldset>)}</div>
      <fieldset className="av-theme-picker">
        <legend>主题套装</legend>
        <div className="av-themes">{themes.map(theme => <label key={theme.id} className="av-theme">
          <input type="radio" name="av-theme" value={theme.id} checked={!look.custom && look.themeId === theme.id}
            onChange={() => { setLook({...look, themeId:theme.id, custom:false}); setCard(''); setMessage(''); }}/>
          <span className="av-theme-card">
            <img src={themeImage(theme.id)} alt=""/>
            <span>{theme.name}</span>
          </span>
        </label>)}</div>
      </fieldset>
      <fieldset><legend>底模配饰</legend><div className="av-options">
        <button type="button" aria-pressed={!!look.custom} onClick={() => update('custom',true)}>自由搭配</button>
        {look.custom && pieces.map(p => <button key={p.id} type="button" aria-pressed={look[p.slot] === p.id}
          onClick={() => update(p.slot, look[p.slot] === p.id ? undefined : p.id)}>{p.name}</button>)}
        <button type="button" onClick={() => { setLook({...look, custom:false, head:undefined, accessory:undefined, themeId:initial.themeId}); setCard(''); setMessage(''); }}>恢复默认穿搭</button>
      </div></fieldset>
      <div className="av-actions">
        <button className="av-save" disabled={!look.name.trim()}>保存到此浏览器</button>
        <button type="button" disabled={exporting} onClick={() => void share()}>{exporting ? '正在生成…' : '生成分享卡'}</button>
      </div>
      {card && <a className="av-download" href={card} download="衣山有你-刘看山分享卡.png">下载 PNG 分享卡</a>}
      <small className="av-status" role="status">{message || '账号同步待接入，换装可直接预览。'}</small>
    </form>
  </section>;
}
