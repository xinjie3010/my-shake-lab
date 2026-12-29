/**
 * Timezone helpers defaulting to Asia/Kuala_Lumpur (UTC+8)
 */

export const DEFAULT_TIMEZONE = 'Asia/Kuala_Lumpur';

export function getLocalDateString(date = new Date(), timeZone = DEFAULT_TIMEZONE): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
    const m = parts.find((p) => p.type === 'month')?.value ?? '01';
    const d = parts.find((p) => p.type === 'day')?.value ?? '01';
    return `${y}-${m}-${d}`;
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export function getLocalTimeString(date = new Date(), timeZone = DEFAULT_TIMEZONE): string {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(date);
    const h = parts.find((p) => p.type === 'hour')?.value ?? '08';
    const min = parts.find((p) => p.type === 'minute')?.value ?? '00';
    return `${h === '24' ? '00' : h}:${min}`;
  } catch {
    return '08:00';
  }
}

/**
 * Combines YYYY-MM-DD and HH:mm in Asia/Kuala_Lumpur (or configured timezone) into an ISO timestamp.
 */
export function localDateTimeToISO(
  dateStr: string,
  timeStr: string,
  timeZone = DEFAULT_TIMEZONE
): string {
  // For Asia/Kuala_Lumpur (fixed +08:00, no DST), construct exact +08:00 offset
  if (timeZone === 'Asia/Kuala_Lumpur' || timeZone === 'Asia/Singapore') {
    const parsed = new Date(`${dateStr}T${timeStr}:00+08:00`);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString();
    }
  }
  const fallback = new Date(`${dateStr}T${timeStr}:00`);
  return Number.isNaN(fallback.getTime()) ? new Date().toISOString() : fallback.toISOString();
}

export function formatDateDisplay(
  isoOrDate: string | null | undefined,
  language: 'en' | 'zh' = 'en',
  timeZone = DEFAULT_TIMEZONE
): string {
  if (!isoOrDate) return language === 'zh' ? '尚未记录' : 'Never';
  const d = isoOrDate.length === 10 ? new Date(`${isoOrDate}T00:00:00+08:00`) : new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return isoOrDate;
  return new Intl.DateTimeFormat(language === 'zh' ? 'zh-MY' : 'en-MY', {
    timeZone,
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(d);
}

export function formatDateTimeDisplay(
  iso: string | null | undefined,
  language: 'en' | 'zh' = 'en',
  timeZone = DEFAULT_TIMEZONE
): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(language === 'zh' ? 'zh-MY' : 'en-MY', {
    timeZone,
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function daysUntilDate(targetDateStr: string | null, todayDateStr?: string): number | null {
  if (!targetDateStr) return null;
  const today = todayDateStr ?? getLocalDateString();
  const a = new Date(`${today}T00:00:00Z`).getTime();
  const b = new Date(`${targetDateStr}T00:00:00Z`).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}
