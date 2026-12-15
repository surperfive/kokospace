import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  canSourceUseSystemVideoPip,
  computeMiniDimensions,
  formatMediaSessionChatArtist,
  formatPipFallbackHint,
  isInAppWebViewUserAgent,
  resolvePipCapability,
} from './mobilePip';

describe('mobilePip helpers', () => {
  it('prioritizes document PiP, then standard video PiP, then WebKit video PiP', () => {
    assert.equal(
      resolvePipCapability({
        hasDocumentPip: true,
        hasStandardVideoPip: true,
        hasWebKitVideoPip: false,
      }),
      'document'
    );
    assert.equal(
      resolvePipCapability({
        hasDocumentPip: false,
        hasStandardVideoPip: true,
        hasWebKitVideoPip: true,
      }),
      'video-standard'
    );
    assert.equal(
      resolvePipCapability({
        hasDocumentPip: false,
        hasStandardVideoPip: false,
        hasWebKitVideoPip: true,
      }),
      'video-webkit'
    );
    assert.equal(
      resolvePipCapability({
        hasDocumentPip: false,
        hasStandardVideoPip: false,
        hasWebKitVideoPip: false,
      }),
      'none'
    );
  });

  it('distinguishes direct/canvas sources from third-party iframe sources', () => {
    assert.equal(canSourceUseSystemVideoPip('mp4'), true);
    assert.equal(canSourceUseSystemVideoPip('hls'), true);
    assert.equal(canSourceUseSystemVideoPip('builtin'), true);
    assert.equal(canSourceUseSystemVideoPip('bilibili'), false);
    assert.equal(canSourceUseSystemVideoPip('youtube'), false);
  });

  it('detects common mobile in-app webviews and formats specific fallback guidance', () => {
    const wxUa =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 MicroMessenger/8.0.42';
    const safariUa =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1';

    assert.equal(isInAppWebViewUserAgent(wxUa), true);
    assert.equal(isInAppWebViewUserAgent(safariUa), false);

    assert.match(formatPipFallbackHint('bilibili', 'iframe-source', safariUa), /B站\/YouTube/);
    assert.match(formatPipFallbackHint('mp4', 'unsupported', wxUa), /微信\/内置浏览器/);
    assert.match(formatPipFallbackHint('mp4', 'not-ready', safariUa), /缓冲加载/);
    assert.match(formatPipFallbackHint('mp4', 'unsupported', safariUa), /页面内小窗/);
  });

  it('computes compact vs expanded mini-window dimensions within mobile safe bounds', () => {
    const compact = computeMiniDimensions(390, 844, false, false);
    const expanded = computeMiniDimensions(390, 844, true, true);

    assert.ok(compact.width >= 240 && compact.width <= 312);
    assert.ok(expanded.width > compact.width && expanded.width <= 374);
    assert.ok(expanded.height > compact.height);
    assert.ok(expanded.height <= 844 - 156);
  });

  it('formats live chat preview and fallback viewer count for Media Session artist field', () => {
    assert.equal(
      formatMediaSessionChatArtist({
        latestChat: { name: '旅人415', text: '这段火箭发射太帅了！' },
        roomName: '月夜星河影音厅',
        viewerCount: 3,
      }),
      '💬 旅人415: 这段火箭发射太帅了！'
    );
    assert.equal(
      formatMediaSessionChatArtist({
        latestChat: null,
        roomName: '月夜星河影音厅',
        viewerCount: 4,
      }),
      '月夜星河影音厅 · 4人共看'
    );
  });
});
