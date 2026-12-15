export type UiTheme = 'anime' | 'classic';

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
] as const;

export function normalizeUiTheme(value: unknown): UiTheme {
  return value === 'anime' ? 'anime' : 'classic';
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
  return current === 'anime' ? 'classic' : 'anime';
}

export function getUiThemeMeta(theme: UiTheme): UiThemeMeta {
  return UI_THEMES.find((t) => t.id === theme) ?? UI_THEMES[0];
}
