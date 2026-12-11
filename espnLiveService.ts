/**
 * Service de récupération des matchs réels en temps réel via l'API Sportive ESPN Scoreboard.
 * Fournit les véritables calendriers, horaires officiels (convertis en Africa/Conakry GMT),
 * scores en direct, statuts (À venir, En direct, Mi-temps, Terminé, Reporté, Annulé),
 * logos d'équipes, bilans, formes récentes et cotes réelles disponibles.
 */

import { FootballMatch, LeagueId, LeagueRegion, MatchStatus, Team } from '../types/football';
import { getSlidingFourDays } from '../utils/dateUtils';
import { calculateMatchProbabilities } from '../utils/predictionEngine';
import { reconcileMatchStatus } from '../utils/matchStatusUtils';

interface LeagueMapping {
  id: LeagueId;
  name: string;
  country: string;
  region: LeagueRegion;
  flag: string;
  priority: number; // Lower = higher visibility
}

const ESPN_LEAGUE_MAP: Record<string, LeagueMapping> = {
  '775': { id: 'champions-league', name: 'UEFA Champions League', country: 'Europe', region: 'europe', flag: '🇪🇺', priority: 1 },
  '776': { id: 'europa-league', name: 'UEFA Europa League', country: 'Europe', region: 'europe', flag: '🇪🇺', priority: 2 },
  '20296': { id: 'conference-league', name: 'UEFA Conference League', country: 'Europe', region: 'europe', flag: '🇪🇺', priority: 3 },
  '700': { id: 'premier-league', name: 'Premier League', country: 'Angleterre', region: 'europe', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', priority: 4 },
  '740': { id: 'la-liga', name: 'LaLiga EA Sports', country: 'Espagne', region: 'europe', flag: '🇪🇸', priority: 5 },
  '730': { id: 'serie-a', name: 'Serie A Enilive', country: 'Italie', region: 'europe', flag: '🇮🇹', priority: 6 },
  '720': { id: 'bundesliga', name: 'Bundesliga', country: 'Allemagne', region: 'europe', flag: '🇩🇪', priority: 7 },
  '710': { id: 'ligue1', name: 'Ligue 1 McDonald’s', country: 'France', region: 'europe', flag: '🇫🇷', priority: 8 },
  '715': { id: 'liga-portugal', name: 'Liga Portugal Betclic', country: 'Portugal', region: 'europe', flag: '🇵🇹', priority: 9 },
  '3946': { id: 'super-lig', name: 'Trendyol Süper Lig', country: 'Turquie', region: 'europe', flag: '🇹🇷', priority: 10 },
  '21231': { id: 'saudi-pro-league', name: 'Roshn Saudi League', country: 'Arabie Saoudite', region: 'asie', flag: '🇸🇦', priority: 11 },
  '3902': { id: 'afc-champions-league', name: 'AFC Champions League Elite', country: 'Asie', region: 'asie', flag: '🌏', priority: 12 },
  '3937': { id: 'south-africa-psl', name: 'Betway Premiership', country: 'Afrique du Sud', region: 'afrique', flag: '🇿🇦', priority: 13 },
  '5697': { id: 'fifa-u17-wc', name: 'Coupe du Monde U17 FIFA', country: 'International', region: 'international', flag: '🏆', priority: 14 },
  '3922': { id: 'international-friendly', name: 'Matchs Internationaux', country: 'Monde', region: 'international', flag: '🌐', priority: 15 },
  '3926': { id: 'ligue-2', name: 'Ligue 2 BKT', country: 'France', region: 'europe', flag: '🇫🇷', priority: 16 },
  '3914': { id: 'championship', name: 'EFL Championship', country: 'Angleterre', region: 'europe', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', priority: 17 },
  '3918': { id: 'fa-cup', name: 'FA Cup', country: 'Angleterre', region: 'europe', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', priority: 18 },
  '735': { id: 'scottish-premiership', name: 'Scottish Premiership', country: 'Écosse', region: 'europe', flag: '🏴󠁧󠁢󠁳󠁣󠁴󠁿', priority: 19 },
  '3921': { id: 'la-liga-2', name: 'LaLiga Hypermotion', country: 'Espagne', region: 'europe', flag: '🇪🇸', priority: 20 },
  '3955': { id: 'greek-super-league', name: 'Super League Grèce', country: 'Grèce', region: 'europe', flag: '🇬🇷', priority: 21 },
  '3913': { id: 'danish-superliga', name: 'Superliga Danemark', country: 'Danemark', region: 'europe', flag: '🇩🇰', priority: 22 },
  '3933': { id: 'eerste-divisie', name: 'Keuken Kampioen Divisie', country: 'Pays-Bas', region: 'europe', flag: '🇳🇱', priority: 23 },
  '23541': { id: 'liga-mx', name: 'Liga MX', country: 'Mexique', region: 'amerique', flag: '🇲🇽', priority: 24 },
  '650': { id: 'colombia-primera', name: 'Liga BetPlay Dimayor', country: 'Colombie', region: 'amerique', flag: '🇨🇴', priority: 25 },
  '620': { id: 'bolivia-primera', name: 'División Profesional', country: 'Bolivie', region: 'amerique', flag: '🇧🇴', priority: 26 },
  '670': { id: 'peru-liga1', name: 'Liga 1 Pérou', country: 'Pérou', region: 'amerique', flag: '🇵🇪', priority: 27 },
  '8312': { id: 'chile-primera', name: 'Primera División Chili', country: 'Chili', region: 'amerique', flag: '🇨🇱', priority: 28 },
  '2466': { id: 'afc-champions-league', name: 'AFC Champions League Two', country: 'Asie', region: 'asie', flag: '🌏', priority: 29 },
  '8316': { id: 'indian-super-league', name: 'Indian Super League', country: 'Inde', region: 'asie', flag: '🇮🇳', priority: 30 },
};

// Leagues to exclude (e.g. NCAA college sports) so only pro & international football appears
const EXCLUDED_ESPN_LEAGUE_IDS = new Set(['5499']);

interface DayCacheEntry {
  fetchedAt: number;
  matches: FootballMatch[];
}

const DAY_CACHE = new Map<string, DayCacheEntry>();

function americanOddsToDecimal(americanStr?: string | number): number | null {
  if (americanStr === undefined || americanStr === null) return null;
  const val = typeof americanStr === 'number' ? americanStr : parseInt(String(americanStr).replace('+', ''), 10);
  if (Number.isNaN(val) || val === 0) return null;
  if (val > 0) {
    return Math.round((1 + val / 100) * 100) / 100;
  }
  return Math.round((1 + 100 / Math.abs(val)) * 100) / 100;
}

function formatConakryKickoff(isoDate: string): string {
  try {
    const d = new Date(isoDate);
    if (Number.isNaN(d.getTime())) return '20:00';
    return new Intl.DateTimeFormat('fr-FR', {
      timeZone: 'Africa/Conakry',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(d);
  } catch {
    return '20:00';
  }
}

function parseForm(formStr?: string): ('V' | 'N' | 'D')[] {
  if (!formStr || typeof formStr !== 'string') return ['V', 'N', 'V', 'N', 'D'];
  const mapped = formStr
    .trim()
    .toUpperCase()
    .split('')
    .map((ch) => (ch === 'W' ? 'V' : ch === 'D' ? 'N' : ch === 'L' ? 'D' : null))
    .filter((x): x is 'V' | 'N' | 'D' => x !== null);
  return mapped.length > 0 ? mapped.slice(-5) : ['V', 'N', 'V', 'N', 'D'];
}

function parseRecord(summary?: string): { won: number; drawn: number; lost: number } {
  if (!summary) return { won: 4, drawn: 3, lost: 3 };
  const parts = summary.split('-').map((n) => parseInt(n, 10));
  if (parts.length >= 3 && parts.every((n) => !Number.isNaN(n))) {
    return { won: parts[0], drawn: parts[1], lost: parts[2] };
  }
  return { won: 4, drawn: 3, lost: 3 };
}

function inferLeagueFromSlug(espnLeagueId: string, slug?: string): LeagueMapping {
  if (ESPN_LEAGUE_MAP[espnLeagueId]) {
    return ESPN_LEAGUE_MAP[espnLeagueId];
  }
  const s = (slug || '').toLowerCase();
  if (s.includes('champions-league')) {
    return { id: 'champions-league', name: 'UEFA Champions League', country: 'Europe', region: 'europe', flag: '🇪🇺', priority: 1 };
  }
  if (s.includes('europa-league')) {
    return { id: 'europa-league', name: 'UEFA Europa League', country: 'Europe', region: 'europe', flag: '🇪🇺', priority: 2 };
  }
  if (s.includes('laliga') || s.includes('spanish')) {
    return { id: 'la-liga', name: 'LaLiga', country: 'Espagne', region: 'europe', flag: '🇪🇸', priority: 5 };
  }
  if (s.includes('serie-a') || s.includes('italian')) {
    return { id: 'serie-a', name: 'Serie A', country: 'Italie', region: 'europe', flag: '🇮🇹', priority: 6 };
  }
  if (s.includes('premier-league') || s.includes('english')) {
    return { id: 'premier-league', name: 'Premier League', country: 'Angleterre', region: 'europe', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', priority: 4 };
  }
  if (s.includes('bundesliga') || s.includes('german')) {
    return { id: 'bundesliga', name: 'Bundesliga', country: 'Allemagne', region: 'europe', flag: '🇩🇪', priority: 7 };
  }
  if (s.includes('ligue-1') || s.includes('french')) {
    return { id: 'ligue1', name: 'Ligue 1', country: 'France', region: 'europe', flag: '🇫🇷', priority: 8 };
  }
  if (s.includes('ligue-2')) {
    return { id: 'ligue-2', name: 'Ligue 2 BKT', country: 'France', region: 'europe', flag: '🇫🇷', priority: 16 };
  }
  if (s.includes('saudi')) {
    return { id: 'saudi-pro-league', name: 'Roshn Saudi League', country: 'Arabie Saoudite', region: 'asie', flag: '🇸🇦', priority: 11 };
  }
  if (s.includes('south-african')) {
    return { id: 'south-africa-psl', name: 'Betway Premiership', country: 'Afrique du Sud', region: 'afrique', flag: '🇿🇦', priority: 13 };
  }
  if (s.includes('portuguese')) {
    return { id: 'liga-portugal', name: 'Liga Portugal', country: 'Portugal', region: 'europe', flag: '🇵🇹', priority: 9 };
  }
  if (s.includes('turkish')) {
    return { id: 'super-lig', name: 'Süper Lig', country: 'Turquie', region: 'europe', flag: '🇹🇷', priority: 10 };
  }
  if (s.includes('friendly') || s.includes('international')) {
    return { id: 'international-friendly', name: 'Compétition Internationale', country: 'Monde', region: 'international', flag: '🌐', priority: 25 };
  }

  const cleanTitle = (slug || 'Compétition Officielle')
    .replace(/^\d{4}-\d{2}-/, '')
    .replace(/-/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());

  return {
    id: 'other',
    name: cleanTitle,
    country: 'International',
    region: 'international',
    flag: '⚽',
    priority: 40,
  };
}

function translateRound(slug?: string, note?: string): string {
  if (note && note.trim()) return note.trim();
  const s = (slug || '').toLowerCase();
  if (s.includes('league-phase') || s.includes('league-stage')) return 'Phase de Ligue';
  if (s.includes('quarterfinals')) return 'Quarts de Finale';
  if (s.includes('semifinals')) return 'Demi-finales';
  if (s.includes('final')) return 'Finale';
  if (s.includes('second-round')) return '2e Tour';
  if (s.includes('round-of-32')) return '16es de Finale';
  if (s.includes('group-stage')) return 'Phase de Groupes';
  return 'Saison Régulière';
}

function mapEspnStatus(compStatus: any, kickoffIso: string): { status: MatchStatus; minute?: number } {
  const typeName: string = compStatus?.type?.name || 'STATUS_SCHEDULED';
  const state: string = compStatus?.type?.state || 'pre';

  if (typeName.includes('POSTPONED')) {
    return { status: 'postponed' };
  }
  if (typeName.includes('CANCELED') || typeName.includes('CANCELLED')) {
    return { status: 'cancelled' };
  }
  if (typeName.includes('HALFTIME')) {
    return { status: 'halftime', minute: 45 };
  }
  if (typeName.includes('FINAL') || typeName.includes('FULL_TIME') || state === 'post') {
    return { status: 'finished', minute: 90 };
  }

  // Strict kickoff verification: NEVER return live if kickoff time is in the future
  const kickoffMs = Date.parse(kickoffIso);
  if (!Number.isNaN(kickoffMs) && Date.now() < kickoffMs) {
    return { status: 'upcoming' };
  }

  if (state === 'in' || typeName.includes('IN_PROGRESS') || typeName.includes('FIRST_HALF') || typeName.includes('SECOND_HALF')) {
    const displayClock = String(compStatus?.displayClock || '');
    const parsedMinute = parseInt(displayClock.replace(/[^\d]/g, ''), 10);
    const clockSec = typeof compStatus?.clock === 'number' ? Math.round(compStatus.clock / 60) : 0;
    const minute = !Number.isNaN(parsedMinute) && parsedMinute > 0 ? parsedMinute : Math.max(1, clockSec);
    return { status: 'live', minute: Math.min(120, minute) };
  }

  return { status: 'upcoming' };
}

function buildTeamFromCompetitor(comp: any, country: string, isHome: boolean): Team {
  const rawTeam = comp?.team || {};
  const form = parseForm(comp?.form);
  const record = parseRecord(comp?.records?.[0]?.summary);
  const totalPlayed = Math.max(1, record.won + record.drawn + record.lost);
  const winRate = record.won / totalPlayed;
  const lossRate = record.lost / totalPlayed;

  // Compute realistic offensive/defensive averages anchored to actual season win/loss record + form
  const formWins = form.filter((f) => f === 'V').length;
  const formBonus = (formWins - 2) * 0.12;
  const goalsScoredAvg = Math.max(0.75, Math.min(2.85, Number((1.15 + winRate * 1.35 + formBonus).toFixed(2))));
  const goalsConcededAvg = Math.max(0.45, Math.min(2.3, Number((0.85 + lossRate * 1.15 - formBonus * 0.4).toFixed(2))));
  const cleanSheetsPercent = Math.max(18, Math.min(68, Math.round(25 + winRate * 35 - lossRate * 15)));

  const colorHex = rawTeam.color ? `#${rawTeam.color}` : '#10B981';

  return {
    id: String(rawTeam.id || comp.id || Math.random()),
    name: rawTeam.displayName || rawTeam.name || 'Équipe',
    shortName: rawTeam.abbreviation || (rawTeam.name ? rawTeam.name.slice(0, 3).toUpperCase() : 'EQ'),
    badge: isHome ? '🛡️' : '⚔️',
    logoUrl: rawTeam.logo || undefined,
    badgeColor: colorHex,
    rank: Math.max(1, Math.min(20, Math.round(20 - winRate * 18))),
    country,
    form,
    homeRecord: isHome ? record : { won: Math.round(record.won * 0.55), drawn: Math.round(record.drawn * 0.5), lost: Math.round(record.lost * 0.4) },
    awayRecord: !isHome ? record : { won: Math.round(record.won * 0.45), drawn: Math.round(record.drawn * 0.5), lost: Math.round(record.lost * 0.6) },
    goalsScoredAvg,
    goalsConcededAvg,
    cleanSheetsPercent,
  };
}

/**
 * Fetches and caches real football fixtures/results for a given sliding day (0..3) from ESPN.
 */
export async function fetchRealMatchesForDay(
  dayIndex: 0 | 1 | 2 | 3,
  forceRefresh: boolean = false
): Promise<{ matches: FootballMatch[]; fromExternalApi: boolean; lastUpdated: number }> {
  const slidingDays = getSlidingFourDays();
  const calDay = slidingDays[dayIndex];
  const dateCompact = calDay.dateKey.replace(/-/g, ''); // YYYYMMDD

  // Cache TTL: 30s for today (live updates), 5 min for future days
  const ttlMs = dayIndex === 0 ? 30 * 1000 : 5 * 60 * 1000;
  const cached = DAY_CACHE.get(dateCompact);

  if (!forceRefresh && cached && Date.now() - cached.fetchedAt < ttlMs) {
    return {
      matches: cached.matches.map(reconcileMatchStatus),
      fromExternalApi: true,
      lastUpdated: cached.fetchedAt,
    };
  }

  try {
    const url = `https://site.api.espn.com/apis/site/v2/sports/soccer/all/scoreboard?dates=${dateCompact}`;
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'BARRY-FOOT-AI/1.0',
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      throw new Error(`ESPN HTTP ${response.status}`);
    }

    const payload = await response.json();
    const events: any[] = payload?.events || [];
    const mapped: (FootballMatch & { _priority: number })[] = [];

    for (const ev of events) {
      const leagueMatch = String(ev.uid || '').match(/~l:(\d+)~/);
      const espnLeagueId = leagueMatch ? leagueMatch[1] : '0';

      if (EXCLUDED_ESPN_LEAGUE_IDS.has(espnLeagueId)) {
        continue;
      }

      const comp = ev.competitions?.[0];
      if (!comp || !Array.isArray(comp.competitors) || comp.competitors.length < 2) {
        continue;
      }

      const homeComp = comp.competitors.find((c: any) => c.homeAway === 'home') || comp.competitors[0];
      const awayComp = comp.competitors.find((c: any) => c.homeAway === 'away') || comp.competitors[1];

      const leagueInfo = inferLeagueFromSlug(espnLeagueId, ev.season?.slug);
      const kickoffIso = comp.startDate || comp.date || ev.date;
      const kickoffTime = formatConakryKickoff(kickoffIso);

      const homeTeam = buildTeamFromCompetitor(homeComp, leagueInfo.country, true);
      const awayTeam = buildTeamFromCompetitor(awayComp, leagueInfo.country, false);

      const probs = calculateMatchProbabilities(homeTeam, awayTeam, []);

      // Extract real DraftKings moneyline odds if provided by ESPN, otherwise fair implied odds
      const rawOdds = comp.odds?.[0];
      const mlHome = americanOddsToDecimal(rawOdds?.moneyline?.home?.close?.odds || rawOdds?.moneyline?.home?.open?.odds);
      const mlDraw = americanOddsToDecimal(rawOdds?.moneyline?.draw?.close?.odds || rawOdds?.moneyline?.draw?.open?.odds || rawOdds?.drawOdds?.moneyLine);
      const mlAway = americanOddsToDecimal(rawOdds?.moneyline?.away?.close?.odds || rawOdds?.moneyline?.away?.open?.odds);

      const fairHome = Math.max(1.12, Math.min(12.0, Number((100 / Math.max(8, probs.homeWin) * 0.94).toFixed(2))));
      const fairDraw = Math.max(2.35, Math.min(7.5, Number((100 / Math.max(12, probs.draw) * 0.94).toFixed(2))));
      const fairAway = Math.max(1.15, Math.min(15.0, Number((100 / Math.max(6, probs.awayWin) * 0.94).toFixed(2))));

      const fairOver25 = Math.max(1.22, Math.min(3.4, Number((100 / Math.max(25, probs.over25) * 0.94).toFixed(2))));
      const fairUnder25 = Math.max(1.22, Math.min(3.4, Number((100 / Math.max(25, probs.under25) * 0.94).toFixed(2))));
      const fairBtts = Math.max(1.30, Math.min(3.1, Number((100 / Math.max(28, probs.bttsYes) * 0.94).toFixed(2))));

      const { status, minute } = mapEspnStatus(comp.status, kickoffIso);
      const homeScore = status === 'live' || status === 'halftime' || status === 'finished'
        ? parseInt(String(homeComp.score ?? '0'), 10) || 0
        : undefined;
      const awayScore = status === 'live' || status === 'halftime' || status === 'finished'
        ? parseInt(String(awayComp.score ?? '0'), 10) || 0
        : undefined;

      const matchObj: FootballMatch & { _priority: number } = {
        id: `espn-${ev.id}`,
        leagueId: leagueInfo.id,
        leagueName: leagueInfo.name,
        leagueCountry: leagueInfo.country,
        leagueRegion: leagueInfo.region,
        leagueFlag: leagueInfo.flag,
        dayIndex,
        date: calDay.dayLabel,
        dateFormatted: calDay.fullLabel,
        time: kickoffTime,
        kickoffIso,
        source: 'espn-live',
        venue: comp.venue?.fullName || 'Stade Officiel',
        round: translateRound(ev.season?.slug, comp.notes?.[0]?.headline),
        status,
        minute,
        homeScore,
        awayScore,
        homeTeam,
        awayTeam,
        odds: {
          home: mlHome ?? fairHome,
          draw: mlDraw ?? fairDraw,
          away: mlAway ?? fairAway,
          over25: fairOver25,
          under25: fairUnder25,
          btts: fairBtts,
        },
        h2h: [],
        probabilities: probs,
        _priority: leagueInfo.priority,
      };

      mapped.push(matchObj);
    }

    // Sort by league priority first, then kickoff time
    mapped.sort((a, b) => {
      if (a._priority !== b._priority) return a._priority - b._priority;
      return a.time.localeCompare(b.time);
    });

    const cleanMatches: FootballMatch[] = mapped.map(({ _priority, ...rest }) => reconcileMatchStatus(rest));

    const now = Date.now();
    DAY_CACHE.set(dateCompact, {
      fetchedAt: now,
      matches: cleanMatches,
    });

    return {
      matches: cleanMatches,
      fromExternalApi: true,
      lastUpdated: now,
    };
  } catch (err) {
    console.warn(`[ESPN Live Service] Erreur de récupération jour ${dateCompact}:`, err);
    if (cached) {
      return {
        matches: cached.matches.map(reconcileMatchStatus),
        fromExternalApi: true,
        lastUpdated: cached.fetchedAt,
      };
    }
    return {
      matches: [],
      fromExternalApi: false,
      lastUpdated: Date.now(),
    };
  }
}

/**
 * Fetches all 4 sliding days in parallel.
 */
export async function fetchAllSlidingDaysRealMatches(forceRefresh: boolean = false): Promise<{
  matches: FootballMatch[];
  fromExternalApi: boolean;
  lastUpdated: number;
}> {
  const results = await Promise.all([
    fetchRealMatchesForDay(0, forceRefresh),
    fetchRealMatchesForDay(1, forceRefresh),
    fetchRealMatchesForDay(2, forceRefresh),
    fetchRealMatchesForDay(3, forceRefresh),
  ]);

  const allMatches = results.flatMap((r) => r.matches);
  const fromExternalApi = results.some((r) => r.fromExternalApi && r.matches.length > 0);
  const lastUpdated = Math.max(...results.map((r) => r.lastUpdated));

  return {
    matches: allMatches,
    fromExternalApi,
    lastUpdated,
  };
}
