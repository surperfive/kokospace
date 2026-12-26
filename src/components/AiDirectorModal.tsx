import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Bot,
  Check,
  Eye,
  EyeOff,
  FastForward,
  Film,
  KeyRound,
  Link2,
  ListVideo,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Send,
  Settings2,
  SkipForward,
  Trash2,
} from 'lucide-react';
import type { VideoState } from '../types/metaverse';
import {
  AI_PROVIDERS,
  askDirector,
  clearAiConfig,
  loadAiConfig,
  saveAiConfig,
  type AiConfig,
  type DirectorCommand,
  type RoomContext,
} from '../lib/aiDirector';
import { detectVideoLink } from '../lib/videoLink';
import { MobileBottomSheet } from './MobileBottomSheet';
import { playTapSfx, playActionSfx } from '../lib/mobileGameSfx';

interface AiDirectorModalProps {
  isOpen: boolean;
  onClose?: () => void;
  embedded?: boolean;
  videoState: VideoState;
  onVideoControl: (action: 'play' | 'pause' | 'seek', currentTime?: number) => void;
  onSkipNext: () => void;
  onEnqueueUrl: (url: string, title: string) => Promise<void>;
  showToast: (msg: string) => void;
}

interface LogLine {
  id: string;
  role: 'user' | 'assistant' | 'action' | 'error';
  text: string;
  actionKind?: DirectorCommand['type'];
  timeLabel: string;
}

const QUICK_COMMANDS = [
  { label: '暂停影片', prompt: '暂停一下' },
  { label: '跳过前 3 分钟', prompt: '跳到 3 分钟' },
  { label: '从头重播', prompt: '从头开始播' },
  { label: '播下一部', prompt: '跳过这一部' },
  { label: '查片单', prompt: '现在在放什么？队列里还有几部？' },
  { label: '贴链接点播', prompt: '帮我把这个视频加入队列：', fillOnly: true },
];

