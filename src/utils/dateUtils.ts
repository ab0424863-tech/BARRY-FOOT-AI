/**
 * Date and timezone utilities for BARRY FOOT AI.
 * Strict timezone: Africa/Conakry (GMT / UTC+0).
 */

export interface CalendarDay {
  index: 0 | 1 | 2 | 3;
  dateKey: string;
  dayLabel: string;
  dateShort: string;
  fullLabel: string;
  weekday: string;
  formattedConakryDate: string;
}

export function getNowInConakry(): Date {
  return new Date();
}

export function getSlidingFourDays(): CalendarDay[] {
  const baseDate = new Date();
  const tz = 'Africa/Conakry';
  const days: CalendarDay[] = [];
  const monthNamesFr = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];
  const monthFullFr = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  for (let i = 0; i < 4; i++) {
    const d = new Date(baseDate.getTime() + i * 24 * 60 * 60 * 1000);
    const dFormatter = new Intl.DateTimeFormat('fr-FR', {
      timeZone: tz, year: 'numeric', month: 'numeric', day: 'numeric', weekday: 'long',
    });
    const parts = dFormatter.formatToParts(d);
    let year = '2026';
    let monthNum = 11;
    let dayNum = 11 + i;
    let weekdayStr = 'Mercredi';
    parts.forEach((p) => {
      if (p.type === 'year') year = p.value;
      if (p.type === 'month') monthNum = parseInt(p.value, 10);
      if (p.type === 'day') dayNum = parseInt(p.value, 10);
      if (p.type === 'weekday') weekdayStr = p.value.charAt(0).toUpperCase() + p.value.slice(1);
    });
    const monthStr = String(monthNum).padStart(2, '0');
    const dayStr = String(dayNum).padStart(2, '0');
    const dateKey = `${year}-${monthStr}-${dayStr}`;
    const dateShort = `${dayNum} ${monthNamesFr[monthNum - 1]}`;
    const weekday = weekdayStr;
    let dayLabel = weekday;
    if (i === 0) dayLabel = "Aujourd'hui";
    else if (i === 1) dayLabel = 'Demain';
    const fullLabel = i === 0 ? `Aujourd'hui · ${dateShort}` : i === 1 ? `Demain · ${dateShort}` : `${weekday} · ${dateShort}`;
    const formattedConakryDate = `${weekday} ${dayNum} ${monthFullFr[monthNum - 1]} ${year}`;
    days.push({index: i as 0 | 1 | 2 | 3, dateKey, dayLabel, dateShort, fullLabel, weekday, formattedConakryDate});
  }
  return days;
}

export function getCurrentConakryTime(): string {
  return new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'Africa/Conakry', hour: '2-digit', minute: '2-digit', hour12: false,
  }).format(new Date());
}
