/**
 * Shared utility for report date-range calculation.
 * Used by /api/reports/preview and /api/reports/export.
 */
export function getDateRange(
  timeframe: string,
  customStart?: string | null,
  customEnd?: string | null
): { start: Date; end: Date } {
  const now = new Date();
  let start = new Date();
  let end = new Date();

  if (timeframe === "daily") {
    if (customStart) {
      start = new Date(`${customStart}T00:00:00.000`);
      end = new Date(`${customStart}T23:59:59.999`);
    } else {
      start.setHours(0, 0, 0, 0);
      end.setHours(23, 59, 59, 999);
    }
  } else if (timeframe === "weekly") {
    if (customStart && customEnd) {
      start = new Date(`${customStart}T00:00:00.000`);
      end = new Date(`${customEnd}T23:59:59.999`);
    } else {
      start.setDate(now.getDate() - 6);
      start.setHours(0, 0, 0, 0);
      end.setHours(23, 59, 59, 999);
    }
  } else if (timeframe === "monthly") {
    if (customStart) {
      const [yearStr, monthStr] = customStart.split("-");
      const year = parseInt(yearStr, 10);
      const month = parseInt(monthStr, 10) - 1;
      start = new Date(year, month, 1, 0, 0, 0, 0);
      end = new Date(year, month + 1, 0, 23, 59, 59, 999);
    } else {
      start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
    }
  } else if (timeframe === "yearly") {
    if (customStart) {
      const year = parseInt(customStart, 10);
      start = new Date(year, 0, 1, 0, 0, 0, 0);
      end = new Date(year, 11, 31, 23, 59, 59, 999);
    } else {
      start = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
      end = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
    }
  } else if (customStart && customEnd) {
    start = new Date(`${customStart}T00:00:00.000`);
    end = new Date(`${customEnd}T23:59:59.999`);
  } else {
    // Default: last 30 days
    start.setDate(now.getDate() - 29);
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
  }

  return { start, end };
}
