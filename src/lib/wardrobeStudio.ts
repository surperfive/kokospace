import type { PreviewPoseMode } from '../components/AvatarPreviewCanvas';

export type WardrobeTab = 'preset' | 'hair' | 'eyes' | 'outfit';
export type WardrobeSwatchKind = 'skin' | 'hair' | 'outfit';
export type WardrobeDirection = 'down' | 'left' | 'right' | 'up';

export function getDefaultSwatchKindForTab(tab: WardrobeTab): WardrobeSwatchKind {
  if (tab === 'hair') return 'hair';
  if (tab === 'outfit') return 'outfit';
  return 'skin';
}

const POSE_ORDER: readonly PreviewPoseMode[] = ['idle', 'walk', 'carry'];

export function getNextPreviewPose(current: PreviewPoseMode): PreviewPoseMode {
  const idx = POSE_ORDER.indexOf(current);
  return POSE_ORDER[(idx + 1) % POSE_ORDER.length];
}

export function getPreviewPoseLabel(pose: PreviewPoseMode): string {
  switch (pose) {
    case 'walk':
      return '行走';
    case 'carry':
      return '举起';
    default:
      return '待机';
  }
}

export const WARDROBE_DPAD_ARROWS: ReadonlyArray<{
  dir: WardrobeDirection;
  label: string;
  positionClass: string;
  trianglePoints: string;
}> = [
  {
    dir: 'up',
    label: '朝向：背面',
    positionClass: 'top-[4px] left-1/2 -translate-x-1/2 w-[26px] h-[20px]',
    trianglePoints: '13,3 22,16 4,16',
  },
  {
    dir: 'down',
    label: '朝向：正面',
    positionClass: 'bottom-[4px] left-1/2 -translate-x-1/2 w-[26px] h-[20px]',
    trianglePoints: '4,4 22,4 13,17',
  },
  {
    dir: 'left',
    label: '朝向：左侧',
    positionClass: 'left-[4px] top-1/2 -translate-y-1/2 w-[20px] h-[26px]',
    trianglePoints: '3,13 16,4 16,22',
  },
  {
    dir: 'right',
    label: '朝向：右侧',
    positionClass: 'right-[4px] top-1/2 -translate-y-1/2 w-[20px] h-[26px]',
    trianglePoints: '4,4 17,13 4,22',
  },
];
