import assert from 'node:assert/strict';
import test from 'node:test';
import {
  UI_THEMES,
  getUiThemeMeta,
  normalizeUiTheme,
  toggleUiTheme,
} from './uiTheme';

test('normalizeUiTheme defaults invalid and removed values to classic and preserves pop', () => {
  assert.equal(normalizeUiTheme('anime'), 'classic');
  assert.equal(normalizeUiTheme('pop'), 'pop');
  assert.equal(normalizeUiTheme('classic'), 'classic');
  assert.equal(normalizeUiTheme(null), 'classic');
  assert.equal(normalizeUiTheme('unknown'), 'classic');
});

test('toggleUiTheme cycles cleanly classic -> pop -> classic', () => {
  assert.equal(toggleUiTheme('classic'), 'pop');
  assert.equal(toggleUiTheme('pop'), 'classic');
});

test('UI_THEMES exposes metadata and color swatches for both UI styles', () => {
  assert.equal(UI_THEMES.length, 2);
  const classic = getUiThemeMeta('classic');
  const pop = getUiThemeMeta('pop');
  assert.equal(classic.name, '清新云糖');
  assert.equal(pop.name, '贴纸波普');
  assert.equal(classic.swatches.length, 3);
  assert.equal(pop.swatches.length, 3);
});
