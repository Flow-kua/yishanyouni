import { useEffect, useRef, useState } from 'react';
import { Icon } from '../../components/Icon';
import './avatar.css';

const mascot = '/assets/ice-v2/characters/idle.png';
const storageKey = 'yishan-avatar-v1';
const options = {
  fur: ['雪白', '奶油', '雾紫'],
  color: ['鼠尾草', '杏子粉', '雾蓝色'],
  outfit: ['格纹围巾', '极光斗篷', '轻装'],
  accessory: ['无', '斜挎小包', '星星徽章'],
  mood: ['微笑', '眨眼', '惊喜'],
} as const;
type Group = keyof typeof options;
type Look = Record<Group, string> & { name: string; height: number; width: number; matching: boolean };
const initial: Look = {
  name: '小山', fur: '雪白', color: '鼠尾草', outfit: '格纹围巾', accessory: '无',
  mood: '微笑', height: 100, width: 100, matching: false,
};
const colors: Record<string, string> = { 鼠尾草: '#b7cfaa', 杏子粉: '#f2c0b4', 雾蓝色: '#adcad7' };
const furTones: Record<string, number[]> = { 雪白: [1, 1, 1], 奶油: [1, .92, .78], 雾紫: [.91, .85, 1] };
const groups = [
  ['fur', '毛色'], ['mood', '表情'], ['outfit', '服装'], ['accessory', '配饰'], ['color', '同款配色'],
] as const;
const scales = [['height', '身高'], ['width', '体宽']] as const;

function readLook(): Look {
  const look = { ...initial };
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
    if (!saved || typeof saved !== 'object') return look;
    if (typeof saved.name === 'string' && saved.name.trim()) look.name = saved.name.trim().slice(0, 16);
    for (const [key] of groups) {
      look[key] = options[key].find(option => option === saved[key]) ?? look[key];
    }
    if (saved.outfit === '斜挎小包') {
      look.outfit = '轻装';
      look.accessory = '斜挎小包';
    }
    for (const [key] of scales) {
      if (Number.isInteger(saved[key]) && saved[key] >= 85 && saved[key] <= 115) look[key] = saved[key];
    }
    look.matching = saved.matching === true;
  } catch { /* A blocked or unreadable browser store can still use the default look. */ }
  return look;
}

function Character({ look, mood, imageRef }: {
  look: Look; mood: string; imageRef: React.RefObject<SVGSVGElement>;
}) {
  const [red, green, blue] = furTones[look.fur];
  const color = colors[look.color];
  return <svg ref={imageRef} viewBox="0 -34 320 354" width="320" height="320" aria-hidden="true">
    <defs>
      <filter id="av-fur" colorInterpolationFilters="sRGB">
        <feComponentTransfer>
          <feFuncR type="linear" slope={red}/><feFuncG type="linear" slope={green}/><feFuncB type="linear" slope={blue}/>
        </feComponentTransfer>
      </filter>
    </defs>
    <g transform={`translate(160 313) scale(${look.width / 100} ${look.height / 100}) translate(-160 -313)`}>
      <image href={mascot} width="320" height="320" filter="url(#av-fur)"/>
      {mood === '眨眼' && <g>
        <ellipse cx="152" cy="123" rx="8" ry="10" fill={`rgb(${red * 229} ${green * 229} ${blue * 229})`}/>
        <path d="M146 124q6-5 12-1" fill="none" stroke="#252438" strokeWidth="3"/>
      </g>}
      {mood === '惊喜'
        ? <ellipse cx="193" cy="151" rx="4" ry="6" fill="#54495b"/>
        : <path d="M184 150q6 6 12 1" fill="none" stroke="#64576b" strokeWidth="2"/>}
      {look.outfit === '格纹围巾' && <g stroke="#685e82" strokeWidth="1.5" fill={color}>
        <path d="M121 163q43 13 94-3l4 14q-53 18-100 2z"/><path d="m132 176-14 31 16 6 17-34z"/>
        <path d="m128 187 13 4m-17 6 13 5m22-36-3 13m12-13-3 14m27-17-2 13" fill="none" stroke="white"/>
      </g>}
      {look.outfit === '极光斗篷' && <g stroke="#615780" strokeWidth="2">
        <path d="M122 164q45 15 92-3l17 57q-55 26-126 2z" fill={color}/>
        <path d="M151 180q13 19 18 49m54-21q-53 23-114 4" fill="none" stroke="#fff4d8"/>
        <circle cx="151" cy="181" r="4" fill="#ffdd89"/>
      </g>}
      {look.accessory === '斜挎小包' && <g stroke="#806342" strokeWidth="2">
        <path d="m126 169 75 62" fill="none" strokeWidth="5"/>
        <rect x="183" y="207" width="36" height="29" rx="7" fill={color}/>
        <path d="m185 212 16 10 16-10" fill="none"/>
      </g>}
      {look.accessory === '星星徽章' && <path d="m195 179 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" fill="#ffd981" stroke="#876434" strokeWidth="1.5"/>}
    </g>
  </svg>;
}

function loadImage(source: string) {
  const image = new Image();
  image.src = source;
  return image.decode().then(() => image);
}

