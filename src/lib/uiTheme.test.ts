import assert from 'node:assert/strict';
import test from 'node:test';
import {
  UI_THEMES,
  getUiThemeMeta,
  normalizeUiTheme,
  toggleUiTheme,
} from './uiTheme';

test('normalizeUiTheme defaults invalid values to classic and preserves anime', () => {
  assert.equal(normalizeUiTheme('anime'), 'anime');
  assert.equal(normalizeUiTheme('classic'), 'classic');
  assert.equal(normalizeUiTheme(null), 'classic');
  assert.equal(normalizeUiTheme('unknown'), 'classic');
});

test('toggleUiTheme alternates cleanly between anime and classic', () => {
  assert.equal(toggleUiTheme('anime'), 'classic');
  assert.equal(toggleUiTheme('classic'), 'anime');
});

test('UI_THEMES exposes metadata and color swatches for both UI styles', () => {
  assert.equal(UI_THEMES.length, 2);
  const anime = getUiThemeMeta('anime');
  const classic = getUiThemeMeta('classic');
  assert.equal(anime.name, '波普漫绘');
  assert.equal(classic.name, '清新云糖');
  assert.equal(anime.swatches.length, 3);
  assert.equal(classic.swatches.length, 3);
});
