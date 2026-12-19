/**
 * Extract local date (YYYY-MM-DD), weekday name, and HH:MM for a given UTC Date and IANA timezone.
 * @param {Date} date
 * @param {string} timeZone
 */
export function getLocalTimeParts(date, timeZone = 'Asia/Kolkata') {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'long',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const parts = Object.fromEntries(
    formatter.formatToParts(date).map((p) => [p.type, p.value])
  );

  const hour = parts.hour === '24' ? '00' : parts.hour;
  const minute = parts.minute;
  const dateStr = `${parts.year}-${parts.month}-${parts.day}`;
  const timeHHMM = `${hour}:${minute}`;
  const minutesOfDay = Number(hour) * 60 + Number(minute);

  return {
    dateStr,
    weekday: parts.weekday,
    timeHHMM,
    minutesOfDay,
  };
}

/**
 * Return YYYY-MM-DD shifted by offsetDays from a given YYYY-MM-DD.
 * @param {string} localDateStr
 * @param {number} offsetDays
 */
export function addDaysToDateStr(localDateStr, offsetDays) {
  const d = new Date(`${localDateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

/**
 * Return yesterday's YYYY-MM-DD given today's local YYYY-MM-DD.
 * @param {string} localDateStr
 */
export function getYesterdayDateStr(localDateStr) {
  return addDaysToDateStr(localDateStr, -1);
}

/**
 * Check if HH:MM falls within quiet hours (supports overnight ranges like 22:30 -> 07:00).
 * @param {string} localHHMM
 * @param {string | null} quietStart
 * @param {string | null} quietEnd
 */
export function isWithinQuietHours(localHHMM, quietStart, quietEnd) {
  if (!quietStart || !quietEnd) return false;
  const toMins = (s) => {
    const [h, m] = s.split(':').map(Number);
    return h * 60 + m;
  };
  const cur = toMins(localHHMM);
  const start = toMins(quietStart);
  const end = toMins(quietEnd);

  if (start === end) return false;
  if (start < end) {
    return cur >= start && cur < end;
  }
  // Overnight wrap (e.g. 22:30 to 07:00)
  return cur >= start || cur < end;
}

/**
 * Validate whether a string is a recognized IANA timezone.
 * @param {string} tz
 */
export function isValidTimeZone(tz) {
  try {
    Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

