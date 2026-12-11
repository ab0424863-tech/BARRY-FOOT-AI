import React, { useState, useMemo, useEffect } from 'react';
import {
  Calendar,
  Layers,
  Clock,
  Search,
  Filter,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  BookmarkPlus,
  Check,
  Globe2,
  Trophy,
  RefreshCw,
  Radio,
  AlertTriangle,
  Flame,
} from 'lucide-react';
import { FootballMatch, LeagueId, LeagueRegion } from '../types/football';
import { LEAGUES_CATALOG } from '../data/footballData';
import { CalendarDay } from '../utils/dateUtils';
import { MatchCard } from './MatchCard';
import { footballApiService } from '../services/footballApiService';
import { reconcileMatchStatus, getConakryNow } from '../utils/matchStatusUtils';

interface AllMatchesViewProps {
  matches: FootballMatch[];
  slidingDays: CalendarDay[];
  activeDayIndex: 0 | 1 | 2 | 3;
  onSelectDayIndex: (index: 0 | 1 | 2 | 3) => void;
  onOpenMatchDetail: (match: FootballMatch) => void;
  onAddToBetSlip: (match: FootballMatch, predictionText: string, odds: number) => void;
  savedPredictions: string[];
}

export type MatchStatusFilter = 'all' | 'live' | 'upcoming' | 'finished' | 'special';

