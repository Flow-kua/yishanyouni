export const storageKey = 'yishan-avatar-v1';
export const themes = [
  { id: 'arctic_explorer', name: '北极探险家', top: 25, foot: 231, eye: [132, 78], mouth: [108, 99] },
  { id: 'aurora_dream', name: '极光梦境', top: 23, foot: 232, eye: [140, 68], mouth: [119, 89] },
  { id: 'winter_daily', name: '冬日生活', top: 25, foot: 232, eye: [139, 88], mouth: [118, 106] },
  { id: 'trendy_player', name: '潮流玩家', top: 23, foot: 232, eye: [142, 74], mouth: [122, 96] },
  { id: 'nebula_wizard', name: '星云魔法师', top: 8, foot: 226, eye: [135, 77], mouth: [113, 95] },
] as const;
type Theme = typeof themes[number];
export type ThemeId = Theme['id'];
export const themeImage = (id: ThemeId) => `/assets/ice-v2/characters/themes/${id}.png`;
export const themeFor = (id: unknown) => themes.find(theme => theme.id === id) ?? themes[0];

export function savedThemeImage() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
    return themeImage(themeFor(saved?.themeId).id);
  } catch {
    return themeImage(themes[0].id);
  }
}
