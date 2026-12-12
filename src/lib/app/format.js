export { formatMod } from '../foundry/formula.js';

const dateFmt = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' });

export function formatDate(ts) {
  return ts ? dateFmt.format(new Date(ts)) : 'unknown date';
}

export function ageInDays(ts, now = Date.now()) {
  return ts ? Math.floor((now - ts) / 86_400_000) : null;
}

export function relativeAge(ts) {
  const days = ageInDays(ts);
  if (days == null) return '';
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 30) return `${days} days ago`;
  const months = Math.floor(days / 30);
  return months === 1 ? 'a month ago' : `${months} months ago`;
}

export const formatNumber = (n) => new Intl.NumberFormat('en-US').format(n);