function formatClock(sec?: number): string {
  if (!sec || !Number.isFinite(sec) || sec < 0) return '00:00';
  const s = Math.floor(sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function nowTimeLabel(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export const AiDirectorModal: React.FC<AiDirectorModalProps> = ({
  isOpen,
  onClose,
  embedded = false,
  videoState,
  onVideoControl,
  onSkipNext,
  onEnqueueUrl,
  showToast,
}) => {
  const [cfg, setCfg] = useState<AiConfig>(() => loadAiConfig());
  const [view, setView] = useState<'studio' | 'setup'>('studio');
  const [draftCfg, setDraftCfg] = useState<AiConfig>(() => loadAiConfig());
  const [showKey, setShowKey] = useState(false);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState<LogLine[]>([]);
  const [tickNow, setTickNow] = useState(() => Date.now());
  const listRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const c = loadAiConfig();
    setCfg(c);
    setDraftCfg(c);
    setView('studio');
    setShowKey(false);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !videoState.isPlaying) return;
    const timer = window.setInterval(() => setTickNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [isOpen, videoState.isPlaying]);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [log.length, busy]);

  const roomContext: RoomContext = useMemo(() => {
    const vs = videoState;
    const elapsed =
      vs.currentTime + (vs.isPlaying ? Math.max(0, tickNow - vs.updatedAtMs) / 1000 : 0);
    return {
      currentTitle: vs.currentItem?.title || '未知影片',
      currentSource: vs.currentItem?.sourceType || 'mp4',
      currentUrl: vs.currentItem?.url || '',
      elapsedSec: elapsed,
      durationSec: vs.currentItem?.durationSec,
      isPlaying: vs.isPlaying,
      queue: (vs.queue || []).map((q) => ({ title: q.title, url: q.url })),
      recentChat: [],
    };
  }, [videoState, tickNow]);

  const detectedLink = useMemo(() => detectVideoLink(input), [input]);

  const push = (role: LogLine['role'], text: string, actionKind?: DirectorCommand['type']) =>
    setLog((prev) => [
      ...prev,
      {
        id: `l_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        role,
        text,
        actionKind,
        timeLabel: nowTimeLabel(),
      },
    ]);

  const runCommand = async (cmd: DirectorCommand) => {
    switch (cmd.type) {
      case 'pause':
        onVideoControl('pause', roomContext.elapsedSec);
        push('action', '已同步暂停中央巨幕', 'pause');
        break;
      case 'play':
        onVideoControl('play', roomContext.elapsedSec);
        push('action', '已恢复全屋同步播放', 'play');
        break;
      case 'skip':
        onSkipNext();
        push('action', '已切换至队列下一部影片', 'skip');
        break;
      case 'seek':
        onVideoControl('seek', cmd.seconds);
        push('action', `已同步跳转至 ${formatClock(cmd.seconds)}`, 'seek');
        break;
      case 'enqueue':
        push('action', `正在解析并点播：${cmd.title || cmd.url}`, 'enqueue');
        await onEnqueueUrl(cmd.url, cmd.title || '');
        push('action', '影片已成功加入播放队列', 'enqueue');
        break;
    }
  };

  const submit = async (text: string) => {
    const message = text.trim();
    if (!message || busy) return;
    if (!cfg.apiKey) {
      setDraftCfg(cfg);
      setView('setup');
      showToast('请先配置模型 API Key 后再执行 AI 指令');
      return;
    }
    setInput('');
    push('user', message);
    setBusy(true);
    try {
      const history = [
        ...log
          .filter((l) => l.role === 'user' || l.role === 'assistant')
          .slice(-6)
          .map((l) => ({ role: l.role as 'user' | 'assistant', content: l.text })),
        { role: 'user' as const, content: message },
      ];
      const result = await askDirector(cfg, history, roomContext);
      push('assistant', result.reply);
      if (result.command) await runCommand(result.command);
    } catch (err) {
      push('error', `${(err as Error)?.message || '模型请求失败，请检查配置或网络'}`);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveConfig = () => {
    if (!draftCfg.apiKey.trim() || !draftCfg.baseUrl.trim() || !draftCfg.model.trim()) {
      showToast('接口地址、模型名与 API Key 均不能为空');
      return;
    }
    const clean: AiConfig = {
      ...draftCfg,
      baseUrl: draftCfg.baseUrl.trim(),
      model: draftCfg.model.trim(),
      apiKey: draftCfg.apiKey.trim(),
    };
    saveAiConfig(clean);
    setCfg(clean);
    setDraftCfg(clean);
    setView('studio');
    playActionSfx();
    showToast('模型配置已保存');
  };

  if (!isOpen) return null;

  const activeProvider = AI_PROVIDERS.find((p) => p.id === cfg.providerId);
  const durationSec = roomContext.durationSec;

  const actionIcon = (kind?: DirectorCommand['type']) => {
    switch (kind) {
      case 'pause':
        return <Pause className="w-3.5 h-3.5 text-[#2783FF]" />;
      case 'play':
        return <Play className="w-3.5 h-3.5 text-[#24B97B]" />;
      case 'skip':
        return <SkipForward className="w-3.5 h-3.5 text-[#6B62EC]" />;
      case 'seek':
        return <FastForward className="w-3.5 h-3.5 text-[#2783FF]" />;
      case 'enqueue':
        return <ListVideo className="w-3.5 h-3.5 text-[#F97A42]" />;
      default:
        return <Check className="w-3.5 h-3.5 text-[#1FBE86]" />;
    }
  };

  const headerControls = (
    <div className="flex items-center gap-1.5">
      {view === 'studio' && log.length > 0 && (
        <button
          type="button"
          onClick={() => {
            playTapSfx();
            setLog([]);
          }}
          className="w-8 h-8 candy-icon-btn flex items-center justify-center cursor-pointer"
          aria-label="清空记录"
        >
          <Trash2 className="w-3.5 h-3.5 stroke-[2.4]" />
        </button>
      )}
      <button
        type="button"
        onClick={() => {
          playTapSfx();
          setDraftCfg(cfg);
          setView(view === 'setup' ? 'studio' : 'setup');
        }}
        className={`h-8 px-3 rounded-full text-[11px] font-extrabold flex items-center gap-1 cursor-pointer ${
          view === 'setup' ? 'candy-tab-active' : 'candy-btn-soft'
        }`}
      >
        {view === 'setup' ? (
          <>
            <ArrowLeft className="w-3.5 h-3.5" />
            返回
          </>
        ) : (
          <>
            <Settings2 className="w-3.5 h-3.5" />
            模型
          </>
        )}
      </button>
    </div>
  );

  const footerContent =
    view === 'studio' ? (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit(input);
        }}
        className="space-y-1.5"
      >
        {detectedLink && (
          <div className="flex items-center gap-1.5 text-[11px] text-[#2783FF] font-bold px-1">
            <Link2 className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">已识别视频链接 · 发送后自动加入队列</span>
          </div>
        )}
        <div className="flex items-center gap-2">
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="输入 AI 指令或粘贴视频链接…"
            className="flex-1 min-w-0 h-10 px-3.5 rounded-full candy-input text-xs font-medium"
          />
          <button
            type="submit"
            disabled={busy || !input.trim()}
            className="candy-btn-next h-10 px-4 rounded-full text-xs font-extrabold flex items-center gap-1 disabled:opacity-45 shrink-0 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            执行
          </button>
        </div>
      </form>
    ) : (
      <div className="flex items-center justify-between gap-2">
        {cfg.apiKey ? (
          <button
            type="button"
            onClick={() => {
              clearAiConfig();
              const fresh = loadAiConfig();
              setCfg(fresh);
              setDraftCfg(fresh);
              showToast('已清除本机保存的密钥');
            }}
            className="h-10 px-3.5 rounded-full text-xs font-bold text-[#D24B62] bg-[#FFF0F3] cursor-pointer"
          >
            清除密钥
          </button>
        ) : (
          <div />
        )}
        <button
          type="button"
          onClick={handleSaveConfig}
          className="h-10 px-6 rounded-full candy-btn-start text-xs font-extrabold cursor-pointer"
        >
          保存配置
        </button>
      </div>
    );

  const bodyContent =
    view === 'setup' ? (
      <div className={`${embedded ? 'space-y-3.5' : 'p-4 space-y-4'}`}>
        <div>
          <div className="text-xs font-extrabold text-[#1E4CB6] mb-2">选择兼容服务商</div>
          <div className="grid grid-cols-2 gap-2">
            {AI_PROVIDERS.map((p) => {
              const active = draftCfg.providerId === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    playTapSfx();
                    setDraftCfg((prev) => ({
                      ...prev,
                      providerId: p.id,
                      baseUrl: p.baseUrl,
                      model: p.model,
                    }));
                  }}
                  className={`px-3 py-2.5 rounded-2xl text-left cursor-pointer ${
                    active ? 'candy-card-active' : 'candy-card'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold truncate">{p.name}</span>
                    {active && <Check className="w-3.5 h-3.5 shrink-0 stroke-[2.8]" />}
                  </div>
                  <div
                    className={`text-[10px] truncate mt-0.5 font-mono ${
                      active ? 'text-white/85' : 'text-[#708AC2]'
                    }`}
                  >
                    {p.model || '手动填写'}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-3">
          <label className="block">
            <span className="block text-xs font-bold text-[#3D5EA3] mb-1">接口地址 (Base URL)</span>
            <input
              value={draftCfg.baseUrl}
              onChange={(e) =>
                setDraftCfg((p) => ({ ...p, baseUrl: e.target.value, providerId: 'custom' }))
              }
              placeholder="https://api.deepseek.com/v1"
              className="w-full h-11 px-3.5 rounded-2xl candy-input text-xs font-mono"
            />
          </label>
          <label className="block">
            <span className="block text-xs font-bold text-[#3D5EA3] mb-1">模型名称</span>
            <input
              value={draftCfg.model}
              onChange={(e) => setDraftCfg((p) => ({ ...p, model: e.target.value }))}
              placeholder="deepseek-chat"
              className="w-full h-11 px-3.5 rounded-2xl candy-input text-xs font-mono"
            />
          </label>
          <label className="block">
            <span className="block text-xs font-bold text-[#3D5EA3] mb-1">API Key</span>
            <div className="relative">
              <input
                type={showKey ? 'text' : 'password'}
                value={draftCfg.apiKey}
                onChange={(e) => setDraftCfg((p) => ({ ...p, apiKey: e.target.value }))}
                placeholder="sk-..."
                className="w-full h-11 pl-3.5 pr-11 rounded-2xl candy-input text-xs font-mono"
              />
              <button
                type="button"
                onClick={() => setShowKey((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-[#6680B8] cursor-pointer"
                aria-label={showKey ? '隐藏密钥' : '显示密钥'}
              >
                {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </label>
        </div>

        <div className="flex items-start gap-2 p-3 rounded-2xl candy-surface text-[11px] text-[#5270AE] leading-relaxed">
          <KeyRound className="w-4 h-4 text-[#3170E3] mt-0.5 shrink-0" />
          <span>密钥仅保存在本机浏览器，服务端不落盘、不记录日志。</span>
        </div>
      </div>
    ) : (
      <div className={`${embedded ? 'space-y-3' : 'p-3.5 space-y-3.5'}`}>
        {/* Compact Live Cinema Monitor Strip */}
        <div className="rounded-3xl candy-card p-3 space-y-2.5">
          <div className="flex items-center gap-2.5">
            <div className="relative w-18 h-11 rounded-xl bg-[#182952] overflow-hidden shrink-0 flex items-center justify-center border border-white/60">
              {videoState.currentItem?.thumbnail ? (
                <img
                  src={videoState.currentItem.thumbnail}
                  alt={roomContext.currentTitle}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
              ) : (
                <Film className="w-5 h-5 text-[#86A4E4]" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-extrabold text-[#1D449B] truncate">
                {roomContext.currentTitle}
              </div>
              <div className="text-[11px] font-mono text-[#6680B8] mt-0.5 tabular-nums">
                {roomContext.isPlaying ? '播放中' : '已暂停'} · {formatClock(roomContext.elapsedSec)}
                {durationSec ? ` / ${formatClock(durationSec)}` : ''} · 队列 {videoState.queue.length}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                playActionSfx();
                onVideoControl(roomContext.isPlaying ? 'pause' : 'play', roomContext.elapsedSec);
                push(
                  'action',
                  roomContext.isPlaying ? '已手动暂停播放' : '已手动恢复播放',
                  roomContext.isPlaying ? 'pause' : 'play'
                );
              }}
              className="h-9 rounded-full candy-btn-soft text-xs font-extrabold flex items-center justify-center gap-1 cursor-pointer"
            >
              {roomContext.isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {roomContext.isPlaying ? '暂停' : '播放'}
            </button>
            <button
              type="button"
              onClick={() => {
                playActionSfx();
                onVideoControl('seek', 0);
                push('action', '已手动回到片头 00:00', 'seek');
              }}
              className="h-9 rounded-full candy-btn-soft text-xs font-extrabold flex items-center justify-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              重播
            </button>
            <button
              type="button"
              onClick={() => {
                playActionSfx();
                onSkipNext();
                push('action', '已手动跳过当前影片', 'skip');
              }}
              className="h-9 rounded-full candy-btn-soft text-xs font-extrabold flex items-center justify-center gap-1 cursor-pointer"
            >
              <SkipForward className="w-3.5 h-3.5" />
              下一部
            </button>
          </div>
        </div>

        {!cfg.apiKey && (
          <div className="p-3 rounded-2xl candy-surface flex items-center justify-between gap-2.5">
            <span className="text-[11px] font-semibold text-[#4666AA] leading-snug">
              配置 API Key 后可用自然语言指挥点播与控片
            </span>
            <button
              type="button"
              onClick={() => {
                playTapSfx();
                setDraftCfg(cfg);
                setView('setup');
              }}
              className="h-8 px-3 rounded-full candy-btn-next text-[11px] font-extrabold shrink-0 cursor-pointer"
            >
              去配置
            </button>
          </div>
        )}

        {/* Quick Command Chips or Live Log */}
        <div ref={listRef} className="space-y-3">
          {log.length === 0 ? (
            <div className="space-y-2">
              <div className="text-[11px] font-bold text-[#6E89C2] px-1">快捷 AI 点播指令</div>
              <div className="grid grid-cols-2 gap-2">
                {QUICK_COMMANDS.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      playTapSfx();
                      if (item.fillOnly) {
                        setInput(item.prompt);
                        inputRef.current?.focus();
                      } else {
                        void submit(item.prompt);
                      }
                    }}
                    className="candy-card px-3 py-2.5 rounded-2xl text-left text-xs font-bold text-[#1D449B] cursor-pointer disabled:opacity-50"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              {log.map((l) => {
                if (l.role === 'user') {
                  return (
                    <div key={l.id} className="flex flex-col items-end gap-0.5">
                      <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-gradient-to-r from-[#2C7EFF] via-[#6B62EC] to-[#B45CD9] text-white px-3.5 py-2 text-xs font-medium leading-relaxed">
                        {l.text}
                      </div>
                      <span className="text-[10px] text-[#7A94C8] font-mono tabular-nums">
                        {l.timeLabel}
                      </span>
                    </div>
                  );
                }
                if (l.role === 'action') {
                  return (
                    <div
                      key={l.id}
                      className="candy-card flex items-center justify-between gap-2 px-3 py-2 rounded-2xl text-xs text-[#2552AC]"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {actionIcon(l.actionKind)}
                        <span className="font-semibold truncate">{l.text}</span>
                      </div>
                      <span className="text-[10px] text-[#7A94C8] font-mono shrink-0">
                        {l.timeLabel}
                      </span>
                    </div>
                  );
                }
                if (l.role === 'error') {
                  return (
                    <div
                      key={l.id}
                      className="flex items-start justify-between gap-2 px-3 py-2 rounded-2xl border-2 border-[#F5B7C2] bg-[#FFF2F5] text-xs text-[#C63D56]"
                    >
                      <div className="flex items-start gap-1.5 min-w-0">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{l.text}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setDraftCfg(cfg);
                          setView('setup');
                        }}
                        className="text-[11px] font-bold underline shrink-0 cursor-pointer"
                      >
                        配置
                      </button>
                    </div>
                  );
                }
                return (
                  <div key={l.id} className="flex flex-col items-start gap-0.5">
                    <div className="max-w-[88%] rounded-2xl rounded-bl-sm candy-surface text-[#1D449B] px-3.5 py-2 text-xs font-medium leading-relaxed">
                      {l.text}
                    </div>
                    <span className="text-[10px] text-[#7A94C8] font-mono">导演 · {l.timeLabel}</span>
                  </div>
                );
              })}
              {busy && (
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full candy-surface text-xs font-semibold text-[#2E62C8]">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2783FF]" />
                  <span>解析指令中…</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );

  if (embedded) {
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="w-6 h-6 rounded-full bg-gradient-to-br from-[#4B7BFF] to-[#8B5CF6] flex items-center justify-center shrink-0">
              <Bot className="w-3.5 h-3.5 text-white" />
            </span>
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-[#1E4CB6] leading-tight">AI 影院导演</div>
              <div className="text-[10px] text-[#6B85BE] truncate">
                {cfg.apiKey
                  ? `${activeProvider?.name || '自定义模型'} · ${cfg.model}`
                  : '快捷控片 / 大模型自然语言点播'}
              </div>
            </div>
          </div>
          {headerControls}
        </div>

        {bodyContent}

        <div className="pt-2 border-t border-[#DCE7FF]">{footerContent}</div>
      </div>
    );
  }

  return (
    <MobileBottomSheet
      title="AI 影院导演台"
      subtitle={
        cfg.apiKey
          ? `${activeProvider?.name || '自定义模型'} · ${cfg.model}`
          : '支持快捷控片或接入大模型自然语言指挥'
      }
      icon={<Bot className="w-4.5 h-4.5 text-white" />}
      height="tall"
      onClose={onClose || (() => {})}
      headerRight={headerControls}
      footer={footerContent}
    >
      {bodyContent}
    </MobileBottomSheet>
  );
};
