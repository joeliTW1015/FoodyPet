/**
 * 以使用者本地時區產生 YYYY-MM-DD 日期字串。
 * 避免使用 toISOString() 造成台灣時區凌晨時日期變成前一天。
 */
export function toLocalDateStr(now: number = Date.now()): string {
  const d = new Date(now);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
