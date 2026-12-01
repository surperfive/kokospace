import React, { useState } from 'react';
import { Code2, Puzzle, Layers, Copy, Check } from 'lucide-react';
import { KokoPlugin } from '../types/metaverse';
import { CandyToggle } from './CandyToggle';
import { MobileBottomSheet } from './MobileBottomSheet';
import { playTapSfx } from '../lib/mobileGameSfx';

interface DeveloperDocsModalProps {
  isOpen: boolean;
  plugins: Array<{ plugin: KokoPlugin; enabled: boolean }>;
  onTogglePlugin: (pluginId: string) => void;
  onClose: () => void;
}

const SAMPLE_PLUGIN_CODE = `import { pluginRegistry } from './lib/pluginRegistry';

pluginRegistry.register({
  id: 'my-community-lounge',
  name: '赛博咖啡角扩展包',
  version: '1.0.0',
  author: 'Community Dev',
  description: '新增自定义表情、Q版头饰与专属2D地图主题',
  emojiPacks: [
    { emoji: '☕', label: '续命咖啡' },
    { emoji: '🎬', label: '开拍' },
  ],
  avatarParts: [
    { category: 'accessory', id: 'crown', label: '金冠头饰' },
  ],
  widgets: [
    {
      id: 'room-mood',
      title: '氛围标签',
      renderBadgeText: () => '周末电影马拉松',
    },
  ],
});`;

export const DeveloperDocsModal: React.FC<DeveloperDocsModalProps> = ({
  isOpen,
  plugins,
  onTogglePlugin,
  onClose,
}) => {
  const [tab, setTab] = useState<'plugins' | 'architecture' | 'sdk'>('plugins');
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const copyCode = () => {
    playTapSfx();
    navigator.clipboard?.writeText(SAMPLE_PLUGIN_CODE);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <MobileBottomSheet
      title="插件与开发中心"
      subtitle="实时开关社区扩展包与 SDK 规范"
      icon={<Puzzle className="w-4.5 h-4.5 text-white" />}
      height="standard"
      onClose={onClose}
    >
      <div className="sticky top-0 z-10 px-4 py-2.5 bg-[#F3F8FF] border-b border-[#DCE7FC]">
        <div className="candy-tab-track p-1 rounded-full grid grid-cols-3 gap-1">
          <button
            type="button"
            onClick={() => {
              playTapSfx();
              setTab('plugins');
            }}
            className={`py-2 text-xs font-bold rounded-full flex items-center justify-center gap-1 cursor-pointer ${
              tab === 'plugins' ? 'candy-tab-active' : 'text-[#4D6EAE]'
            }`}
          >
            <Puzzle className="w-3.5 h-3.5" />
            插件
          </button>
          <button
            type="button"
            onClick={() => {
              playTapSfx();
              setTab('architecture');
            }}
            className={`py-2 text-xs font-bold rounded-full flex items-center justify-center gap-1 cursor-pointer ${
              tab === 'architecture' ? 'candy-tab-active' : 'text-[#4D6EAE]'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            架构
          </button>
          <button
            type="button"
            onClick={() => {
              playTapSfx();
              setTab('sdk');
            }}
            className={`py-2 text-xs font-bold rounded-full flex items-center justify-center gap-1 cursor-pointer ${
              tab === 'sdk' ? 'candy-tab-active' : 'text-[#4D6EAE]'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            SDK
          </button>
        </div>
      </div>

      <div className="p-4 space-y-4 text-xs text-[#2A52A4]">
        {tab === 'plugins' && (
          <div className="space-y-3">
            <p className="text-[11px] text-[#5975B2] leading-relaxed">
              拨动开关即可在当前房间实时注入新地图、表情包或巨幕挂件：
            </p>
            {plugins.map(({ plugin, enabled }) => (
              <div
                key={plugin.id}
                className="candy-card p-3.5 rounded-2xl flex items-center justify-between gap-3"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="font-display font-extrabold text-[#1D449B] text-xs truncate">
                    {plugin.name}
                  </div>
                  <div className="font-mono text-[10px] font-semibold text-[#6F8AC4]">
                    v{plugin.version} · {plugin.author}
                  </div>
                  <p className="text-[11px] text-[#5874B0] leading-snug">{plugin.description}</p>
                </div>
                <CandyToggle
                  size="sm"
                  checked={enabled}
                  onChange={() => {
                    playTapSfx();
                    onTogglePlugin(plugin.id);
                  }}
                  ariaLabel={`${enabled ? '停用' : '启用'}插件 ${plugin.name}`}
                />
              </div>
            ))}
          </div>
        )}

        {tab === 'architecture' && (
          <div className="space-y-3 leading-relaxed">
            <div className="p-3.5 rounded-2xl candy-surface space-y-1.5">
              <h4 className="font-display font-extrabold text-[#1D449B] text-xs">
                1. 权威服务端 WebSocket 事件模型
              </h4>
              <ul className="list-disc pl-4 space-y-1 text-[11px] text-[#4565A8] font-mono">
                <li>room:join / room:init — 房间状态与服务端时钟对齐</li>
                <li>player:move / player:moved — 60ms 节流同步坐标与坐姿</li>
                <li>video:control / video:synced — 点播、play/pause/seek、next</li>
                <li>webrtc:signal — 空间语音 SDP/ICE 信令透传</li>
                <li>scene:update / scene:updated — 地图与家具同步</li>
              </ul>
            </div>
            <div className="p-3.5 rounded-2xl candy-surface space-y-1.5">
              <h4 className="font-display font-extrabold text-[#1D449B] text-xs">
                2. 空间距离语音衰减 (Web Audio API)
              </h4>
              <p className="text-[11px] text-[#4565A8]">
                全音量半径 110px 内增益为 1.0，平滑衰减至 420px 静音；开启舞台广播时强制 1.0 覆盖全屋。
              </p>
            </div>
          </div>
        )}

        {tab === 'sdk' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[#5571AF]">pluginRegistry.register() 示例</span>
              <button
                type="button"
                onClick={copyCode}
                className="candy-btn-soft h-8 px-3 rounded-full text-[11px] font-bold flex items-center gap-1 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#1FBE86]" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? '已复制' : '复制'}
              </button>
            </div>
            <pre className="p-3.5 rounded-2xl bg-[#182952] text-[#E6F0FF] border-[3px] border-white shadow-[0_4px_0_#B6C7F2] font-mono text-[11px] overflow-x-auto leading-relaxed">
              <code>{SAMPLE_PLUGIN_CODE}</code>
            </pre>
          </div>
        )}
      </div>
    </MobileBottomSheet>
  );
};
