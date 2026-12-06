import { AvatarConfig } from '../types/metaverse';
import { resolveRigMotion, solveAvatarPose } from './avatarPose';
import { drawPaperDollAvatar } from './avatarPaperDoll';
import {
  clampSpeechBubblePlacement,
  computeSpeechBubbleLayout,
  type SpeechBubbleViewportBounds,
} from './chatBubble';

export { deriveChibiPalette, solveAvatarPose } from './avatarPose';

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r);
  } else {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }
}

/** 绘制带底部可定位尖角的圆角对话气泡（一体闭合路径，描边无接缝） */
function speechBubblePath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  tailHalfW: number,
  tailH: number,
  tailX = x + w / 2
) {
  const radius = Math.min(r, w / 2 - tailHalfW - 2, h / 2);
  const minCx = x + radius + tailHalfW;
  const maxCx = x + w - radius - tailHalfW;
  const cx = maxCx >= minCx ? Math.max(minCx, Math.min(maxCx, tailX)) : x + w / 2;
  const bottom = y + h;
  const right = x + w;

  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(right - radius, y);
  ctx.quadraticCurveTo(right, y, right, y + radius);
  ctx.lineTo(right, bottom - radius);
  ctx.quadraticCurveTo(right, bottom, right - radius, bottom);
  ctx.lineTo(cx + tailHalfW, bottom);
  ctx.quadraticCurveTo(cx + tailHalfW * 0.45, bottom + tailH * 0.45, cx, bottom + tailH);
  ctx.quadraticCurveTo(cx - tailHalfW * 0.45, bottom + tailH * 0.45, cx - tailHalfW, bottom);
  ctx.lineTo(x + radius, bottom);
  ctx.quadraticCurveTo(x, bottom, x, bottom - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export interface DrawSpeechBubbleOptions {
  text: string;
  x: number;
  y: number;
  worldScale?: number;
  hairStyle?: AvatarConfig['hairStyle'];
  isMe?: boolean;
  alpha?: number;
  rise?: number;
  /** 头顶有举人/举NPC时的额外上移像素，避免与头顶角色重叠 */
  extraLiftPx?: number;
  /** 可视视口边界（世界坐标），用于将气泡约束在画面内永不被边缘裁切 */
  viewBounds?: SpeechBubbleViewportBounds;
  edgePad?: number;
}

/**
 * 独立顶层气泡绘制函数：可直接在高于角色、摆件与 HUD 的专属顶层画布上渲染，确保永不被遮挡。
 */
export function drawSpeechBubble(
  ctx: CanvasRenderingContext2D,
  opts: DrawSpeechBubbleOptions
): void {
  const {
    text,
    x,
    y,
    worldScale = 1,
    hairStyle,
    isMe = false,
    alpha = 1,
    rise = 0,
    extraLiftPx = 0,
    viewBounds,
    edgePad = 14,
  } = opts;

  if (!text || alpha <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = alpha;

  const previewFontPx = worldScale >= 2.2 ? 27 : worldScale > 1.35 ? 22 : 18;
  ctx.font = `600 ${previewFontPx}px "Plus Jakarta Sans", "PingFang SC", "Microsoft YaHei", sans-serif`;

  const layout = computeSpeechBubbleLayout(text, worldScale, (seg) => ctx.measureText(seg).width);
  if (layout.lines.length > 0) {
    const { width: bw, height: bh, metrics, lines } = layout;
    ctx.font = `600 ${metrics.fontSize}px "Plus Jakarta Sans", "PingFang SC", "Microsoft YaHei", sans-serif`;

    const headHeight = hairStyle === 'wuxia' ? 86 : 78;
    const anchorHeadTopY = y + 10 - headHeight * worldScale - extraLiftPx - rise;
    const { left, top, tailX } = clampSpeechBubblePlacement(
      x,
      anchorHeadTopY,
      layout,
      viewBounds,
      edgePad
    );

    // 柔和磨砂玻璃质感渐变底色 + 悬浮阴影
    ctx.save();
    ctx.shadowColor = isMe ? 'rgba(72, 86, 214, 0.28)' : 'rgba(26, 40, 86, 0.24)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 6;
    const fillGrad = ctx.createLinearGradient(left, top, left + bw, top + bh);
    fillGrad.addColorStop(0, 'rgba(255, 255, 255, 0.88)');
    fillGrad.addColorStop(1, 'rgba(238, 244, 255, 0.78)');
    ctx.fillStyle = fillGrad;
    speechBubblePath(
      ctx,
      left,
      top,
      bw,
      bh,
      metrics.borderRadius,
      metrics.tailHalfWidth,
      metrics.tailHeight,
      tailX
    );
    ctx.fill();
    ctx.restore();

    // 蓝紫渐变边框（与整体磨砂玻璃 UI 统一）
    speechBubblePath(
      ctx,
      left,
      top,
      bw,
      bh,
      metrics.borderRadius,
      metrics.tailHalfWidth,
      metrics.tailHeight,
      tailX
    );
    const borderGrad = ctx.createLinearGradient(left, top, left + bw, top + bh);
    if (isMe) {
      borderGrad.addColorStop(0, '#4B7BFF');
      borderGrad.addColorStop(0.52, '#735DF9');
      borderGrad.addColorStop(1, '#A855F7');
    } else {
      borderGrad.addColorStop(0, 'rgba(75, 123, 255, 0.86)');
      borderGrad.addColorStop(0.55, 'rgba(129, 140, 248, 0.8)');
      borderGrad.addColorStop(1, 'rgba(255, 255, 255, 0.94)');
    }
    ctx.strokeStyle = borderGrad;
    ctx.lineWidth = worldScale >= 2.2 ? 2.6 : 2;
    ctx.stroke();

    // 多行居中文字
    ctx.fillStyle = '#1D3168';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const totalTextH = lines.length * metrics.lineHeight;
    const firstLineCenterY = top + (bh - totalTextH) / 2 + metrics.lineHeight / 2;
    const textCenterX = left + bw / 2;
    lines.forEach((line, idx) => {
      ctx.fillText(line, textCenterX, firstLineCenterY + idx * metrics.lineHeight);
    });
  }

  ctx.restore();
}

/* ─────────────────────────── 公共接口 ─────────────────────────── */

export interface DrawChibiOptions {
  avatar: AvatarConfig;
  x: number;
  y: number;
  dir: 'down' | 'up' | 'left' | 'right';
  isMoving: boolean;
  isSitting: boolean;
  isMicOn: boolean;
  isBroadcasting: boolean;
  isHost: boolean;
  isMe: boolean;
  name: string;
  timeMs: number;
  speakingLevel?: number;
  chatBubble?: string;
  chatBubbleAlpha?: number;
  chatBubbleRise?: number;
  hideShadow?: boolean;
  hideName?: boolean;
  isCarrying?: boolean;
  /** 可选实例标识（如 player.id / 'avatar-preview'），用于启停平滑过渡 */
  rigKey?: string;
  /** 世界画布中的角色缩放倍数（脚底锚定缩放，名牌与气泡保持清晰克制尺寸） */
  worldScale?: number;
  /** 为 true 时跳过角色内联气泡绘制，交由最顶层独立气泡画布统一置顶渲染 */
  skipSpeechBubble?: boolean;
}

/**
 * 纯 3 层可替换 PNG 精灵渲染入口（已彻底移除 SVG / 矢量角色绘制）：
 * 每一帧均由「服装与身体」「头部与五官」「发型与帽子」三个独立 PNG 图层实时合成，
 * 任意一层均可自由切换内置素材、改色或上传自定义 PNG 替换。
 */
export function drawChibiAvatar(ctx: CanvasRenderingContext2D, opts: DrawChibiOptions) {
  const {
    avatar,
    x,
    y,
    dir,
    isMoving,
    isSitting,
    isMicOn,
    isBroadcasting,
    isHost,
    isMe,
    name,
    timeMs,
    speakingLevel = 0,
    chatBubble,
    chatBubbleAlpha = 1,
    chatBubbleRise = 0,
    hideShadow = false,
    hideName = false,
    isCarrying = false,
    rigKey,
    worldScale = 1,
    skipSpeechBubble = false,
  } = opts;

  const { phase, walkW, carryW } = resolveRigMotion(rigKey, timeMs, isMoving, isCarrying);
  const pose = solveAvatarPose(dir, timeMs, phase, walkW, carryW, isSitting);
  const isSide = dir === 'left' || dir === 'right';

  ctx.save();
  ctx.translate(x, y);

  // 脚底锚定缩放：角色躯体、阴影与脉冲光环同步放大，脚底稳稳贴合地面坐标
  ctx.save();
  if (worldScale !== 1) {
    ctx.translate(0, 16);
    ctx.scale(worldScale, worldScale);
    ctx.translate(0, -16);
  }

  // 1. 语音 / 舞台广播脉冲光环
  if (isBroadcasting) {
    const pulse = (Math.sin(timeMs / 240) + 1) * 0.5;
    ctx.beginPath();
    ctx.ellipse(0, 15, 29 + pulse * 10, 14 + pulse * 5, 0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 90, 54, 0.55)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  } else if (isMicOn && speakingLevel > 0.05) {
    ctx.beginPath();
    ctx.ellipse(0, 15, 24 + speakingLevel * 10, 12 + speakingLevel * 5, 0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.65)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // 2. 地面柔和阴影
  if (!hideShadow) {
    ctx.save();
    ctx.fillStyle = 'rgba(35, 30, 41, 0.16)';
    const sh = pose.shadowScale;
    const rxMain = (isSitting ? 18.5 : isSide ? 15 : 17) * sh;
    ctx.beginPath();
    ctx.ellipse(0, 16, rxMain, 5.6 * sh, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 3. 3 层独立 PNG 纸娃娃实时合成渲染
  drawPaperDollAvatar(
    ctx,
    avatar,
    dir,
    isMoving,
    isSitting,
    isCarrying,
    timeMs,
    pose.rootBouncePx,
    pose.rootSx,
    pose.rootSy
  );
  ctx.restore();

  // 4. 名牌（保持清晰易读比例，贴合放大后的脚底阴影下方）
  if (!hideName) {
    const label = `${isHost ? '★ ' : ''}${name}${isMe ? ' (我)' : ''}`;
    const nameFontPx = worldScale >= 2.2 ? 15 : worldScale > 1.35 ? 13 : 11;
    ctx.font = `600 ${nameFontPx}px "Plus Jakarta Sans", "PingFang SC", sans-serif`;
    const tw = ctx.measureText(label).width;
    const boxW = tw + (isMicOn ? 26 : 18);
    const boxH = worldScale >= 2.2 ? 26 : worldScale > 1.35 ? 24 : 20;
    const nameTopY = 23 + Math.round((worldScale - 1) * 8);

    ctx.fillStyle = isMe ? 'rgba(24, 24, 27, 0.88)' : 'rgba(255, 255, 255, 0.94)';
    roundRectPath(ctx, -boxW / 2, nameTopY, boxW, boxH, 8);
    ctx.fill();
    ctx.strokeStyle = isMe ? '#18181B' : 'rgba(24, 24, 27, 0.14)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = isMe ? '#FFFFFF' : '#18181B';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, isMicOn ? -4 : 0, nameTopY + boxH / 2 + 0.5);

    if (isMicOn) {
      ctx.fillStyle = isBroadcasting ? '#FF5A36' : '#10B981';
      ctx.beginPath();
      ctx.arc(boxW / 2 - 9, nameTopY + boxH / 2, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 5. 头顶聊天气泡（若未交由顶层气泡画布统一置顶绘制，则在此直接绘制）
  if (!skipSpeechBubble && chatBubble && chatBubbleAlpha > 0.01) {
    drawSpeechBubble(ctx, {
      text: chatBubble,
      x: 0,
      y: 0,
      worldScale,
      hairStyle: avatar.hairStyle,
      isMe,
      alpha: chatBubbleAlpha,
      rise: chatBubbleRise,
    });
  }

  ctx.restore();
}
