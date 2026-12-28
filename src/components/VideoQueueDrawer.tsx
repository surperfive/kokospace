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
  Link2,
} from 'lucide-react';
import { VideoState } from '../types/metaverse';
import { formatHistoryTime, type WatchHistoryItem } from '../lib/watchHistory';
import { MobileBottomSheet } from './MobileBottomSheet';
import { AiDirectorModal } from './AiDirectorModal';
import { SlidingTabTrack } from './SlidingTabTrack';
import {
  PopFilmReelGlyph,
  PopQueueCardBackdrop,
  PopTvAiGlyph,
} from './PopSheetChrome';
import { useActiveUiTheme } from '../lib/popTheme';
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
  const uiTheme = useActiveUiTheme();
  const isPop = uiTheme === 'pop';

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
      popIcon="navCinema"
      height="tall"
      onClose={onClose}
    >
      {/* Segmented Tabs (4 tabs with smooth spring-sliding indicator) */}
      <div
        className={
          isPop
            ? 'sticky top-0 z-10 px-3 pt-1.5 pb-2 bg-white'
            : 'sticky top-0 z-10 px-3.5 py-2.5 bg-[#F4F8FF] border-b border-[#DCE7FF]'
        }
      >
        <SlidingTabTrack
          ariaLabel="点播面板切换"
          activeId={tab}
          onChange={setTab}
          buttonBaseClassName={
            isPop ? 'py-2 text-[12px] font-black tabular-nums' : 'py-2 text-[11px] font-bold tabular-nums'
          }
          items={[
            {
              id: 'queue',
              content: <>队列·{videoState.queue.length}</>,
              activeIndicatorClass: 'candy-tab-active',
            },
            {
              id: 'ai',
              content: (
                <>
                  {isPop ? <PopTvAiGlyph className="w-3.5 h-3.5 shrink-0" /> : <Bot className="w-3.5 h-3.5 shrink-0" />}
                  <span>AI点播</span>
                </>
              ),
              activeIndicatorClass: 'hud-dock-item-active',
              inactiveTextClass: 'text-[#5552D6] hover:text-[#3A35BF]',
              buttonClassName: 'font-extrabold',
            },
            {
              id: 'history',
              content: <>历史·{history.length}</>,
              activeIndicatorClass: 'candy-tab-active',
            },
            {
              id: 'settings',
              content: <>偏好</>,
              activeIndicatorClass: 'candy-tab-active',
            },
          ]}
        />
      </div>

      {/* Quick Enqueue Bar */}
      {tab !== 'ai' && (
        <div
          className={
            isPop
              ? 'px-3 pt-1 pb-2.5 bg-white space-y-2'
              : 'p-3.5 bg-[#F4F8FF] border-b border-[#DCE7FF] space-y-2'
          }
        >
          <div className="flex items-center gap-2">
            {isPop ? (
              <div className="relative flex-1 min-w-0">
                <Link2
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-[16px] h-[16px] text-[#111622] stroke-[2.5]"
                />
                <input
                  type="text"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void handleAdd();
                  }}
                  placeholder="粘贴B站 / YouTube / MP4 / HLS链接..."
                  className="pop-enqueue-input w-full h-[42px] pl-9 pr-3.5 rounded-full text-[12px] font-semibold"
                />
              </div>
            ) : (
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
            )}
            <button
              type="button"
              disabled={!urlInput.trim() || submitting}
              onClick={() => void handleAdd()}
              className={
                isPop
                  ? 'pop-btn-yellow h-[42px] px-4 rounded-full text-[13px] font-black flex items-center justify-center gap-1 shrink-0 cursor-pointer disabled:cursor-not-allowed'
                  : 'h-11 px-4 rounded-full candy-btn-start text-xs font-extrabold flex items-center justify-center gap-1 shrink-0 cursor-pointer disabled:opacity-45'
              }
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
                  <Plus className="w-4 h-4 stroke-[3.2]" />
                  <span>点播</span>
                </>
              )}
            </button>
          </div>

          {urlInput.trim() && (
            <div className="space-y-1.5">
              <div className={`text-[11px] font-bold px-1 ${isPop ? 'text-[#526071]' : 'text-[#6481BE]'}`}>
                {(() => {
                  const bv = (urlInput.match(/BV[0-9A-Za-z]{10}/) || [])[0];
                  if (bv) return <span className="text-[#169E4B]">已识别 B 站视频 {bv}</span>;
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
                className={
                  isPop
                    ? 'pop-enqueue-input w-full h-9 px-3.5 rounded-full text-xs font-medium'
                    : 'w-full h-10 px-3.5 rounded-full candy-input text-xs'
                }
              />
            </div>
          )}
        </div>
      )}

      <div className={isPop ? 'px-3.5 pb-4 pt-1' : 'p-3.5'}>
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
              <div
                className={
                  isPop
                    ? 'relative overflow-hidden py-10 text-center space-y-1.5 rounded-[18px] pop-queue-card'
                    : 'py-10 text-center space-y-1.5 rounded-3xl candy-surface'
                }
              >
                {isPop && <PopQueueCardBackdrop variant="idle" empty />}
                <div className={`relative z-10 text-sm font-black ${isPop ? 'text-[#111622]' : 'text-[#2557BE]'}`}>
                  当前队列为空
                </div>
                <p className={`relative z-10 text-xs font-semibold ${isPop ? 'text-[#5C697A]' : 'text-[#708AC4]'}`}>
                  在上方粘贴视频链接即可立刻全屋开播
                </p>
              </div>
            ) : (
              videoState.queue.map((item, index) => {
                const isActive = videoState.currentItem.id === item.id;
                const durLabel = formatDuration(item.durationSec);

                if (isPop) {
                  return (
                    <div
                      key={item.id}
                      className={`relative overflow-hidden flex items-center gap-2.5 px-2.5 py-2.5 rounded-[18px] ${
                        isActive ? 'pop-queue-card-active' : 'pop-queue-card'
                      }`}
                    >
                      <PopQueueCardBackdrop variant={isActive ? 'active' : 'idle'} />

                      {/* Thumbnail */}
                      <div
                        className={`relative z-10 w-[62px] h-[38px] rounded-[11px] overflow-hidden shrink-0 flex items-center justify-center ${
                          isActive
                            ? 'bg-[#2A428A] border-[1.5px] border-[#9BB6FF]'
                            : 'bg-[#1D2E64]'
                        }`}
                      >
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
                          <PopFilmReelGlyph className="w-[22px] h-[22px]" />
                        )}
                        {durLabel && (
                          <span className="absolute bottom-0.5 right-0.5 px-1 rounded-[4px] bg-black/82 text-white text-[9px] font-bold tabular-nums leading-tight">
                            {durLabel}
                          </span>
                        )}
                      </div>

                      {/* Title & Status Meta */}
                      <div className="relative z-10 flex-1 min-w-0">
                        <div
                          className={`text-[13px] font-black truncate leading-snug ${
                            isActive ? 'text-white' : 'text-[#111622]'
                          }`}
                        >
                          {item.title}
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5 text-[10.5px] leading-none min-w-0">
                          <span
                            aria-hidden="true"
                            className={`w-[3px] h-[10px] rounded-full shrink-0 ${
                              isActive ? 'bg-[#8EF924]' : 'bg-[#8652F6]'
                            }`}
                          />
                          <span
                            className={`truncate font-bold ${
                              isActive ? 'text-[#E7EEF7]' : 'text-[#5C697A]'
                            }`}
                          >
                            {isActive ? (
                              <>
                                <span className="text-[#9BFF26] font-extrabold">正在播放</span>
                                {' · '}
                                {item.sourceType.toUpperCase()} · {item.addedBy}
                              </>
                            ) : (
                              <>
                                第 {index + 1} 位 · {item.sourceType.toUpperCase()} · {item.addedBy}
                              </>
                            )}
                          </span>
                        </div>
                      </div>

                      {/* Actions */}
                      {isActive ? (
                        canSkip && (
                          <button
                            type="button"
                            onClick={() => {
                              playActionSfx();
                              onSkipCurrent();
                            }}
                            className="relative z-10 pop-btn-skip-pink h-[35px] px-3.5 rounded-full text-[12px] font-black flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
                          >
                            <SkipForward className="w-3.5 h-3.5 fill-white stroke-[2.2]" />
                            跳过
                          </button>
                        )
                      ) : (
                        <div className="relative z-10 flex items-center gap-1.5 shrink-0">
                          {canSkip && (
                            <button
                              type="button"
                              onClick={() => {
                                playActionSfx();
                                onJumpToItem(item.id);
                              }}
                              className="pop-btn-play h-[34px] px-3 rounded-full text-[12px] font-black cursor-pointer whitespace-nowrap"
                            >
                              播放
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              playTapSfx();
                              onRemoveFromQueue(item.id);
                            }}
                            className="pop-btn-trash w-[34px] h-[34px] rounded-[12px] flex items-center justify-center text-[#111622] cursor-pointer shrink-0"
                            aria-label="移出队列"
                          >
                            <Trash2 className="w-[15px] h-[15px] stroke-[2.4]" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                }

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
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs px-0.5">
              <span className={isPop ? 'font-bold text-[#526071]' : 'font-medium text-[#6682BF]'}>
                本机点播记录 · 点一次即可重播
              </span>
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={onClearHistory}
                  className={
                    isPop
                      ? 'text-[#E11D64] font-black cursor-pointer whitespace-nowrap'
                      : 'text-[#D6485C] font-bold cursor-pointer whitespace-nowrap'
                  }
                >
                  清空
                </button>
              )}
            </div>

            {history.length === 0 ? (
              <div
                className={
                  isPop
                    ? 'relative overflow-hidden py-10 text-center space-y-1.5 rounded-[18px] pop-queue-card'
                    : 'py-10 text-center space-y-1.5 rounded-3xl candy-surface'
                }
              >
                {isPop && <PopQueueCardBackdrop variant="idle" empty />}
                <div className={`relative z-10 text-sm font-black ${isPop ? 'text-[#111622]' : 'text-[#2557BE]'}`}>
                  暂无点播记录
                </div>
                <p className={`relative z-10 text-xs font-semibold ${isPop ? 'text-[#5C697A]' : 'text-[#708AC4]'}`}>
                  你点播过的影片会自动留在这里
                </p>
              </div>
            ) : (
              history.map((item) => {
                const durLabel = formatDuration(item.durationSec);
                if (isPop) {
                  return (
                    <div
                      key={item.url}
                      className="pop-queue-card relative overflow-hidden flex items-center gap-2.5 px-2.5 py-2.5 rounded-[18px]"
                    >
                      <PopQueueCardBackdrop variant="idle" />
                      <div className="relative z-10 w-[58px] h-[36px] rounded-[10px] bg-[#1D2E64] overflow-hidden shrink-0 flex items-center justify-center">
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
                          <PopFilmReelGlyph className="w-5 h-5" />
                        )}
                        {durLabel && (
                          <span className="absolute bottom-0.5 right-0.5 px-1 rounded-[4px] bg-black/82 text-white text-[9px] font-bold tabular-nums">
                            {durLabel}
                          </span>
                        )}
                      </div>
                      <div className="relative z-10 flex-1 min-w-0">
                        <div className="text-[12.5px] font-black text-[#111622] truncate">{item.title}</div>
                        <div className="flex items-center gap-1.5 mt-0.5 text-[10px] font-bold text-[#5C697A]">
                          <span className="w-[3px] h-[10px] rounded-full bg-[#8652F6] shrink-0" />
                          <span className="truncate">
                            {item.sourceType.toUpperCase()} · {formatHistoryTime(item.playedAt)}
                          </span>
                        </div>
                      </div>
                      <div className="relative z-10 flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            playActionSfx();
                            void onReplayHistory(item);
                          }}
                          className="pop-btn-play h-[34px] px-3 rounded-full text-[12px] font-black cursor-pointer whitespace-nowrap"
                        >
                          重播
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            playTapSfx();
                            onRemoveHistory(item.url);
                          }}
                          className="pop-btn-trash w-[34px] h-[34px] rounded-[12px] flex items-center justify-center text-[#111622] cursor-pointer"
                          aria-label="删除此条记录"
                        >
                          <X className="w-4 h-4 stroke-[2.8]" />
                        </button>
                      </div>
                    </div>
                  );
                }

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
          <div className="space-y-3">
            <div className="p-3.5 rounded-[20px] candy-surface">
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
                      skipStepSec === sec
                        ? isPop
                          ? 'pop-btn-yellow'
                          : 'candy-btn-start'
                        : isPop
                          ? 'pop-btn-play'
                          : 'candy-btn-soft'
                    }`}
                  >
                    +{sec}s
                  </button>
                ))}
              </div>
            </div>

            <div className="p-3.5 rounded-[20px] candy-surface">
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
                      autoSkipOutroSec === opt.value
                        ? isPop
                          ? 'pop-btn-yellow'
                          : 'candy-btn-next'
                        : isPop
                          ? 'pop-btn-play'
                          : 'candy-btn-soft'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {canSkip && (
              <div className="p-3.5 rounded-[20px] candy-surface flex items-center justify-between gap-3">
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
                  className={
                    isPop
                      ? 'pop-btn-skip-pink h-10 px-4 rounded-full text-xs font-black flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0'
                      : 'h-10 px-4 rounded-full candy-btn-warm text-xs font-extrabold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0'
                  }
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
