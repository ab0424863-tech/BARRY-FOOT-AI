import { FootballMatch, MatchStatus } from '../types/football';

export function getConakryNow() {
  const now = new Date();
  const hours = now.getUTCHours();
  const minutes = now.getUTCMinutes();
  const seconds = now.getUTCSeconds();
  const totalMinutes = hours * 60 + minutes;
  const timeString = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
  const fullTimeString = `${timeString}:${String(seconds).padStart(2, '0')} GMT`;
  return { hours, minutes, seconds, totalMinutes, timeString, fullTimeString, dateObj: now };
}
export function parseKickoffMinutes(timeStr: string): number {
  if (!timeStr || !timeStr.includes(':')) return 0;
  const parts = timeStr.trim().split(':');
  const h = parseInt(parts[0], 10) || 0;
  const m = parseInt(parts[1], 10) || 0;
  return h * 60 + m;
}
export function reconcileMatchStatus(match: FootballMatch): FootballMatch {
  if (match.status === 'postponed' || match.status === 'cancelled') {
    return { ...match, minute: undefined };
  }
  const upcoming: FootballMatch = { ...match, status: 'upcoming', minute: undefined, homeScore: undefined, awayScore: undefined };
  if (match.dayIndex > 0) return upcoming;
  if (match.kickoffIso) {
    const kickoffMs = Date.parse(match.kickoffIso);
    if (!Number.isNaN(kickoffMs) && Date.now() < kickoffMs) return upcoming;
  } else {
    if (getConakryNow().totalMinutes < parseKickoffMinutes(match.time)) return upcoming;
  }
  if (['espn-live','api-football','football-data','sportmonks','thesportsdb','openligadb','goalserve'].includes(match.source || '')) return match;
  return upcoming;
}
export function getStatusDisplayName(status: MatchStatus, minute?: number): string {
  switch (status) {
    case 'upcoming': return 'À venir';
    case 'live': return minute ? `En direct (${minute}')` : 'En direct';
    case 'halftime': return 'Mi-temps';
    case 'finished': return 'Terminé';
    case 'postponed': return 'Reporté';
    case 'cancelled': return 'Annulé';
    default: return 'À venir';
  }
}
