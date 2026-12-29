export type Activity = { dates: number[]; words: number };

function calendarDay(date: Date) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
}

export function progress(activity: Activity, now = new Date()) {
  const today = calendarDay(now);
  const days = new Map<number, number>();
  for (const timestamp of activity.dates) {
    const day = calendarDay(new Date(timestamp));
    days.set(day, (days.get(day) ?? 0) + 1);
  }
  let best = 0,
    streak = 0;
  for (const day of days.keys()) {
    if (days.has(day - 1)) continue;
    let end = day;
    while (days.has(end + 1)) end++;
    const length = end - day + 1;
    best = Math.max(best, length);
    if (end >= today - 1) streak = length;
  }
  const week = Array.from({ length: 7 }, (_, i) => ({
    date: new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6 + i, 12),
    count: days.get(today - 6 + i) ?? 0,
  }));
  return {
    week,
    best,
    streak,
    active: week.filter((d) => d.count > 0).length,
    total: activity.dates.length,
    words: activity.words,
    today: days.has(today),
  };
}