export const AllMatchesView: React.FC<AllMatchesViewProps> = ({
  matches: initialMatches,
  slidingDays,
  activeDayIndex,
  onSelectDayIndex,
  onOpenMatchDetail,
  onAddToBetSlip,
  savedPredictions,
}) => {
  const [matches, setMatches] = useState<FootballMatch[]>(initialMatches);
  const [viewMode, setViewMode] = useState<'by_league' | 'chronological'>('by_league');
  const [statusFilter, setStatusFilter] = useState<MatchStatusFilter>('all');
  const [selectedRegionFilter, setSelectedRegionFilter] = useState<'all' | LeagueRegion>('all');
  const [selectedLeagueFilter, setSelectedLeagueFilter] = useState<'all' | LeagueId>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [collapsedLeagues, setCollapsedLeagues] = useState<Record<string, boolean>>({});
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdatedTime, setLastUpdatedTime] = useState<string>('');
  const [dataSource, setDataSource] = useState<string>('FootAPI7 / API-Football Connecté');

  const currentDay = slidingDays[activeDayIndex];

  useEffect(() => {
    if (initialMatches && initialMatches.length > 0) {
      setMatches(initialMatches);
    }
  }, [initialMatches]);

  // Refresh matches from API or Service
  const refreshMatches = async (force: boolean = false) => {
    setIsRefreshing(true);
    try {
      const response = await footballApiService.getMatches({
        dayIndex: activeDayIndex,
        forceRefresh: force,
      });

      if (response && response.matches && response.matches.length > 0) {
        // Merge or replace matches for this day
        setMatches((prev) => {
          const others = prev.filter((m) => m.dayIndex !== activeDayIndex);
          return [...others, ...response.matches.filter((m) => m.dayIndex === activeDayIndex)];
        });
        setLastUpdatedTime(response.lastUpdatedConakry || 'À l\'instant (GMT)');
        setDataSource(response.source || 'API Football Directe');
      }
    } catch (e) {
      console.warn('Erreur refresh matches:', e);
    } finally {
      setIsRefreshing(false);
    }
  };

  // Initialize time & Auto-polling every 35s for live scores
  useEffect(() => {
    const conakryTime = new Intl.DateTimeFormat('fr-FR', {
      timeZone: 'Africa/Conakry',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(new Date());
    setLastUpdatedTime(`${conakryTime} GMT`);

    // Fetch initial fresh data
    refreshMatches(false);

    // Live polling interval
    const interval = setInterval(() => {
      refreshMatches(false);
    }, 35000);

    return () => clearInterval(interval);
  }, [activeDayIndex]);

  // Matches strictly for the active day, rigorously validated against Conakry GMT time
  const dayMatches = useMemo(() => {
    return matches
      .filter((m) => m.dayIndex === activeDayIndex)
      .map(reconcileMatchStatus);
  }, [matches, activeDayIndex]);

  // Status counts for active day based on verified real-world time
  const statusCounts = useMemo(() => {
    return {
      all: dayMatches.length,
      live: dayMatches.filter((m) => m.status === 'live' || m.status === 'halftime').length,
      upcoming: dayMatches.filter((m) => m.status === 'upcoming').length,
      finished: dayMatches.filter((m) => m.status === 'finished').length,
      special: dayMatches.filter((m) => m.status === 'postponed' || m.status === 'cancelled').length,
    };
  }, [dayMatches]);

  // Filtered day matches based on status, region, league & search
  const filteredMatches = useMemo(() => {
    return dayMatches.filter((m) => {
      // Status filter - never display a match as live before its kickoff
      if (statusFilter === 'live' && m.status !== 'live' && m.status !== 'halftime') return false;
      if (statusFilter === 'upcoming' && m.status !== 'upcoming') return false;
      if (statusFilter === 'finished' && m.status !== 'finished') return false;
      if (statusFilter === 'special' && m.status !== 'postponed' && m.status !== 'cancelled') return false;

      // Region filter
      if (selectedRegionFilter !== 'all' && m.leagueRegion !== selectedRegionFilter) {
        return false;
      }

      // League filter
      if (selectedLeagueFilter !== 'all' && m.leagueId !== selectedLeagueFilter) {
        return false;
      }

      // Search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchFound =
          m.homeTeam.name.toLowerCase().includes(q) ||
          m.awayTeam.name.toLowerCase().includes(q) ||
          m.homeTeam.shortName.toLowerCase().includes(q) ||
          m.awayTeam.shortName.toLowerCase().includes(q) ||
          m.leagueName.toLowerCase().includes(q) ||
          m.leagueCountry.toLowerCase().includes(q) ||
          m.venue.toLowerCase().includes(q);
        if (!matchFound) return false;
      }

      return true;
    });
  }, [dayMatches, statusFilter, selectedRegionFilter, selectedLeagueFilter, searchQuery]);

  // Grouped by League
  const matchesByLeague = useMemo(() => {
    const grouped: { leagueId: LeagueId; leagueName: string; flag: string; country: string; matches: FootballMatch[] }[] = [];
    const map = new Map<string, FootballMatch[]>();

    filteredMatches.forEach((m) => {
      if (!map.has(m.leagueId)) {
        map.set(m.leagueId, []);
      }
      map.get(m.leagueId)!.push(m);
    });

    map.forEach((matchList, leagueId) => {
      const first = matchList[0];
      grouped.push({
        leagueId: leagueId as LeagueId,
        leagueName: first.leagueName,
        flag: first.leagueFlag,
        country: first.leagueCountry,
        matches: matchList.sort((a, b) => a.time.localeCompare(b.time)),
      });
    });

    return grouped;
  }, [filteredMatches]);

  // Sorted Chronologically
  const chronologicalMatches = useMemo(() => {
    return [...filteredMatches].sort((a, b) => a.time.localeCompare(b.time));
  }, [filteredMatches]);

  const toggleLeagueCollapse = (leagueId: string) => {
    setCollapsedLeagues((prev) => ({
      ...prev,
      [leagueId]: !prev[leagueId],
    }));
  };

  // Leagues available in active region with match counts today (including dynamic leagues)
  const activeLeaguesWithCounts = useMemo(() => {
    const map = new Map<string, (typeof LEAGUES_CATALOG)[number]>();
    LEAGUES_CATALOG.forEach((l) => map.set(l.id, l));
    dayMatches.forEach((m) => {
      if (!map.has(m.leagueId)) {
        map.set(m.leagueId, {
          id: m.leagueId,
          name: m.leagueName,
          country: m.leagueCountry,
          region: m.leagueRegion,
          flag: m.leagueFlag,
          badge: m.leagueFlag,
        });
      }
    });

    const allInCatalog = Array.from(map.values());
    const list = selectedRegionFilter === 'all'
      ? allInCatalog
      : allInCatalog.filter((l) => l.region === selectedRegionFilter);

    return list
      .map((league) => {
        const count = dayMatches.filter((m) => m.leagueId === league.id).length;
        return {
          ...league,
          todayCount: count,
        };
      })
      .sort((a, b) => b.todayCount - a.todayCount);
  }, [selectedRegionFilter, dayMatches]);

  return (
    <div className="space-y-4">
      {/* SECTION HEADER BANNER WITH LIVE STATUS */}
      <div className="bg-gradient-to-r from-[#121721] via-[#161F2E] to-[#121721] border border-emerald-500/30 rounded-2xl p-4 shadow-lg relative overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/40 flex items-center justify-center shrink-0">
              <Trophy className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] uppercase font-bold text-emerald-400 tracking-wider bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-800/40">
                  Suivi Quotidien Intégral
                </span>
                <span className="text-xs text-slate-400 font-mono">Conakry GMT</span>
              </div>
              <h2 className="text-lg font-black text-white mt-0.5">
                TOUS LES MATCHS DE LA JOURNÉE
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => refreshMatches(true)}
              disabled={isRefreshing}
              title="Actualiser les scores et matchs en direct"
              className="flex items-center gap-1.5 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-400 text-xs font-bold px-3 py-1.5 rounded-xl transition cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>{isRefreshing ? 'Actualisation...' : 'Actualiser'}</span>
            </button>
          </div>
        </div>

        {/* Live status feed indicator bar */}
        <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex flex-wrap items-center justify-between text-[11px] text-slate-300 gap-2">
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1.5 text-emerald-400 font-bold bg-emerald-950/60 px-2 py-0.5 rounded-full border border-emerald-800/40">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Données en direct</span>
            </span>
            <span className="text-slate-400 font-mono text-[10px]">
              Actualisé à {lastUpdatedTime}
            </span>
          </div>

          <div className="flex items-center gap-3 font-mono text-xs">
            <span className="text-slate-400">Total : <strong className="text-white">{dayMatches.length}</strong></span>
            <span className="text-rose-400">Direct : <strong className="text-white font-bold">{statusCounts.live}</strong></span>
            <span className="text-emerald-400">À venir : <strong className="text-white">{statusCounts.upcoming}</strong></span>
            <span className="text-slate-300">Terminés : <strong className="text-white">{statusCounts.finished}</strong></span>
          </div>
        </div>
      </div>

      {/* 4-DAY SLIDING CALENDAR SELECTOR */}
      <div className="space-y-1.5">
        <div className="text-[11px] text-slate-400 font-bold uppercase tracking-wider flex items-center justify-between px-1">
          <span className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-emerald-400" />
            <span>Sélectionner la journée</span>
          </span>
          <span className="text-emerald-400 font-mono text-[11px]">
            {currentDay.fullLabel}
          </span>
        </div>

        <div className="grid grid-cols-4 gap-1.5 bg-[#121721] p-1.5 rounded-2xl border border-slate-800">
          {slidingDays.map((day) => {
            const isSelected = activeDayIndex === day.index;
            const count = matches.filter((m) => m.dayIndex === day.index).length;

            return (
              <button
                key={day.index}
                onClick={() => onSelectDayIndex(day.index)}
                className={`py-2 px-1 rounded-xl text-center transition cursor-pointer ${
                  isSelected
                    ? 'bg-emerald-500 text-black font-extrabold shadow-md shadow-emerald-500/20'
                    : 'bg-slate-900/60 text-slate-400 hover:text-white border border-slate-800'
                }`}
              >
                <span className="text-xs block font-bold leading-tight">{day.dayLabel}</span>
                <span className={`text-[10px] block mt-0.5 ${isSelected ? 'text-black/80 font-semibold' : 'text-slate-500'}`}>
                  {day.dateShort}
                </span>
                <span
                  className={`mt-1 inline-block text-[9px] px-1.5 py-0.5 rounded-full font-bold ${
                    isSelected ? 'bg-black text-emerald-400' : 'bg-slate-800 text-emerald-400'
                  }`}
                >
                  {count} matchs
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* MATCH STATUS QUICK FILTERS: ALL, LIVE, UPCOMING, FINISHED, SPECIAL */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 bg-[#121721] p-2 rounded-2xl border border-slate-800">
        <button
          onClick={() => setStatusFilter('all')}
          className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition cursor-pointer ${
            statusFilter === 'all'
              ? 'bg-emerald-500 text-black shadow-md'
              : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
          }`}
        >
          <span>Tous les matchs</span>
          <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
            statusFilter === 'all' ? 'bg-black text-emerald-400' : 'bg-slate-800 text-slate-300'
          }`}>
            {statusCounts.all}
          </span>
        </button>

        <button
          onClick={() => setStatusFilter('live')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition cursor-pointer ${
            statusFilter === 'live'
              ? 'bg-rose-500 text-white shadow-md shadow-rose-900/30'
              : 'bg-slate-900 text-rose-400 hover:text-white border border-slate-800'
          }`}
        >
          <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
          <span>🔴 En Direct</span>
          <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
            statusFilter === 'live' ? 'bg-white text-rose-600' : 'bg-rose-950 text-rose-400'
          }`}>
            {statusCounts.live}
          </span>
        </button>

        <button
          onClick={() => setStatusFilter('upcoming')}
          className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition cursor-pointer ${
            statusFilter === 'upcoming'
              ? 'bg-emerald-500 text-black shadow-md'
              : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
          }`}
        >
          <span>⏳ À Venir</span>
          <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
            statusFilter === 'upcoming' ? 'bg-black text-emerald-400' : 'bg-slate-800 text-slate-300'
          }`}>
            {statusCounts.upcoming}
          </span>
        </button>

        <button
          onClick={() => setStatusFilter('finished')}
          className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition cursor-pointer ${
            statusFilter === 'finished'
              ? 'bg-emerald-500 text-black shadow-md'
              : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
          }`}
        >
          <span>✅ Terminés (FT)</span>
          <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
            statusFilter === 'finished' ? 'bg-black text-emerald-400' : 'bg-slate-800 text-slate-300'
          }`}>
            {statusCounts.finished}
          </span>
        </button>

        <button
          onClick={() => setStatusFilter('special')}
          className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition cursor-pointer ${
            statusFilter === 'special'
              ? 'bg-amber-500 text-black shadow-md'
              : 'bg-slate-900 text-amber-300 hover:text-white border border-slate-800'
          }`}
        >
          <span>⚠️ Reportés / Annulés</span>
          {statusCounts.special > 0 && (
            <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
              statusFilter === 'special' ? 'bg-black text-amber-400' : 'bg-amber-950 text-amber-300'
            }`}>
              {statusCounts.special}
            </span>
          )}
        </button>
      </div>

      {/* CONTROLS: SEARCH + VIEW MODE + REGIONS + LEAGUE EXPLORER */}
      <div className="bg-[#121721] p-3.5 rounded-2xl border border-slate-800/90 space-y-3">
        {/* Search input */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Rechercher une équipe, un championnat ou un stade..."
            className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white text-xs"
            >
              ×
            </button>
          )}
        </div>

        {/* View mode toggle (By League vs Chronological) */}
        <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800/60 text-xs">
          <span className="text-[11px] font-semibold text-slate-400 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-emerald-400" />
            <span>Mode d&apos;affichage :</span>
          </span>

          <div className="flex bg-slate-900 p-0.5 rounded-xl border border-slate-800">
            <button
              onClick={() => setViewMode('by_league')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                viewMode === 'by_league'
                  ? 'bg-emerald-500 text-black shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Par Compétition
            </button>
            <button
              onClick={() => setViewMode('chronological')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                viewMode === 'chronological'
                  ? 'bg-emerald-500 text-black shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Par Heure (GMT)
            </button>
          </div>
        </div>

        {/* Region Chips Filter */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
          <span className="text-slate-400 text-[11px] font-semibold flex items-center gap-1 mr-1 shrink-0">
            <Globe2 className="w-3.5 h-3.5 text-emerald-400" />
            <span>Région :</span>
          </span>
          <button
            onClick={() => {
              setSelectedRegionFilter('all');
              setSelectedLeagueFilter('all');
            }}
            className={`px-2.5 py-1 rounded-lg font-bold shrink-0 transition cursor-pointer ${
              selectedRegionFilter === 'all'
                ? 'bg-emerald-500 text-black shadow-sm'
                : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
            }`}
          >
            Toutes
          </button>
          <button
            onClick={() => {
              setSelectedRegionFilter('europe');
              setSelectedLeagueFilter('all');
            }}
            className={`px-2.5 py-1 rounded-lg font-bold shrink-0 transition cursor-pointer ${
              selectedRegionFilter === 'europe'
                ? 'bg-emerald-500 text-black shadow-sm'
                : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
            }`}
          >
            🇪🇺 Europe
          </button>
          <button
            onClick={() => {
              setSelectedRegionFilter('afrique');
              setSelectedLeagueFilter('all');
            }}
            className={`px-2.5 py-1 rounded-lg font-bold shrink-0 transition cursor-pointer ${
              selectedRegionFilter === 'afrique'
                ? 'bg-emerald-500 text-black shadow-sm'
                : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
            }`}
          >
            🌍 Afrique
          </button>
          <button
            onClick={() => {
              setSelectedRegionFilter('international');
              setSelectedLeagueFilter('all');
            }}
            className={`px-2.5 py-1 rounded-lg font-bold shrink-0 transition cursor-pointer ${
              selectedRegionFilter === 'international'
                ? 'bg-emerald-500 text-black shadow-sm'
                : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
            }`}
          >
            🌐 International
          </button>
          <button
            onClick={() => {
              setSelectedRegionFilter('amerique');
              setSelectedLeagueFilter('all');
            }}
            className={`px-2.5 py-1 rounded-lg font-bold shrink-0 transition cursor-pointer ${
              selectedRegionFilter === 'amerique'
                ? 'bg-emerald-500 text-black shadow-sm'
                : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
            }`}
          >
            🌎 Amérique
          </button>
          <button
            onClick={() => {
              setSelectedRegionFilter('asie');
              setSelectedLeagueFilter('all');
            }}
            className={`px-2.5 py-1 rounded-lg font-bold shrink-0 transition cursor-pointer ${
              selectedRegionFilter === 'asie'
                ? 'bg-emerald-500 text-black shadow-sm'
                : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
            }`}
          >
            🇸🇦 Asie
          </button>
        </div>

        {/* 4. LEAGUE EXPLORER: Select any worldwide league */}
        <div className="flex items-center gap-2 pt-1 border-t border-slate-800/60">
          <span className="text-slate-400 text-[11px] font-semibold flex items-center gap-1 shrink-0">
            <Trophy className="w-3.5 h-3.5 text-emerald-400" />
            <span>Championnat :</span>
          </span>
          <select
            value={selectedLeagueFilter}
            onChange={(e) => setSelectedLeagueFilter(e.target.value as 'all' | LeagueId)}
            className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500 font-medium"
          >
            <option value="all">Tous les championnats ({activeLeaguesWithCounts.length} disponibles)</option>
            {activeLeaguesWithCounts.map((league) => (
              <option key={league.id} value={league.id}>
                {league.flag} {league.name} ({league.country}) {league.todayCount > 0 ? `— ${league.todayCount} match(s)` : ''}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* SUMMARY STATUS BAR */}
      <div className="flex items-center justify-between text-xs text-slate-400 font-semibold px-1">
        <span>
          {filteredMatches.length} rencontre{filteredMatches.length > 1 ? 's' : ''} affichée{filteredMatches.length > 1 ? 's' : ''}
          {statusFilter !== 'all' ? ` (${statusFilter.toUpperCase()})` : ''} pour le {currentDay.dayLabel.toLowerCase()}
        </span>
        <span className="text-emerald-400 font-mono text-[11px]">
          Fuseau Africa/Conakry
        </span>
      </div>

      {/* EMPTY STATE */}
      {filteredMatches.length === 0 && (
        <div className="bg-[#121721] border border-slate-800 rounded-2xl p-8 text-center space-y-3">
          <p className="text-sm text-slate-300 font-medium">
            Aucun match ne correspond à vos critères de recherche ({statusFilter !== 'all' ? `filtre: ${statusFilter}` : 'aucun résultat'}) pour cette journée.
          </p>
          <button
            onClick={() => {
              setSearchQuery('');
              setStatusFilter('all');
              setSelectedRegionFilter('all');
              setSelectedLeagueFilter('all');
            }}
            className="text-xs text-emerald-400 font-bold underline cursor-pointer"
          >
            Réinitialiser tous les filtres
          </button>
        </div>
      )}

      {/* VIEW 1: GROUPED BY LEAGUE */}
      {viewMode === 'by_league' && filteredMatches.length > 0 && (
        <div className="space-y-4">
          {matchesByLeague.map((group) => {
            const isCollapsed = collapsedLeagues[group.leagueId];
            const liveInGroup = group.matches.filter((m) => m.status === 'live').length;

            return (
              <div
                key={group.leagueId}
                className="bg-[#121721] border border-slate-800/90 rounded-2xl overflow-hidden shadow-md space-y-2.5 p-3.5"
              >
                {/* League Header */}
                <div
                  onClick={() => toggleLeagueCollapse(group.leagueId)}
                  className="flex items-center justify-between cursor-pointer select-none pb-2 border-b border-slate-800/80"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-lg">{group.flag}</span>
                    <div>
                      <h3 className="font-extrabold text-sm text-white flex items-center gap-2">
                        <span>{group.leagueName}</span>
                        <span className="text-[10px] text-slate-400 font-normal">({group.country})</span>
                      </h3>
                      <span className="text-[10px] text-slate-400">
                        {group.matches.length} rencontre{group.matches.length > 1 ? 's' : ''}
                        {liveInGroup > 0 && <span className="text-rose-400 font-bold ml-1.5">· 🔴 {liveInGroup} en direct</span>}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold text-emerald-400 bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-800/50">
                      {group.matches.length}
                    </span>
                    {isCollapsed ? (
                      <ChevronDown className="w-4 h-4 text-slate-400" />
                    ) : (
                      <ChevronUp className="w-4 h-4 text-slate-400" />
                    )}
                  </div>
                </div>

                {/* Match Cards within League */}
                {!isCollapsed && (
                  <div className="space-y-2.5 pt-1">
                    {group.matches.map((match) => (
                      <MatchCard
                        key={match.id}
                        match={match}
                        onSelectMatch={onOpenMatchDetail}
                        onAddToBetSlip={onAddToBetSlip}
                        isSavedInBetSlip={savedPredictions.includes(
                          `${match.id}-${match.probabilities.primaryRecommendation}`
                        )}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* VIEW 2: CHRONOLOGICAL ORDER */}
      {viewMode === 'chronological' && filteredMatches.length > 0 && (
        <div className="space-y-3">
          {chronologicalMatches.map((match) => (
            <MatchCard
              key={match.id}
              match={match}
              onSelectMatch={onOpenMatchDetail}
              onAddToBetSlip={onAddToBetSlip}
              isSavedInBetSlip={savedPredictions.includes(
                `${match.id}-${match.probabilities.primaryRecommendation}`
              )}
            />
          ))}
        </div>
      )}
    </div>
  );
};
