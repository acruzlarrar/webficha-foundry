export { formatMod } from '../foundry/formula.js';

const dateFmt = new Intl.DateTimeFormat('es-ES', { dateStyle: 'medium', timeStyle: 'short' });

export function formatDate(ts) {
  return ts ? dateFmt.format(new Date(ts)) : 'fecha desconocida';
}

export function ageInDays(ts, now = Date.now()) {
  return ts ? Math.floor((now - ts) / 86_400_000) : null;
}

export function relativeAge(ts) {
  const days = ageInDays(ts);
  if (days == null) return '';
  if (days <= 0) return 'hoy';
  if (days === 1) return 'ayer';
  if (days < 30) return `hace ${days} días`;
  const months = Math.floor(days / 30);
  return months === 1 ? 'hace un mes' : `hace ${months} meses`;
}

export const formatNumber = (n) => new Intl.NumberFormat('es-ES').format(n);
