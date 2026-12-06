import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CHAT_BUBBLE_FADE_MS,
  CHAT_BUBBLE_LIFETIME_MS,
  CHAT_BUBBLE_POP_MS,
  bubbleVisual,
  clampSpeechBubblePlacement,
  computeSpeechBubbleLayout,
  getSpeechBubbleMetrics,
  sortSpeechBubblesForTopmost,
  wrapSpeechBubbleText,
} from './chatBubble.ts';

// Deterministic width estimator: 1.0x fontSize for CJK, 0.58x for ASCII
const makeMeasurer = (fontSize: number) => (segment: string) => {
  let w = 0;
  for (const ch of segment) {
    w += ch.charCodeAt(0) > 127 ? fontSize : fontSize * 0.58;
  }
  return w;
};

test('getSpeechBubbleMetrics scales generously across portrait and classic world scales', () => {
  const large = getSpeechBubbleMetrics(2.35);
  const medium = getSpeechBubbleMetrics(1.6);
  const compact = getSpeechBubbleMetrics(1.0);

  assert.ok(large.fontSize >= 26, `expected large fontSize >= 26, got ${large.fontSize}`);
  assert.ok(large.fontSize > medium.fontSize && medium.fontSize > compact.fontSize);
  assert.ok(large.tailHeight >= 12);
  assert.ok(large.minWidth >= 110);
});

test('computeSpeechBubbleLayout enlarges short greetings and wraps long messages cleanly across up to 3 lines', () => {
  const shortLayout = computeSpeechBubbleLayout('太好看啦！', 2.35, makeMeasurer(27));
  assert.equal(shortLayout.lines.length, 1);
  assert.ok(shortLayout.width >= 160, `expected roomy short bubble width, got ${shortLayout.width}`);
  assert.ok(shortLayout.height >= 64, `expected roomy short bubble height, got ${shortLayout.height}`);

  const longText = '欢迎大家来月夜星河影音厅一起看电影，这首片尾曲真的太治愈太好听了！';
  const longLayout = computeSpeechBubbleLayout(longText, 2.35, makeMeasurer(27));
  assert.ok(longLayout.lines.length >= 2 && longLayout.lines.length <= 3);
  assert.ok(longLayout.height >= 100);
});

test('wrapSpeechBubbleText avoids orphaning closing punctuation at the start of a new line', () => {
  const lines = wrapSpeechBubbleText('大家晚上好，一起看电影吧！', 330, makeMeasurer(27), 3);
  for (let i = 1; i < lines.length; i++) {
    assert.ok(!/^[，。！？、；：）】》]/.test(lines[i]), `unexpected leading punct on line ${i}: ${lines[i]}`);
  }
});

test('wrapSpeechBubbleText appends ellipsis cleanly only when exceeding maxLines', () => {
  const veryLong = '一二三四五六七八九十'.repeat(6);
  const lines = wrapSpeechBubbleText(veryLong, 260, makeMeasurer(26), 3);
  assert.equal(lines.length, 3);
  assert.ok(lines[2].endsWith('…'));
});

test('bubbleVisual pops in with spring overshoot, holds crisply, then gently dissipates to null', () => {
  const createdAt = 10000;
  const expiresAt = createdAt + CHAT_BUBBLE_LIFETIME_MS;

  // Pop-in start: small & tucked lower, fades in rapidly
  const popStart = bubbleVisual('你好', expiresAt, createdAt + 10);
  assert.ok(popStart && popStart.scale < 0.7 && popStart.rise < -6 && popStart.blurPx === 0);

  // Pop-in spring peak (~55% of pop duration): slight overshoot > 1.02
  const popPeak = bubbleVisual('你好', expiresAt, createdAt + Math.round(CHAT_BUBBLE_POP_MS * 0.55));
  assert.ok(popPeak && popPeak.scale > 1.02 && popPeak.alpha === 1 && popPeak.blurPx === 0);

  // Steady hold phase
  const full = bubbleVisual('你好', expiresAt, createdAt + CHAT_BUBBLE_POP_MS + 1000);
  assert.deepEqual(full, { text: '你好', alpha: 1, rise: 0, scale: 1, blurPx: 0 });

  // Slow dissipation phase: fades out, drifts upward, gently shrinks & softens
  const midFade = bubbleVisual('你好', expiresAt, expiresAt - CHAT_BUBBLE_FADE_MS / 2);
  assert.ok(
    midFade &&
      midFade.alpha > 0.4 &&
      midFade.alpha < 0.6 &&
      midFade.rise > 10 &&
      midFade.scale < 1 &&
      midFade.blurPx > 0
  );

  const lateFade = bubbleVisual('你好', expiresAt, expiresAt - 400);
  assert.ok(lateFade && lateFade.alpha < 0.1 && lateFade.rise > midFade.rise && lateFade.blurPx > midFade.blurPx);

  assert.equal(bubbleVisual('你好', expiresAt, expiresAt + 1), null);
});

test('clampSpeechBubblePlacement keeps bubbles inside viewport edges while aiming the tail at the speaker', () => {
  const layout = computeSpeechBubbleLayout('大家晚上好，一起看电影吧！', 2.35, makeMeasurer(27));
  const viewBounds = { minX: 100, minY: 50, maxX: 700, maxY: 900 };

  // Far right speaker: bubble stays inside right margin, tail shifts right toward speaker
  const rightPlaced = clampSpeechBubblePlacement(685, 400, layout, viewBounds, 12);
  assert.equal(rightPlaced.left + layout.width, 700 - 12);
  assert.ok(rightPlaced.tailX > rightPlaced.left + layout.width / 2);
  assert.ok(rightPlaced.tailX < rightPlaced.left + layout.width);

  // Near top edge: bubble never clips past top of viewport
  const topPlaced = clampSpeechBubblePlacement(400, 70, layout, viewBounds, 12);
  assert.equal(topPlaced.top, 50 + 12);
});

test('sortSpeechBubblesForTopmost always renders local player bubble last (topmost)', () => {
  const ordered = sortSpeechBubblesForTopmost([
    { id: 'me', y: 200, isMe: true },
    { id: 'front-friend', y: 600, isMe: false },
    { id: 'back-friend', y: 300, isMe: false },
  ]);
  assert.deepEqual(
    ordered.map((item) => item.id),
    ['back-friend', 'front-friend', 'me']
  );
});
