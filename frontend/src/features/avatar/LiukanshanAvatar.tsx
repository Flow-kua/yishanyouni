import { useId, useSyncExternalStore } from 'react';
import { api, json, usesDeviceWardrobe } from '../../services/api';
import { storageKey, themes, themeFor, themeImage, type ThemeId } from './avatarThemes';

export const pieces = [
  {slot:'head', id:'head_galaxy_wing_clip_001', name:'星翼发夹'},
  {slot:'accessory', id:'accessory_galaxy_star_rosette_001', name:'星星缎带胸饰'},
  {slot:'accessory', id:'accessory_polar_portrait_badge_001', name:'极地肖像徽章'},
] as const;
const pieceImage = (id: string) => '/assets/ice-v2/characters/layers/' + id + '.png';
export const options = { fur: ['雪白', '奶油', '雾紫'], mood: ['微笑', '眨眼', '惊喜'] } as const;
export type Look = { name: string; height: number; width: number; fur: string; mood: string; themeId: ThemeId; custom?: boolean; head?: string; accessory?: string };
export const initial: Look = {
  name: '小山', fur: '雪白', mood: '微笑', height: 100, width: 100, themeId: themes[0].id,
};
const furTones: Record<string, number[]> = { 雪白: [1, 1, 1], 奶油: [1, .92, .78], 雾紫: [.91, .85, 1] };
export const groups = [['fur', '毛色'], ['mood', '表情']] as const;
export const scales = [['height', '身高'], ['width', '体宽']] as const;

export function parseLook(saved: any): Look {
  const look = { ...initial };
  try {

    if (!saved || typeof saved !== 'object') return look;
    if (typeof saved.name === 'string' && saved.name.trim()) look.name = saved.name.trim().slice(0, 16);
    for (const [key] of groups) {
      look[key] = options[key].find(option => option === saved[key]) ?? look[key];
    }
    look.custom = saved.custom === true;
    for (const slot of ['head', 'accessory'] as const) look[slot] = pieces.find(p => p.slot === slot && p.id === saved[slot])?.id;
    look.themeId = themeFor(saved.themeId).id;
    for (const [key] of scales) {
      if (Number.isInteger(saved[key]) && saved[key] >= 85 && saved[key] <= 115) look[key] = saved[key];
    }
  } catch { /* A blocked or unreadable browser store can still use the default look. */ }
  return look;
}

export function LiukanshanAvatar({ look, mood, imageRef }: {
  look: Look; mood: string; imageRef?: React.RefObject<SVGSVGElement>;
}) {
  const filterId = useId();
  const [red, green, blue] = furTones[look.fur];
  const theme = themeFor(look.themeId);
  // Landmarks in source pixels at 256 units wide keep the feet and expressions aligned.
  const scale = 260 / (theme.foot - theme.top);
  const [eyeX, eyeY] = theme.eye;
  const [mouthX, mouthY] = theme.mouth;
  return <svg ref={imageRef} viewBox="0 -34 320 354" width="320" height="320" aria-hidden="true">
    <defs>
      <filter id={filterId} colorInterpolationFilters="sRGB">
        <feComponentTransfer>
          <feFuncR type="linear" slope={red}/><feFuncG type="linear" slope={green}/><feFuncB type="linear" slope={blue}/>
        </feComponentTransfer>
      </filter>
    </defs>
    <g transform={`translate(160 313) scale(${look.width / 100} ${look.height / 100}) translate(-160 -313)`}>
      {look.custom ? <g>
        <image href="/assets/ice-v2/characters/idle.png" width="320" height="320" filter={`url(#${filterId})`}/>
        {mood === '眨眼' && <g><ellipse cx="152" cy="123" rx="8" ry="10" fill="#ece8ec"/><path d="M146 124q6-5 12-1" fill="none" stroke="#252438" strokeWidth="3"/></g>}
        {mood === '惊喜' ? <ellipse cx="193" cy="151" rx="4" ry="6" fill="#54495b"/> : <path d="M184 150q6 6 12 1" fill="none" stroke="#64576b" strokeWidth="2"/>}
        {pieces.filter(p => look[p.slot] === p.id).map(p => <image key={p.id} href={pieceImage(p.id)} width="320" height="320"/>)}
      </g> : <g transform={`translate(160 313) scale(${scale}) translate(-128 ${-theme.foot})`} filter={`url(#${filterId})`}>
        <image href={themeImage(theme.id)} width="256" height="256" preserveAspectRatio="xMinYMin meet"/>
        {mood === '眨眼' && <g transform={`translate(${eyeX} ${eyeY})`}>
          <ellipse rx="7" ry="6" fill="#f5f2f3"/>
          <path d="M-4 1q4-4 8 0" fill="none" stroke="#332e39" strokeWidth="1.7" strokeLinecap="round"/>
        </g>}
        <g transform={`translate(${mouthX} ${mouthY})`}>
          {mood === '惊喜' ? <ellipse rx="2.6" ry="3.5" fill="#54495b"/>
            : <path d="M-3 0q4 4 8 0" fill="none" stroke="#64576b" strokeWidth="1.4" strokeLinecap="round"/>}
        </g>
      </g>}
    </g>
  </svg>;
}


function rawLook() {
  try { return localStorage.getItem(storageKey) || '{}'; } catch { return '{}'; }
}
function decode(raw: string) {
  try { return JSON.parse(raw) || {}; } catch { return {}; }
}
export function readLook() { return parseLook(decode(rawLook())); }
function subscribe(refresh: () => void) {
  window.addEventListener('storage', refresh);
  window.addEventListener('avatar-saved', refresh);
  return () => { window.removeEventListener('storage', refresh); window.removeEventListener('avatar-saved', refresh); };
}
export function useAppearance() { return parseLook(decode(useSyncExternalStore(subscribe, rawLook))); }
function cacheLook(value: Look) {
  localStorage.setItem(storageKey, JSON.stringify({...decode(rawLook()), ...value}));
  window.dispatchEvent(new Event('avatar-saved'));
}
type Remote = {config: Record<string, unknown>};
export async function hydrateAppearance() {
  if (usesDeviceWardrobe) return;
  const result = await api<Remote>('/avatar/config');
  if (result.config.appearance) cacheLook(parseLook(result.config.appearance));
}
export async function saveAppearance(look: Look) {
  if (!usesDeviceWardrobe) {
    const { config } = await api<Remote>('/avatar/config');
    await api('/avatar/config', json('PUT', {config:{...config, appearance:look}}));
  }
  cacheLook(look);
}
