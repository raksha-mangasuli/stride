export function formatDuration(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = h > 0 ? String(m).padStart(2, '0') : String(m);
  const ss = String(sec).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function paceSecPerKm(distanceM: number, durationSec: number): number | null {
  if (distanceM < 50 || durationSec <= 0) return null;
  return durationSec / (distanceM / 1000);
}

export function formatPace(distanceM: number, durationSec: number): string {
  const pace = paceSecPerKm(distanceM, durationSec);
  if (pace === null || pace > 3600) return '--:--';
  return formatDuration(pace);
}

export function formatKm(distanceM: number, digits = 2): string {
  return (distanceM / 1000).toFixed(digits);
}

export function formatWhen(ms: number, now = Date.now()): string {
  const d = new Date(ms);
  const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const startOfDay = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diffDays = Math.round((startOfDay(new Date(now)) - startOfDay(d)) / 86400000);
  if (diffDays === 0) return `Today, ${time}`;
  if (diffDays === 1) return `Yesterday, ${time}`;
  const date = d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
  return `${date}, ${time}`;
}
