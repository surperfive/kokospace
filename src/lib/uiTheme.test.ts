import assert from 'node:assert/strict';
import test from 'node:test';
import {
  UI_THEMES,
  getUiThemeMeta,
  normalizeUiTheme,
  toggleUiTheme,
} from './uiTheme';

test('normalizeUiTheme defaults invalid values to classic and preserves anime and pop', () => {
  assert.equal(normalizeUiTheme('anime'), 'anime');
  assert.equal(normalizeUiTheme('pop'), 'pop');
  assert.equal(normalizeUiTheme('classic'), 'classic');
  assert.equal(normalizeUiTheme(null), 'classic');
  assert.equal(normalizeUiTheme('unknown'), 'classic');
});

test('toggleUiTheme cycles cleanly classic -> anime -> pop -> classic', () => {
  assert.equal(toggleUiTheme('classic'), 'anime');
  assert.equal(toggleUiTheme('anime'), 'pop');
  assert.equal(toggleUiTheme('pop'), 'classic');
});

test('UI_THEMES exposes metadata and color swatches for all three UI styles', () => {
  assert.equal(UI_THEMES.length, 3);
  const anime = getUiThemeMeta('anime');
  const classic = getUiThemeMeta('classic');
  const pop = getUiThemeMeta('pop');
  assert.equal(anime.name, '波普漫绘');
  assert.equal(classic.name, '清新云糖');
  assert.equal(pop.name, '贴纸波普');
  assert.equal(anime.swatches.length, 3);
  assert.equal(classic.swatches.length, 3);
  assert.equal(pop.swatches.length, 3);
});
