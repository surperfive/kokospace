import type { MapOcclusionProp } from '../types/metaverse';

export interface DepthActor {
  id: string;
  x: number;
  /** 角色/NPC 实际脚底落地 Y（玩家为 p.y + 16，NPC 为 pose.y + 2） */
  footY: number;
  isSitting?: boolean;
  seatId?: string | null;
}

export type DepthRenderEntry =
  | { kind: 'actor'; id: string; baseY: number }
  | { kind: 'prop'; id: string; prop: MapOcclusionProp; baseY: number };

/**
 * 计算斜向或水平摆件在指定水平坐标 x 处的前后分界 Y（线段两端钳制）。
 */
export function evalPropBaselineY(prop: MapOcclusionProp, x: number): number {
  const { x1, y1, x2, y2 } = prop.sortLine;
  const dx = x2 - x1;
  if (Math.abs(dx) < 1e-4) return (y1 + y2) * 0.5;
  const t = Math.max(0, Math.min(1, (x - x1) / dx));
  return y1 + (y2 - y1) * t;
}

/**
 * 判定角色是否位于摆件后方（应当被该摆件遮挡）。
 * 若角色正坐在此摆件绑定的座位上，则始终处于摆件前方（坐在垫子/沙发上而不被靠背埋住）。
 */
export function isActorBehindProp(actor: DepthActor, prop: MapOcclusionProp): boolean {
  if (actor.isSitting && actor.seatId && prop.seatIds?.includes(actor.seatId)) {
    return false;
  }
  return actor.footY < evalPropBaselineY(prop, actor.x);
}

/**
 * 判断角色与摆件在屏幕投影范围上是否可能产生遮挡交集。
 * 仅对空间相近的对添加拓扑约束，彻底避免远距离斜向物体之间的虚假环路。
 */
function canActorOverlapProp(actor: DepthActor, prop: MapOcclusionProp): boolean {
  const marginX = 160;
  const marginTop = 90;
  const marginBottom = 260;
  return (
    actor.x >= prop.x - marginX &&
    actor.x <= prop.x + prop.width + marginX &&
    actor.footY >= prop.y - marginTop &&
    actor.footY <= prop.y + prop.height + marginBottom
  );
}

/**
 * 纯函数：基于斜向基准线构建 2.5D 画家算法绘制序列（拓扑排序 + baseY 优先队列）。
 * 同一帧中，站在斜向沙发左后方的玩家被沙发遮挡、站在右前方的玩家显示在沙发前方，二者互不冲突。
 */
export function buildDepthRenderOrder(
  actors: DepthActor[],
  props: MapOcclusionProp[]
): DepthRenderEntry[] {
  const nodes: DepthRenderEntry[] = [
    ...actors.map((a): DepthRenderEntry => ({ kind: 'actor', id: a.id, baseY: a.footY })),
    ...props.map((p): DepthRenderEntry => ({ kind: 'prop', id: p.id, prop: p, baseY: p.layerOrderY })),
  ];

  const n = nodes.length;
  if (n <= 1) return nodes;

  const adj: number[][] = Array.from({ length: n }, () => []);
  const indeg = new Int32Array(n);

  const addEdge = (u: number, v: number) => {
    adj[u].push(v);
    indeg[v] += 1;
  };

  const actorCount = actors.length;

  // 1. 仅在水平投影可能重叠的近距角色之间建立脚底 Y 约束，避免跨宽大斜向沙发产生虚假环路
  for (let i = 0; i < actorCount; i++) {
    for (let j = i + 1; j < actorCount; j++) {
      const a = actors[i];
      const b = actors[j];
      if (Math.abs(a.x - b.x) > 220) continue;
      if (a.footY < b.footY || (a.footY === b.footY && a.id < b.id)) {
        addEdge(i, j);
      } else {
        addEdge(j, i);
      }
    }
  }

  // 2. 摆件之间按 layerOrderY 排序
  for (let i = 0; i < props.length; i++) {
    for (let j = i + 1; j < props.length; j++) {
      const pi = actorCount + i;
      const pj = actorCount + j;
      if (
        props[i].layerOrderY < props[j].layerOrderY ||
        (props[i].layerOrderY === props[j].layerOrderY && props[i].id < props[j].id)
      ) {
        addEdge(pi, pj);
      } else {
        addEdge(pj, pi);
      }
    }
  }

  // 3. 角色与空间相近摆件之间按精确斜向基准线建立前后约束
  for (let i = 0; i < actorCount; i++) {
    const actor = actors[i];
    for (let j = 0; j < props.length; j++) {
      const prop = props[j];
      if (!canActorOverlapProp(actor, prop)) continue;
      const pj = actorCount + j;
      if (isActorBehindProp(actor, prop)) {
        // 先画角色，再画摆件 -> 摆件遮挡角色
        addEdge(i, pj);
      } else {
        // 先画摆件，再画角色 -> 角色显示在摆件前方
        addEdge(pj, i);
      }
    }
  }

  // 4. Kahn 拓扑排序（就绪节点按 baseY 从小到大弹出；极少数几何环路按剩余最小 baseY 优雅破环）
  const placed = new Uint8Array(n);
  const result: DepthRenderEntry[] = [];

  for (let step = 0; step < n; step++) {
    let pick = -1;
    // 优先选入度为 0 且 baseY 最小的节点
    for (let k = 0; k < n; k++) {
      if (placed[k] || indeg[k] !== 0) continue;
      if (
        pick === -1 ||
        nodes[k].baseY < nodes[pick].baseY ||
        (nodes[k].baseY === nodes[pick].baseY && nodes[k].id < nodes[pick].id)
      ) {
        pick = k;
      }
    }
    // 破环兜底
    if (pick === -1) {
      for (let k = 0; k < n; k++) {
        if (placed[k]) continue;
        if (
          pick === -1 ||
          nodes[k].baseY < nodes[pick].baseY ||
          (nodes[k].baseY === nodes[pick].baseY && nodes[k].id < nodes[pick].id)
        ) {
          pick = k;
        }
      }
    }
    placed[pick] = 1;
    result.push(nodes[pick]);
    for (const nxt of adj[pick]) {
      indeg[nxt] -= 1;
    }
  }

  return result;
}

export interface CollisionMapLike {
  worldWidth: number;
  worldHeight: number;
  obstacles: Array<{ x: number; y: number; width: number; height: number }>;
}

/**
 * 纯函数：判断世界坐标 (nx, ny) 是否触发地图边界或家具/摆件底座碰撞。
 * 供 MetaverseCanvas 实时移动与单元测试共用，确保 2.5D 遮挡基线与碰撞底座严格对齐。
 */
export function isPointBlockedByObstacles(
  nx: number,
  ny: number,
  theme: CollisionMapLike
): boolean {
  if (nx < 85 || nx > theme.worldWidth - 85 || ny < 120 || ny > theme.worldHeight - 85) {
    return true;
  }
  for (const obs of theme.obstacles) {
    if (
      nx > obs.x - 16 &&
      nx < obs.x + obs.width + 16 &&
      ny > obs.y - 12 &&
      ny < obs.y + obs.height + 18
    ) {
      return true;
    }
  }
  return false;
}

