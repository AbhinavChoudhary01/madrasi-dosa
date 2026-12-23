export const money = n => '₹' + Number(Number(n || 0).toFixed(2));

export const PAY_LABELS = { upi: 'UPI', card: 'Card', cash: 'Cash' };
export const PAY_LONG = { upi: 'UPI', card: 'Card', cash: 'Cash at counter' };
export const STATUS_LABELS = {
  placed: 'New',
  preparing: 'Preparing',
  ready: 'Ready',
  served: 'Served',
  cancelled: 'Cancelled',
};

export function timeStr(d, tz) {
  return new Date(d).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: tz || undefined,
  });
}

export function dateStr(d, tz) {
  return new Date(d).toLocaleDateString([], {
    day: 'numeric',
    month: 'short',
    timeZone: tz || undefined,
  });
}

// Date key (YYYY-MM-DD) in the restaurant's time zone, not the device's.
export function dayKey(d, tz) {
  const date = d ? new Date(d) : new Date();
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: tz || undefined,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  } catch {
    const p = n => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
  }
}

export function isToday(d, tz) {
  return dayKey(d, tz) === dayKey(new Date(), tz);
}

export function dayLabel(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString([], {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}
