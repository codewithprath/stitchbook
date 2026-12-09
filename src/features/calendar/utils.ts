import type { FestivalDate } from "@/features/settings/types";

export type LoadLevel = "none" | "light" | "medium" | "heavy";

export function getTodayIST(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function addDaysISO(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function getLoadLevel(count: number, maxPerDay: number): LoadLevel {
  if (count <= 0) return "none";
  if (count >= maxPerDay) return "heavy";
  if (count >= Math.max(3, Math.ceil(maxPerDay * 0.5))) return "medium";
  return "light";
}

export function getNearestLighterDates(
  targetIso: string,
  loadMap: Record<string, number>,
  maxPerDay: number,
  festivalDates: FestivalDate[],
  limit = 3
): Array<{ date: string; load: number }> {
  const todayIso = getTodayIST();
  const festivalSet = new Set(festivalDates.map((f) => f.date));
  const candidates: Array<{ date: string; load: number }> = [];

  // Check nearby dates (-2, -1, +1, +2, ... up to +30)
  const offsets = [-2, -1, ...Array.from({ length: 30 }, (_, i) => i + 1)];
  for (const offset of offsets) {
    const candidate = addDaysISO(targetIso, offset);
    if (candidate < todayIso) continue;
    if (festivalSet.has(candidate)) continue;
    const load = loadMap[candidate] ?? 0;
    if (load < maxPerDay) {
      candidates.push({ date: candidate, load });
      if (candidates.length >= limit) break;
    }
  }

  return candidates.sort((a, b) => a.date.localeCompare(b.date));
}

export function getMonthGridDays(
  year: number,
  monthIndex: number
): Array<{ iso: string; day: number; inMonth: boolean }> {
  const firstDay = new Date(Date.UTC(year, monthIndex, 1));
  const startDow = firstDay.getUTCDay(); // 0 = Sun
  const startDate = new Date(Date.UTC(year, monthIndex, 1 - startDow));

  const days: Array<{ iso: string; day: number; inMonth: boolean }> = [];
  for (let i = 0; i < 42; i++) {
    const cur = new Date(startDate.getTime() + i * 86_400_000);
    days.push({
      iso: cur.toISOString().slice(0, 10),
      day: cur.getUTCDate(),
      inMonth: cur.getUTCMonth() === monthIndex,
    });
  }
  return days;
}

export function getWeekDays(
  anchorIso: string
): Array<{ iso: string; day: number; weekday: string }> {
  const [y, m, d] = anchorIso.split("-").map(Number);
  const anchor = new Date(Date.UTC(y, m - 1, d));
  const dow = anchor.getUTCDay();
  const start = new Date(anchor.getTime() - dow * 86_400_000);

  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const result: Array<{ iso: string; day: number; weekday: string }> = [];
  for (let i = 0; i < 7; i++) {
    const cur = new Date(start.getTime() + i * 86_400_000);
    result.push({
      iso: cur.toISOString().slice(0, 10),
      day: cur.getUTCDate(),
      weekday: weekdays[cur.getUTCDay()],
    });
  }
  return result;
}