async function renderCard(look: Look, svg: SVGSVGElement) {
  const canvas = document.createElement('canvas');
  canvas.width = 900;
  canvas.height = 1100;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  const copy = svg.cloneNode(true) as SVGSVGElement;
  const [background, sprite] = await Promise.all([loadImage('/assets/ice-v2/interiors/liukanshan.webp'), loadImage(mascot)]);
  const spriteCanvas = document.createElement('canvas');
  spriteCanvas.width = sprite.naturalWidth;
  spriteCanvas.height = sprite.naturalHeight;
  const spriteContext = spriteCanvas.getContext('2d');
  if (!spriteContext) throw new Error('Canvas unavailable');
  spriteContext.drawImage(sprite, 0, 0);
  copy.querySelector('image')?.setAttribute('href', spriteCanvas.toDataURL());
  const markup = new XMLSerializer().serializeToString(copy);
  const character = await loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(markup));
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
  ctx.fillText([look.fur, look.outfit, look.accessory === '无' ? '' : look.accessory, look.mood].filter(Boolean).join(' · '), 450, 900, 725);
  if (look.matching) {
    ctx.fillStyle = colors[look.color];
    ctx.fillText(`人宠同款 · ${look.color}`, 450, 957, 725);
  }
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
  const matchingItem = look.outfit === '轻装' ? look.accessory : look.outfit;
  const hasMatchingItem = look.outfit !== '轻装' || look.accessory === '斜挎小包';

  function update<K extends keyof Look>(field: K, value: Look[K]) {
    setLook(previous => ({ ...previous, [field]: value }));
    setMessage('');
    if (field === 'mood') setReacting(false);
  }
  function reactToTouch() {
    window.clearTimeout(timer.current);
    setReactions(count => count + 1);
    setReacting(true);
    timer.current = window.setTimeout(() => setReacting(false), 1200);
  }
  function save() {
    const saved = { ...look, name: displayName };
    try {
      localStorage.setItem(storageKey, JSON.stringify(saved));
      setLook(saved);
      setMessage('已保存到此浏览器');
    } catch {
      setMessage('浏览器存储不可用，当前形象仍可预览和下载');
    }
  }
  async function share() {
    if (!character.current) return;
    setExporting(true);
    setMessage('');
    try {
      const image = await renderCard({ ...look, name: displayName, mood: reacting ? (reactions % 2 ? '惊喜' : '眨眼') : look.mood, matching: look.matching && hasMatchingItem }, character.current);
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
        <p>{look.fur} · {look.outfit}{look.accessory !== '无' && ` · ${look.accessory}`}</p>
      </div>
      <button type="button" className="av-character" aria-label={`摸摸${displayName}`} onClick={reactToTouch}>
        <span className="av-character-idle">
          <span key={reactions} className={reacting ? 'av-hop' : undefined}>
            <Character look={look} mood={reacting ? (reactions % 2 ? '惊喜' : '眨眼') : look.mood} imageRef={character}/>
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
          {key === 'color' && <i aria-hidden="true" style={{ background: colors[option] }}/>}
          {option}
        </button>)}</div>
      </fieldset>)}</div>
      <label className="av-matching">
        <input type="checkbox" checked={look.matching} onChange={event => update('matching', event.target.checked)}/>
        人宠同款预览
      </label>
      {look.matching && <div className="av-match-pair">
        <span><svg viewBox="0 0 48 32" width="40" height="27" aria-hidden="true" fill={colors[look.color]} stroke="#685e82" strokeWidth="1.4">
          {matchingItem === '斜挎小包'
            ? <><path d="M13 4l20 17" fill="none" strokeWidth="3"/><rect x="23" y="16" width="19" height="13" rx="3"/></>
            : matchingItem === '极光斗篷'
              ? <path d="m15 6 9 6 9-6 12 22q-21 6-42 0z"/>
              : <><path d="M6 6q19 8 36 0v8q-17 7-36 0z"/><path d="m15 15-6 14 8 2 7-15z"/></>}
        </svg> 我的{hasMatchingItem ? matchingItem : '配色灵感'} · {look.color}</span>
        <span><Icon name="heart" size={19}/> 刘看山 · {hasMatchingItem ? look.color : '待选同色服饰'}</span>
        {!hasMatchingItem && <small>为刘看山选择围巾、斗篷或小包即可展示同款配色。</small>}
      </div>}
      <div className="av-actions">
        <button className="av-save" disabled={!look.name.trim()}>保存到此浏览器</button>
        <button type="button" disabled={exporting} onClick={() => void share()}>{exporting ? '正在生成…' : '生成分享卡'}</button>
      </div>
      {card && <a className="av-download" href={card} download="衣山有你-刘看山分享卡.png">下载 PNG 分享卡</a>}
      <small className="av-status" role="status">{message || '账号同步待接入，换装可直接预览。'}</small>
    </form>
  </section>;
}

export function AvatarScene() {
  const title = "刘看山的小窝";
  const [notices, setNotices] = useState(false);
  return <div className="inside inside-liukanshan">
    <header className="is-bar"><a className="is-brand" href="#home"><Icon name="mountain" size={32}/><span>衣山有你<small>WEAR YOUR STORY</small></span></a>
      <div className="is-tools"><a className="is-nebula-link" href="#nebula"><Icon name="stars" size={16}/>穿搭星云</a><button aria-expanded={notices} aria-label="通知" onClick={() => setNotices(!notices)}><img className="ice-icon" src="/assets/ice-v2/icons/bell.webp" alt="" /></button>{notices && <small role="status">暂无新通知</small>}<button aria-label="刘看山的小窝" onClick={() => window.scrollTo({top: 0})}><img className="ice-icon" src="/assets/ice-v2/icons/avatar.webp" alt="" /></button></div>
    </header>
    <main className="is-stage"><div className="is-atmosphere" aria-hidden="true"/><header className="is-heading"><a href="#home"><img className="ice-icon" src="/assets/ice-v2/icons/back.webp" alt="" /> 返回世界地图</a><div><h1><img className="ice-icon" src="/assets/ice-v2/icons/liukanshan.webp" alt=""/><span>{title}</span></h1><p>走进雪屋，给今天的小山换个装扮</p></div></header>
      <section className="is-content" aria-label={title}><AvatarPage /></section>
    </main>
  </div>;
}
