export type UiTheme = 'anime' | 'classic' | 'pop';

export const UI_THEME_STORAGE_KEY = 'koko_ui_theme';

export interface UiThemeMeta {
  id: UiTheme;
  name: string;
  shortName: string;
  tagline: string;
  swatches: readonly [string, string, string];
}

export const DEFAULT_UI_THEME: UiTheme = 'classic';

export const UI_THEMES: readonly UiThemeMeta[] = [
  {
    id: 'classic',
    name: '清新云糖',
    shortName: '云糖风',
    tagline: '通透毛玻璃胶囊 · 蓝紫圆球点播 · 柔和立体',
    swatches: ['#4B7BFF', '#7C5CFF', '#2BCBA4'],
  },
  {
    id: 'anime',
    name: '波普漫绘',
    shortName: '漫绘风',
    tagline: '粗描边漫画卡片 · 亮黄斜切点播 · 深色底栏',
    swatches: ['#232B42', '#FFD426', '#4BA3FF'],
  },
  {
    id: 'pop',
    name: '贴纸波普',
    shortName: '贴纸风',
    tagline: '透明贴纸原图 · 粗描边波普图标 · 彩色托盘',
    swatches: ['#141928', '#FF4D94', '#4CE0F4'],
  },
] as const;

export function normalizeUiTheme(value: unknown): UiTheme {
  if (value === 'anime' || value === 'pop' || value === 'classic') return value;
  return 'classic';
}

export function loadUiTheme(): UiTheme {
  try {
    return normalizeUiTheme(localStorage.getItem(UI_THEME_STORAGE_KEY));
  } catch {
    return DEFAULT_UI_THEME;
  }
}

export function saveUiTheme(theme: UiTheme): void {
  try {
    localStorage.setItem(UI_THEME_STORAGE_KEY, theme);
  } catch {
    /* ignore storage quota errors */
  }
}

export function toggleUiTheme(current: UiTheme): UiTheme {
  if (current === 'classic') return 'anime';
  if (current === 'anime') return 'pop';
  return 'classic';
}

export function getUiThemeMeta(theme: UiTheme): UiThemeMeta {
  return UI_THEMES.find((t) => t.id === theme) ?? UI_THEMES[0];
}
