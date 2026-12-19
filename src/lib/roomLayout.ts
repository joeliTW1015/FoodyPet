import { DECO_CATALOG } from '../data/catalog';
import type { PlacedRoomItem, RoomCoordinate } from '../types/models';

/**
 * 統一正面 1 點透視房間的木地板精準邊界（踢腳線位於底部 35%，物件底座落於 4%~26%）
 */
export const FLOOR_MIN_X = 14;
export const FLOOR_MAX_X = 86;
export const FLOOR_MIN_Y = 4;
export const FLOOR_MAX_Y = 26;
/** 寵物圖像較寬，走路時中心點保留左右邊界避免被房間裁切 */
export const PET_MIN_X = 22;
export const PET_MAX_X = 78;
export const PET_MIN_Y = 4;
export const PET_MAX_Y = 26;

export function clampFloorCoord(x: number, y: number): RoomCoordinate {
  return {
    x: Math.max(FLOOR_MIN_X, Math.min(FLOOR_MAX_X, Math.round(x * 10) / 10)),
    y: Math.max(FLOOR_MIN_Y, Math.min(FLOOR_MAX_Y, Math.round(y * 10) / 10)),
  };
}

export function clampPetCoord(x: number, y: number): RoomCoordinate {
  return {
    x: Math.max(PET_MIN_X, Math.min(PET_MAX_X, Math.round(x * 10) / 10)),
    y: Math.max(PET_MIN_Y, Math.min(PET_MAX_Y, Math.round(y * 10) / 10)),
  };
}

/**
 * 柔和偽 3D 地板透視縮放（僅依 Y 軸遠近變化，左右完全無變化）：
 * 前景下方 y=4% -> 1.04x；後景貼近牆腳 y=26% -> 0.90x（溫和自然不劇烈）
 */
export function getFloorDepthScale(y: number): number {
  const clampedY = Math.max(FLOOR_MIN_Y, Math.min(FLOOR_MAX_Y, y));
  const t = (clampedY - FLOOR_MIN_Y) / (FLOOR_MAX_Y - FLOOR_MIN_Y);
  return Math.round((1.04 - t * 0.14) * 1000) / 1000;
}

/**
 * 2.5D Painter's Algorithm 圖層深度（z-index）：
 * - 平鋪地毯（RUG）：永遠在最底層 z=5，讓寵物與所有立體物品自然站在地毯上。
 * - 立體物件（寵物、盆栽、玩具、設施）：y 越小（越靠前）zIndex 越高（範圍 15..55）。
 */
export function getFloorDepthZIndex(
  y: number,
  layer: 'RUG' | 'STANDING'
): number {
  if (layer === 'RUG') return 5;
  const clampedY = Math.max(0, Math.min(40, y));
  return Math.round(55 - clampedY);
}

/**
 * 檢查立體物件於目標座標是否與場景內其他立體物件重疊
 * （平鋪地毯可與任何立體物件共存；地毯之間則互相避免重疊）
 */
export function isOverlappingItems(
  itemId: string,
  x: number,
  y: number,
  others: PlacedRoomItem[],
  ignoreInstanceId?: string
): boolean {
  const meta = DECO_CATALOG[itemId];
  if (!meta || meta.layer === 'WALL') return false;

  for (const other of others) {
    if (other.instanceId === ignoreInstanceId) continue;
    const otherMeta = DECO_CATALOG[other.itemId];
    if (!otherMeta || otherMeta.layer !== meta.layer) continue;

    const minDx = meta.footprint.rx + otherMeta.footprint.rx;
    const minDy = meta.footprint.ry + otherMeta.footprint.ry;
    const dx = Math.abs(x - other.x);
    const dy = Math.abs(y - other.y);

    if (dx < minDx && dy < minDy) {
      return true;
    }
  }
  return false;
}

/**
 * 為新擺放或拖曳放開的物件尋找最接近且不重疊的合法地板座標
 */
export function findNonOverlappingSpot(
  itemId: string,
  existing: PlacedRoomItem[],
  preferred?: RoomCoordinate,
  ignoreInstanceId?: string
): RoomCoordinate {
  const meta = DECO_CATALOG[itemId];
  const basePref = preferred ?? meta?.defaultSpot ?? { x: 50, y: 12 };
  const clampedPref = clampFloorCoord(basePref.x, basePref.y);

  if (
    !isOverlappingItems(
      itemId,
      clampedPref.x,
      clampedPref.y,
      existing,
      ignoreInstanceId
    )
  ) {
    return clampedPref;
  }

  // Spiral search around preferred point for closest valid floor coordinate
  for (let radius = 6; radius <= 54; radius += 5) {
    for (let angleDeg = 0; angleDeg < 360; angleDeg += 30) {
      const rad = (angleDeg * Math.PI) / 180;
      const cx = clampedPref.x + Math.cos(rad) * radius;
      const cy = clampedPref.y + Math.sin(rad) * (radius * 0.35);
      const cand = clampFloorCoord(cx, cy);
      if (
        !isOverlappingItems(
          itemId,
          cand.x,
          cand.y,
          existing,
          ignoreInstanceId
        )
      ) {
        return cand;
      }
    }
  }

  // Fallback grid scan
  for (let y = FLOOR_MIN_Y + 2; y <= FLOOR_MAX_Y - 1; y += 4) {
    for (let x = FLOOR_MIN_X + 2; x <= FLOOR_MAX_X - 2; x += 8) {
      if (!isOverlappingItems(itemId, x, y, existing, ignoreInstanceId)) {
        return { x, y };
      }
    }
  }

  return clampedPref;
}
