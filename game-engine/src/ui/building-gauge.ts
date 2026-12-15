import type { BuildingGauge } from './building-text';

/** Fill a caption's track without changing the translated text. Rows are reused across buildings. */
export function showGauge(row: HTMLElement, gauge?: BuildingGauge): void {
  if (!gauge || gauge.max <= 0) {
    if (row.className) {
      row.className = '';
      row.style.removeProperty('--fill');
    }
    return;
  }
  const ratio = Math.min(1, Math.max(0, gauge.value / gauge.max));
  const state = gauge.type !== 'health' ? gauge.type : ratio <= .25 ? 'critical' : ratio <= .5 ? 'damaged' : 'health';
  const classes = `gauge ${state}`;
  if (row.className !== classes) row.className = classes;
  const fill = `${Math.round(ratio * 1000) / 10}%`;
  if (row.style.getPropertyValue('--fill') !== fill) row.style.setProperty('--fill', fill);
}
