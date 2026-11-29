/**
 * Computes the UTC start and end Date boundaries for a user's local calendar day.
 *
 * @param dateStr - YYYY-MM-DD in the user's local timezone (defaults to today in UTC/offset)
 * @param tzOffsetMinutes - Client's `new Date().getTimezoneOffset()` (UTC - local, e.g., -330 for IST)
 */
export function getLocalDayBounds(dateStr?: string, tzOffsetMinutes = 0): {
  dateLabel: string;
  startUtc: Date;
  endUtc: Date;
} {
  const safeOffset = Number.isFinite(tzOffsetMinutes)
    ? Math.max(-840, Math.min(840, Math.trunc(tzOffsetMinutes)))
    : 0;

  let year: number;
  let month: number;
  let day: number;

  if (dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const [y, m, d] = dateStr.split('-').map(Number);
    year = y;
    month = m;
    day = d;
  } else {
    // Shift current UTC instant by -tzOffsetMinutes to read local calendar date
    const shifted = new Date(Date.now() - safeOffset * 60_000);
    year = shifted.getUTCFullYear();
    month = shifted.getUTCMonth() + 1;
    day = shifted.getUTCDate();
  }

  // Local midnight in UTC: Date.UTC(y, m-1, d) + tzOffsetMinutes
  const startMs = Date.UTC(year, month - 1, day, 0, 0, 0, 0) + safeOffset * 60_000;
  const endMs = startMs + 24 * 60 * 60 * 1000;

  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    dateLabel: `${year}-${pad(month)}-${pad(day)}`,
    startUtc: new Date(startMs),
    endUtc: new Date(endMs),
  };
}

/**
 * Computes how many whole seconds of a time log fall within [windowStart, windowEnd).
 */
export function calculateOverlapSeconds(
  startedAtIso: string,
  endedAtIso: string | null,
  windowStart: Date,
  windowEnd: Date,
  now: Date = new Date()
): number {
  const logStart = new Date(startedAtIso).getTime();
  const logEnd = endedAtIso ? new Date(endedAtIso).getTime() : now.getTime();
  const overlapStart = Math.max(logStart, windowStart.getTime());
  const overlapEnd = Math.min(logEnd, windowEnd.getTime());
  if (overlapEnd <= overlapStart) {
    return 0;
  }
  return Math.floor((overlapEnd - overlapStart) / 1000);
}
