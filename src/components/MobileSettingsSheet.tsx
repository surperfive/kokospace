import React from 'react';
import {
  SlidersHorizontal,
  Volume2,
  Gamepad2,
  MessageSquareText,
  Megaphone,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Maximize2,
  Smartphone,
} from 'lucide-react';
import { MobileBottomSheet } from './MobileBottomSheet';
import { CandyToggle } from './CandyToggle';
import { playTapSfx } from '../lib/mobileGameSfx';

interface MobileSettingsSheetProps {
  sfxEnabled: boolean;
  onToggleSfx: (next: boolean) => void;
  showJoystick: boolean;
  onToggleJoystick: (next: boolean) => void;
  showChatTicker: boolean;
  onToggleChatTicker: (next: boolean) => void;
  isBroadcasting: boolean;
  inStageZone: boolean;
  onToggleBroadcast: () => void;
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomReset: () => void;
  isWideDesktop: boolean;
  onToggleWideDesktop: () => void;
  onClose: () => void;
}

export const MobileSettingsSheet: React.FC<MobileSettingsSheetProps> = ({
  sfxEnabled,
  onToggleSfx,
  showJoystick,
  onToggleJoystick,
  showChatTicker,
  onToggleChatTicker,
  isBroadcasting,
  inStageZone,
  onToggleBroadcast,
  zoom,
  onZoomIn,
  onZoomOut,
  onZoomReset,
  isWideDesktop,
  onToggleWideDesktop,
  onClose,
}) => {
  return (
    <MobileBottomSheet
      title="游戏设置"
      subtitle="手感、音效与视角控制"
      icon={<SlidersHorizontal className="w-4.5 h-4.5 text-white" />}
      height="compact"
      onClose={onClose}
    >
      <div className="p-4 space-y-3">
        {/* Audio & HUD Toggles using Cloud-Candy CandyToggle */}
        <div className="rounded-3xl candy-surface p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-2xl bg-white border border-[#DCE7FF] text-[#2866DE] flex items-center justify-center shrink-0">
                <Volume2 className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-[#1E4CB6]">按键与互动音效</div>
                <div className="text-[11px] text-[#6481BE] truncate">点击、弹幕欢呼与坐下提示音</div>
              </div>
            </div>
            <CandyToggle
              checked={sfxEnabled}
              onChange={() => {
                const next = !sfxEnabled;
                onToggleSfx(next);
                if (next) playTapSfx();
              }}
              ariaLabel="按键与互动音效"
              size="sm"
            />
          </div>

          <div className="h-px bg-[#DDE7FC]" />

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-2xl bg-white border border-[#DCE7FF] text-[#2866DE] flex items-center justify-center shrink-0">
                <Gamepad2 className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-[#1E4CB6]">左下虚拟摇杆</div>
                <div className="text-[11px] text-[#6481BE] truncate">单手拇指拖动行走（同时支持点地走）</div>
              </div>
            </div>
            <CandyToggle
              checked={showJoystick}
              onChange={() => {
                playTapSfx();
                onToggleJoystick(!showJoystick);
              }}
              ariaLabel="左下虚拟摇杆"
              size="sm"
            />
          </div>

          <div className="h-px bg-[#DDE7FC]" />

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-2xl bg-white border border-[#DCE7FF] text-[#2866DE] flex items-center justify-center shrink-0">
                <MessageSquareText className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-[#1E4CB6]">左下实时聊天流</div>
                <div className="text-[11px] text-[#6481BE] truncate">在画面左下角显示最新 3 条消息</div>
              </div>
            </div>
            <CandyToggle
              checked={showChatTicker}
              onChange={() => {
                playTapSfx();
                onToggleChatTicker(!showChatTicker);
              }}
              ariaLabel="左下实时聊天流"
              size="sm"
            />
          </div>

          <div className="h-px bg-[#DDE7FC]" />

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-2xl bg-white border border-[#DCE7FF] text-[#E66A2C] flex items-center justify-center shrink-0">
                <Megaphone className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-[#1E4CB6]">舞台全员广播</div>
                <div className="text-[11px] text-[#6481BE] truncate">
                  {inStageZone ? '当前在舞台区 · 可全场听见' : '开启后房间所有人都能听见你的语音'}
                </div>
              </div>
            </div>
            <CandyToggle
              checked={isBroadcasting}
              onChange={() => {
                playTapSfx();
                onToggleBroadcast();
              }}
              ariaLabel="舞台全员广播"
              size="sm"
            />
          </div>
        </div>

        {/* Camera Zoom Stepper */}
        <div className="rounded-3xl candy-surface p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-[#1E4CB6]">画面缩放视角</span>
            <span className="px-2.5 py-0.5 rounded-full bg-white text-[#2358C6] font-mono text-xs font-extrabold tabular-nums border border-[#D4E2FF]">
              {Math.round(zoom * 100)}%
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                playTapSfx();
                onZoomOut();
              }}
              className="h-11 rounded-2xl candy-btn-soft text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ZoomOut className="w-4 h-4" />
              缩小
            </button>
            <button
              type="button"
              onClick={() => {
                playTapSfx();
                onZoomReset();
              }}
              className="h-11 rounded-2xl candy-btn-soft text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              重置
            </button>
            <button
              type="button"
              onClick={() => {
                playTapSfx();
                onZoomIn();
              }}
              className="h-11 rounded-2xl candy-btn-soft text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ZoomIn className="w-4 h-4" />
              放大
            </button>
          </div>
        </div>

        {/* Desktop Screen Ratio Switch */}
        <div className="hidden sm:flex items-center justify-between gap-3 rounded-3xl candy-surface p-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-white border border-[#DCE7FF] text-[#2866DE] flex items-center justify-center shrink-0">
              {isWideDesktop ? <Maximize2 className="w-4 h-4" /> : <Smartphone className="w-4 h-4" />}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-[#1E4CB6]">
                {isWideDesktop ? '当前：桌面宽屏模式' : '当前：竖屏手游画幅'}
              </div>
              <div className="text-[11px] text-[#6481BE]">可在竖屏手游与宽屏影院间随时切换</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              playTapSfx();
              onToggleWideDesktop();
            }}
            className="h-10 px-3.5 rounded-full candy-btn-next text-xs font-extrabold shrink-0 cursor-pointer"
          >
            {isWideDesktop ? '切回竖屏' : '展开宽屏'}
          </button>
        </div>

        {/* Controls Quick Guide */}
        <div className="px-2 pt-1 text-[11px] font-medium text-[#6B86C2] text-center">
          点地自动行走 · 摇杆 / WASD 移动 · E 落座 · F 举起 · 滚轮缩放
        </div>
      </div>
    </MobileBottomSheet>
  );
};
