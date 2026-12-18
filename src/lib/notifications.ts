import type { FrequencyTier } from '../types/models';
import { getBasePeriodHours } from '../engine/petEngine';

export function isNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export async function requestNotificationPermission(): Promise<NotificationPermission> {
  if (!isNotificationSupported()) return 'denied';
  if (Notification.permission === 'granted') return 'granted';
  return Notification.requestPermission();
}

export function maybeSendGentleReminder(params: {
  enabled: boolean;
  frequencyTier: FrequencyTier;
  lastMealTimestamp: number;
  lastRemindedAt: number;
  petName: string;
}): number | null {
  if (!params.enabled || !isNotificationSupported()) return null;
  if (Notification.permission !== 'granted') return null;

  const now = Date.now();
  const thresholdMs = getBasePeriodHours(params.frequencyTier) * 3600_000;
  const sinceMeal = now - params.lastMealTimestamp;
  const sinceRemind = now - params.lastRemindedAt;

  // Send gentle reminder only when past target interval and at least 4h since last reminder
  if (sinceMeal >= thresholdMs && sinceRemind >= 4 * 3600_000) {
    try {
      new Notification('FoodyPet 食光萌寵 🌿', {
        body: `${params.petName}正在房間等你分享今天吃的好料喔！拍一張照就能拿食光幣～`,
        icon: '/icons/icon-192.png',
        badge: '/icons/icon-192.png',
      });
      return now;
    } catch {
      return null;
    }
  }
  return null;
}
