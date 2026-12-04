import React, { useEffect, useState } from 'react';
import {
  X,
  Play,
  Plus,
  Trash2,
  SkipForward,
  Film,
  Loader2,
  Bot,
  ListVideo,
} from 'lucide-react';
import { VideoState } from '../types/metaverse';
import { formatHistoryTime, type WatchHistoryItem } from '../lib/watchHistory';
import { MobileBottomSheet } from './MobileBottomSheet';
import { AiDirectorModal } from './AiDirectorModal';
import { playTapSfx, playActionSfx } from '../lib/mobileGameSfx';

interface VideoQueueDrawerProps {
  isOpen: boolean;
  initialTab?: 'queue' | 'ai' | 'history' | 'settings';
  videoState: VideoState;
  canSkip: boolean;
  skipStepSec: number;
  autoSkipOutroSec: number;
  history: WatchHistoryItem[];
  onChangeSkipStepSec: (sec: number) => void;
  onChangeAutoSkipOutroSec: (sec: number) => void;
  onSkipCurrent: () => void;
  onJumpToItem: (itemId: string) => void;
  onVideoControl: (action: 'play' | 'pause' | 'seek', currentTime?: number) => void;
  onClose: () => void;
  onEnqueueUrl: (url: string, title: string, preset?: WatchHistoryItem) => Promise<void>;
  onRemoveFromQueue: (itemId: string) => void;
  onReplayHistory: (item: WatchHistoryItem) => Promise<void>;
  onRemoveHistory: (url: string) => void;
  onClearHistory: () => void;
  showToast: (msg: string) => void;
}

const SKIP_STEP_OPTIONS = [15, 30, 60, 90];
const AUTO_SKIP_OUTRO_OPTIONS = [
  { value: 0, label: '关闭' },
  { value: 10, label: '最后 10 秒' },
  { value: 15, label: '最后 15 秒' },
  { value: 30, label: '最后 30 秒' },
];

function formatDuration(sec?: number): string | null {
  if (!sec || !Number.isFinite(sec) || sec <= 0) return null;
  const s = Math.floor(sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export const VideoQueueDrawer: React.FC<VideoQueueDrawerProps> = ({
  isOpen,
  initialTab = 'queue',
  videoState,
  canSkip,
  skipStepSec,
  autoSkipOutroSec,
  history,
  onChangeSkipStepSec,
  onChangeAutoSkipOutroSec,
  onSkipCurrent,
  onJumpToItem,
  onVideoControl,
  onClose,
  onEnqueueUrl,
  onRemoveFromQueue,
  onReplayHistory,
  onRemoveHistory,
  onClearHistory,
  showToast,
}) => {
  const [tab, setTab] = useState<'queue' | 'ai' | 'history' | 'settings'>(initialTab);
  const [urlInput, setUrlInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
    }
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  const handleAdd = async () => {
    if (!urlInput.trim() || submitting) return;
    setSubmitting(true);
    try {
      await onEnqueueUrl(urlInput.trim(), titleInput.trim());
      playActionSfx();
      setUrlInput('');
      setTitleInput('');
      setTab('queue');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <MobileBottomSheet
      title="点播影院"
      subtitle={
        tab === 'ai'
          ? '自然语言 AI 点播与全屋同步控片'
          : videoState.isPlaceholder
            ? '空闲待机中 · 贴链接或用 AI 点播立刻开播'
            : '自动顺延排队 · 播完无缝切下一部'
      }
      icon={<ListVideo className="w-4.5 h-4.5 text-white" />}
      height="tall"
      onClose={onClose}
    >
      {/* Quick Enqueue Bar (shown on queue/history/settings; AI tab has its own smart command bar) */}
      {tab !== 'ai' && (
        <div className="p-3.5 border-b border-[#DCE7FF] bg-[#EDF4FF] space-y-2">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void handleAdd();
              }}
              placeholder="粘贴 B站 / YouTube / MP4 / HLS 链接…"
              className="flex-1 min-w-0 h-11 px-3.5 rounded-full candy-input text-xs font-medium"
            />
            <button
              type="button"
              disabled={!urlInput.trim() || submitting}
              onClick={() => void handleAdd()}
              className="h-11 px-4 rounded-full candy-btn-start text-xs font-extrabold flex items-center justify-center gap-1 shrink-0 cursor-pointer disabled:opacity-45"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : videoState.isPlaceholder ? (
                <>
                  <Play className="w-3.5 h-3.5 stroke-[2.8]" />
                  <span>播</span>
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4 stroke-[3]" />
                  <span>点播</span>
                </>
              )}
            </button>
          </div>

          {urlInput.trim() && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-[#5C7AC0] px-1">
                {(() => {
                  const bv = (urlInput.match(/BV[0-9A-Za-z]{10}/) || [])[0];
                  if (bv) return <span className="text-[#189F76]">已识别 B 站视频 {bv}</span>;
                  if (/b23\.tv\//i.test(urlInput)) return <span>已识别 b23 短链，入队自动解析</span>;
                  return <span>将按外部流媒体链接解析</span>;
                })()}
              </div>
              <input
                type="text"
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                placeholder="可选：自定义影片标题（留空自动获取）"
                maxLength={60}
                className="w-full h-10 px-3.5 rounded-full candy-input text-xs"
              />
            </div>
          )}
        </div>
      )}

      {/* Segmented Tabs (4 tabs with embedded AI 点播) */}
      <div className="sticky top-0 z-10 px-3.5 py-2.5 border-b border-[#DCE7FF] bg-[#F4F8FF]">
        <div className="grid grid-cols-4 gap-1 p-1 rounded-full candy-tab-track">
          <button
            type="button"
            onClick={() => {
              playTapSfx();
              setTab('queue');
            }}
            className={`py-2 rounded-full text-[11px] font-bold transition-all tabular-nums cursor-pointer ${
              tab === 'queue' ? 'candy-tab-active' : 'text-[#3968C6]'
            }`}
          >
            队列·{videoState.queue.length}
          </button>
          <button
            type="button"
            onClick={() => {
              playTapSfx();
              setTab('ai');
            }}
            className={`py-2 rounded-full text-[11px] font-extrabold transition-all inline-flex items-center justify-center gap-1 cursor-pointer ${
              tab === 'ai' ? 'hud-dock-item-active' : 'text-[#5552D6]'
            }`}
          >
            <Bot className="w-3.5 h-3.5 shrink-0" />
            <span>AI点播</span>
          </button>
          <button
            type="button"
            onClick={() => {
              playTapSfx();
              setTab('history');
            }}
            className={`py-2 rounded-full text-[11px] font-bold transition-all tabular-nums cursor-pointer ${
              tab === 'history' ? 'candy-tab-active' : 'text-[#3968C6]'
            }`}
          >
            历史·{history.length}
          </button>
          <button
            type="button"
            onClick={() => {
              playTapSfx();
              setTab('settings');
            }}
            className={`py-2 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
              tab === 'settings' ? 'candy-tab-active' : 'text-[#3968C6]'
            }`}
          >
            偏好
          </button>
        </div>
      </div>

      <div className="p-3.5">
        {tab === 'ai' && (
          <AiDirectorModal
            isOpen={isOpen && tab === 'ai'}
            embedded
            videoState={videoState}
            onVideoControl={onVideoControl}
            onSkipNext={onSkipCurrent}
            onEnqueueUrl={(url, title) => onEnqueueUrl(url, title)}
            showToast={showToast}
          />
        )}

        {tab === 'queue' && (
          <div className="space-y-2.5">
            {videoState.queue.length === 0 ? (
              <div className="py-10 text-center space-y-1.5 rounded-3xl candy-surface">
                <div className="text-sm font-bold text-[#2557BE]">当前队列为空</div>
                <p className="text-xs font-medium text-[#708AC4]">在上方粘贴视频链接即可立刻全屋开播</p>
              </div>
            ) : (
              videoState.queue.map((item, index) => {
                const isActive = videoState.currentItem.id === item.id;
                const durLabel = formatDuration(item.durationSec);
                return (
                  <div
                    key={item.id}
                    className={`flex items-center gap-2.5 p-2.5 rounded-2xl ${
                      isActive ? 'candy-card-active' : 'candy-card'
                    }`}
                  >
                    <div className="relative w-14 h-9 rounded-xl bg-[#1E2E5C] overflow-hidden shrink-0 flex items-center justify-center border border-white/60">
                      {item.thumbnail ? (
                        <img
                          src={item.thumbnail}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                      ) : (
                        <Film className="w-4 h-4 text-[#9BB7F4]" />
                      )}
                      {durLabel && (
                        <span className="absolute bottom-0.5 right-0.5 px-1 rounded bg-black/75 text-white text-[9px] font-mono tabular-nums">
                          {durLabel}
                        </span>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className={`text-xs font-extrabold truncate ${isActive ? 'text-white' : 'text-[#1E4FB8]'}`}>
                        {item.title}
                      </div>
                      <div className={`text-[10px] font-medium mt-0.5 truncate ${isActive ? 'text-white/90' : 'text-[#6A85C0]'}`}>
                        {isActive ? '正在播放' : `第 ${index + 1} 位`} · {item.sourceType.toUpperCase()} · {item.addedBy}
                      </div>
                    </div>
                    {isActive ? (
                      canSkip && (
                        <button
                          type="button"
                          onClick={() => {
                            playActionSfx();
                            onSkipCurrent();
                          }}
                          className="h-9 px-3 rounded-full candy-btn-warm text-[11px] font-extrabold flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
                        >
                          <SkipForward className="w-3 h-3 stroke-[2.8]" />
                          跳过
                        </button>
                      )
                    ) : (
                      <div className="flex items-center gap-1 shrink-0">
                        {canSkip && (
                          <button
                            type="button"
                            onClick={() => {
                              playActionSfx();
                              onJumpToItem(item.id);
                            }}
                            className="h-9 px-2.5 rounded-full candy-btn-soft text-[11px] font-bold cursor-pointer whitespace-nowrap"
                          >
                            插播
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            playTapSfx();
                            onRemoveFromQueue(item.id);
                          }}
                          className="w-9 h-9 candy-icon-btn flex items-center justify-center text-[#D6485C] cursor-pointer shrink-0"
                          aria-label="移出队列"
                        >
                          <Trash2 className="w-3.5 h-3.5 stroke-[2.5]" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {tab === 'history' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#6682BF]">本机点播记录 · 点一次即可重播</span>
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={onClearHistory}
                  className="text-[#D6485C] font-bold cursor-pointer whitespace-nowrap"
                >
                  清空
                </button>
              )}
            </div>

            {history.length === 0 ? (
              <div className="py-10 text-center space-y-1.5 rounded-3xl candy-surface">
                <div className="text-sm font-bold text-[#2557BE]">暂无点播记录</div>
                <p className="text-xs font-medium text-[#708AC4]">你点播过的影片会自动留在这里</p>
              </div>
            ) : (
              history.map((item) => {
                const durLabel = formatDuration(item.durationSec);
                return (
                  <div key={item.url} className="flex items-center gap-2.5 p-2.5 rounded-2xl candy-card">
                    <div className="relative w-13 h-9 rounded-xl bg-[#1E2E5C] overflow-hidden shrink-0 flex items-center justify-center border border-white/60">
                      {item.thumbnail ? (
                        <img
                          src={item.thumbnail}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                      ) : (
                        <Film className="w-3.5 h-3.5 text-[#9BB7F4]" />
                      )}
                      {durLabel && (
                        <span className="absolute bottom-0.5 right-0.5 px-1 rounded bg-black/75 text-white text-[9px] font-mono tabular-nums">
                          {durLabel}
                        </span>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-bold text-[#1E4FB8] truncate">{item.title}</div>
                      <div className="text-[10px] font-medium text-[#6B86C1] mt-0.5 truncate">
                        {item.sourceType.toUpperCase()} · {formatHistoryTime(item.playedAt)}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          playActionSfx();
                          void onReplayHistory(item);
                        }}
                        className="h-9 px-3 rounded-full candy-btn-start text-[11px] font-extrabold cursor-pointer whitespace-nowrap"
                      >
                        重播
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playTapSfx();
                          onRemoveHistory(item.url);
                        }}
                        className="w-9 h-9 candy-icon-btn flex items-center justify-center text-[#D6485C] cursor-pointer"
                        aria-label="删除此条记录"
                      >
                        <X className="w-3.5 h-3.5 stroke-[2.8]" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {tab === 'settings' && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-3xl candy-surface">
              <div className="text-xs font-extrabold text-[#1E50BC] mb-1">快进跳过步长</div>
              <p className="text-[11px] font-medium text-[#6682BF] mb-2.5">点巨幕快进键时单次跳过秒数</p>
              <div className="grid grid-cols-4 gap-2">
                {SKIP_STEP_OPTIONS.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => {
                      playTapSfx();
                      onChangeSkipStepSec(sec);
                    }}
                    className={`h-10 rounded-full text-xs font-extrabold tabular-nums cursor-pointer ${
                      skipStepSec === sec ? 'candy-btn-start' : 'candy-btn-soft'
                    }`}
                  >
                    +{sec}s
                  </button>
                ))}
              </div>
            </div>

            <div className="p-3.5 rounded-3xl candy-surface">
              <div className="text-xs font-extrabold text-[#1E50BC] mb-1">自动跳过片尾</div>
              <p className="text-[11px] font-medium text-[#6682BF] mb-2.5">有下一部时临近片尾自动切歌</p>
              <div className="grid grid-cols-2 gap-2">
                {AUTO_SKIP_OUTRO_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      playTapSfx();
                      onChangeAutoSkipOutroSec(opt.value);
                    }}
                    className={`h-10 px-3 rounded-full text-xs font-extrabold cursor-pointer ${
                      autoSkipOutroSec === opt.value ? 'candy-btn-next' : 'candy-btn-soft'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {canSkip && (
              <div className="p-3.5 rounded-3xl candy-surface flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-extrabold text-[#1E50BC]">立即切歌</div>
                  <p className="text-[11px] font-medium text-[#6682BF] mt-0.5">全屋同步切至下一部</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playActionSfx();
                    onSkipCurrent();
                  }}
                  className="h-10 px-4 rounded-full candy-btn-warm text-xs font-extrabold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <SkipForward className="w-3.5 h-3.5 stroke-[2.8]" />
                  <span>跳过当前</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </MobileBottomSheet>
  );
};
