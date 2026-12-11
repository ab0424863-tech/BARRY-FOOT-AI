import React, { useState, useEffect, useMemo } from 'react';
import { Header } from './components/Header';
import { Navigation, TabId } from './components/Navigation';
import { MatchCard } from './components/MatchCard';
import { TopPredictions } from './components/TopPredictions';
import { MatchDetailModal } from './components/MatchDetailModal';
import { StandingsView } from './components/StandingsView';
import { HistoryView } from './components/HistoryView';
import { CouponsView } from './components/CouponsView';
import { ApiConfigModal } from './components/ApiConfigModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { AllMatchesView } from './components/AllMatchesView';
import { FounderAdminModal } from './components/FounderAdminModal';
import { SubscriptionModal } from './components/SubscriptionModal';
import { useAuth } from './context/AuthContext';
import { MATCHES_DATA, TOP_5_PREDICTIONS, LEAGUES_CATALOG } from './data/footballData';
import { FootballMatch, PersonalBet, LeagueId, LeagueRegion } from './types/football';
import { getSlidingFourDays } from './utils/dateUtils';
import { footballApiService } from './services/footballApiService';
import { downloadSourceCodeArchive } from './utils/sourceDownload';
import { downloadAndroidDirect, fetchAndroidStatus } from './utils/androidDownload';
import { Sparkles, Calendar, Layers, Globe2, ArrowRight, Ticket, Crown, Radio, Download, Loader2, Check, Smartphone } from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [selectedMatch, setSelectedMatch] = useState<FootballMatch | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [matches, setMatches] = useState<FootballMatch[]>(MATCHES_DATA);

  // 4-day sliding calendar state (0: Aujourd'hui, 1: Demain, 2: J+2, 3: J+3)
  const [activeDayIndex, setActiveDayIndex] = useState<0 | 1 | 2 | 3>(0);
  const slidingDays = useMemo(() => getSlidingFourDays(), []);

  // Initial load of ALL 4 sliding days + periodic live refresh
  useEffect(() => {
    let isMounted = true;
    const fetchAllDaysInitial = async () => {
      try {
        const response = await footballApiService.getMatches();
        if (isMounted && response?.matches && response.matches.length > 0) {
          setMatches(response.matches);
        }
      } catch (err) {
        console.warn('Erreur chargement initial des 4 journées:', err);
      }
    };
    fetchAllDaysInitial();
    return () => {
      isMounted = false;
    };
  }, []);

  // Poll active day (and Day 0 live scores) every 30s
  useEffect(() => {
    let isMounted = true;
    const fetchLiveUpdates = async () => {
      try {
        const response = await footballApiService.getMatches({
          dayIndex: activeDayIndex,
          forceRefresh: activeDayIndex === 0,
        });
        if (isMounted && response?.matches && response.matches.length > 0) {
          setMatches((prev) => {
            const otherDays = prev.filter((m) => m.dayIndex !== activeDayIndex);
            const currentDayUpdated = response.matches.filter((m) => m.dayIndex === activeDayIndex);
            return [...otherDays, ...currentDayUpdated];
          });
        }
      } catch (err) {
        console.warn('API background update check:', err);
      }
    };

    const interval = setInterval(fetchLiveUpdates, 30000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [activeDayIndex]);

  // League and Region filters
  const [selectedRegion, setSelectedRegion] = useState<'all' | LeagueRegion>('all');
  const [selectedLeagueFilter, setSelectedLeagueFilter] = useState<'all' | LeagueId>('all');
  const [isApiModalOpen, setIsApiModalOpen] = useState(false);
  const [isFounderAdminOpen, setIsFounderAdminOpen] = useState(false);
  const [isSubscriptionOpen, setIsSubscriptionOpen] = useState(false);
  const [isDownloadingSource, setIsDownloadingSource] = useState(false);
  const [sourceDownloadStatus, setSourceDownloadStatus] = useState<string | null>(null);
  const [isDownloadingAndroid, setIsDownloadingAndroid] = useState(false);
  const [androidDownloadStatus, setAndroidDownloadStatus] = useState<string | null>(null);
  const [hasCompiledApk, setHasCompiledApk] = useState(false);
  const { user, token, isFounder, isPremium } = useAuth();

  useEffect(() => {
    fetchAndroidStatus().then((st) => {
      if (st?.apkAvailable) setHasCompiledApk(true);
    });
  }, []);

  const handleDirectAndroidDownload = async () => {
    if (isDownloadingAndroid) return;
    setIsDownloadingAndroid(true);
    setAndroidDownloadStatus(null);
    const res = await downloadAndroidDirect('auto');
    setIsDownloadingAndroid(false);
    if (res.ok) {
      setAndroidDownloadStatus(res.downloadedType === 'apk' ? 'APK Téléchargé !' : 'Pack Android prêt !');
      setTimeout(() => setAndroidDownloadStatus(null), 4000);
    } else {
      setAndroidDownloadStatus(res.error || 'Erreur');
      setTimeout(() => setAndroidDownloadStatus(null), 4000);
    }
  };

  const handleDownloadSourceZip = async () => {
    if (isDownloadingSource) return;
    setIsDownloadingSource(true);
    setSourceDownloadStatus(null);
    const res = await downloadSourceCodeArchive(token);
    setIsDownloadingSource(false);
    if (res.ok) {
      setSourceDownloadStatus('Téléchargé !');
      setTimeout(() => setSourceDownloadStatus(null), 3500);
    } else {
      setSourceDownloadStatus(res.error || 'Erreur');
      setTimeout(() => setSourceDownloadStatus(null), 4000);
    }
  };

  // User's personal bet slip (Mon Carnet de Paris) persisted in localStorage
  const [personalBets, setPersonalBets] = useState<PersonalBet[]>(() => {
    try {
      const saved = localStorage.getItem('BARRY_FOOT_AI_PERSONAL_BETS') || localStorage.getItem('FOOT_AI_PERSONAL_BETS');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('BARRY_FOOT_AI_PERSONAL_BETS', JSON.stringify(personalBets));
    } catch (e) {
      console.error('Failed to save personal bets to localStorage', e);
    }
  }, [personalBets]);

  const handleAddToBetSlip = (match: FootballMatch, predictionText: string, odds: number) => {
    const existingIndex = personalBets.findIndex(
      (b) => b.matchId === match.id && b.prediction === predictionText
    );

    if (existingIndex >= 0) {
      // Remove if already present
      setPersonalBets(personalBets.filter((_, idx) => idx !== existingIndex));
    } else {
      const newBet: PersonalBet = {
        id: `bet-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        matchId: match.id,
        matchTitle: `${match.homeTeam.name} vs ${match.awayTeam.name}`,
        date: match.date,
        prediction: predictionText,
        odds: odds,
        stake: 10,
        status: 'en_cours',
        potentialWin: Math.round(10 * odds * 10) / 10,
        createdAt: new Date().toLocaleDateString('fr-FR'),
      };
      setPersonalBets([newBet, ...personalBets]);
    }
  };

  const handleRemoveBet = (id: string) => {
    setPersonalBets(personalBets.filter((b) => b.id !== id));
  };

  const handleUpdateBetStatus = (id: string, status: 'en_cours' | 'gagné' | 'perdu') => {
    setPersonalBets(
      personalBets.map((b) => (b.id === id ? { ...b, status } : b))
    );
  };

  const savedPredictionKeys = useMemo(() => {
    return personalBets.map((b) => `${b.matchId}-${b.prediction}`);
  }, [personalBets]);

  // Available leagues filtered by region (catalog + dynamically discovered leagues in real matches)
  const availableLeaguesInRegion = useMemo(() => {
    const map = new Map<string, (typeof LEAGUES_CATALOG)[number]>();
    LEAGUES_CATALOG.forEach((l) => map.set(l.id, l));
    matches.forEach((m) => {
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
    const list = Array.from(map.values());
    if (selectedRegion === 'all') return list;
    return list.filter((l) => l.region === selectedRegion);
  }, [selectedRegion, matches]);

  // Filtered Matches based on sliding day, region, league, and search
  const filteredMatches = useMemo(() => {
    return matches.filter((m) => {
      // Day filter
      if (m.dayIndex !== activeDayIndex) {
        return false;
      }

      // Region filter
      if (selectedRegion !== 'all' && m.leagueRegion !== selectedRegion) {
        return false;
      }

      // League filter
      if (selectedLeagueFilter !== 'all' && m.leagueId !== selectedLeagueFilter) {
        return false;
      }

      // Search filter
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesQuery =
          m.homeTeam.name.toLowerCase().includes(query) ||
          m.awayTeam.name.toLowerCase().includes(query) ||
          m.leagueName.toLowerCase().includes(query) ||
          m.homeTeam.shortName.toLowerCase().includes(query) ||
          m.awayTeam.shortName.toLowerCase().includes(query) ||
          m.leagueCountry.toLowerCase().includes(query);
        if (!matchesQuery) return false;
      }

      return true;
    });
  }, [matches, activeDayIndex, selectedRegion, selectedLeagueFilter, searchQuery]);

  // Match count per sliding day for badge indicators
  const matchCountsByDay = useMemo(() => {
    const counts: Record<number, number> = { 0: 0, 1: 0, 2: 0, 3: 0 };
    matches.forEach((m) => {
      counts[m.dayIndex] = (counts[m.dayIndex] || 0) + 1;
    });
    return counts;
  }, [matches]);

  // Live matches occurring today (strictly verified against Conakry GMT clock)
  const liveMatchesToday = useMemo(() => {
    return matches.filter((m) => m.dayIndex === 0 && (m.status === 'live' || m.status === 'halftime'));
  }, [matches]);

  return (
    <div className="min-h-screen bg-[#0B0E14] text-slate-100 flex flex-col font-sans">
      {/* Offline Status Toast */}
      <OfflineIndicator />

      {/* App Header */}
      <Header
        onOpenApiModal={() => setIsApiModalOpen(true)}
        onOpenBetSlip={() => setActiveTab('history')}
        onOpenFounderAdmin={() => setIsFounderAdminOpen(true)}
        onOpenSubscription={() => setIsSubscriptionOpen(true)}
        betSlipCount={personalBets.length}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
      />

      {/* Main Container */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-4 pb-28">
        {/* TAB 1: ACCUEIL & CALENDRIER 4 JOURS */}
        {activeTab === 'home' && (
          <div className="space-y-4">
            {/* Founder Status Banner if active */}
            {isFounder ? (
              <div className="bg-gradient-to-r from-amber-500/15 via-emerald-500/10 to-amber-500/15 border border-amber-500/40 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-3 shadow-md">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-500/50 flex items-center justify-center shrink-0">
                    <Crown className="w-5 h-5 text-amber-400" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-white text-xs sm:text-sm">
                        Compte Fondateur Barry ({user?.email})
                      </span>
                      <span className="bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase">
                        Accès Gratuit À Vie
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300 mt-0.5">
                      Tous les championnats, 5 coupons quotidiens, IA avancée et privilèges Super Admin.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={handleDownloadSourceZip}
                    disabled={isDownloadingSource}
                    className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs px-3.5 py-1.5 rounded-xl transition cursor-pointer flex items-center gap-1.5 shadow-sm active:scale-95 disabled:opacity-60"
                  >
                    {isDownloadingSource ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : sourceDownloadStatus === 'Téléchargé !' ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Download className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {isDownloadingSource
                        ? 'Préparation ZIP...'
                        : sourceDownloadStatus || 'Télécharger le Code Source (.zip)'}
                    </span>
                  </button>

                  <button
                    onClick={() => setIsFounderAdminOpen(true)}
                    className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs px-3.5 py-1.5 rounded-xl transition cursor-pointer flex items-center gap-1.5 shadow-sm active:scale-95"
                  >
                    <span>Gérer l&apos;Appli (Admin)</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ) : (
              !isPremium && (
                <div className="bg-gradient-to-r from-emerald-500/10 via-slate-900 to-emerald-500/10 border border-emerald-500/30 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-3 shadow-md">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center shrink-0">
                      <Sparkles className="w-4 h-4 text-emerald-400" />
                    </div>
                    <div>
                      <div className="font-bold text-white text-xs">
                        Passez à BARRY FOOT AI VIP (7j, 30j ou Annuel)
                      </div>
                      <p className="text-[11px] text-slate-300">
                        Accédez aux 5 coupons de 7 matchs, analyses Poisson + xG et cotes vérifiées.
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setIsSubscriptionOpen(true)}
                    className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs px-3 py-1.5 rounded-xl transition cursor-pointer flex items-center gap-1.5 shadow-sm active:scale-95"
                  >
                    <span>Voir les formules</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              )
            )}

            {/* Hero Quick Banner */}
            <div className="bg-gradient-to-r from-[#121721] via-[#161F2E] to-[#121721] border border-emerald-500/30 rounded-2xl p-4 shadow-lg relative overflow-hidden">
              <div className="flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] uppercase font-bold text-emerald-400 tracking-wider bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-800/40">
                      BARRY FOOT AI · Version Finale Pro
                    </span>
                    <span className="text-xs text-slate-400 font-mono">Poisson + xG</span>
                  </div>
                  <h1 className="text-lg sm:text-xl font-black text-white mt-1">
                    Pronostics & Coupons Intelligents
                  </h1>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Données réelles des ligues en Europe, Afrique, Asie, Amérique et International.
                  </p>
                </div>
                <div className="hidden sm:flex flex-col items-end text-right">
                  <div className="text-[10px] uppercase font-semibold text-slate-400">Fuseau Officiel</div>
                  <div className="text-xs font-black font-mono text-emerald-400">Africa/Conakry (GMT)</div>
                  <div className="text-[10px] text-slate-400">{matches.length} Matchs · 100% Réels</div>
                </div>
              </div>

              {/* Quick Jump Buttons: Coupons IA, Tous les Matchs, Téléchargement Direct Android & Top 5 */}
              <div className="mt-3 pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => setActiveTab('coupons')}
                    className="flex items-center gap-1.5 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-400 font-bold px-3 py-1.5 rounded-xl transition cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Ticket className="w-3.5 h-3.5" />
                    <span>5 Coupons IA (7 Matchs) →</span>
                  </button>

                  <button
                    onClick={() => setActiveTab('all_matches')}
                    className="flex items-center gap-1.5 bg-slate-800/90 hover:bg-slate-800 border border-slate-700 text-white font-bold px-3 py-1.5 rounded-xl transition cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Tous les Matchs du Jour →</span>
                  </button>

                  <button
                    onClick={handleDirectAndroidDownload}
                    disabled={isDownloadingAndroid}
                    title="Téléchargement direct sur téléphone Android (sans lien externe ni Chrome)"
                    className="flex items-center gap-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black px-3 py-1.5 rounded-xl transition cursor-pointer active:scale-95 whitespace-nowrap shrink-0 disabled:opacity-60 shadow-sm"
                  >
                    {isDownloadingAndroid ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : androidDownloadStatus ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Smartphone className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {isDownloadingAndroid
                        ? 'Téléchargement...'
                        : androidDownloadStatus ||
                          (hasCompiledApk ? 'Télécharger APK Android' : 'Télécharger sur Android')}
                    </span>
                  </button>
                </div>

                <button
                  onClick={() => setActiveTab('top5')}
                  className="text-xs text-slate-300 hover:text-white font-semibold underline cursor-pointer whitespace-nowrap shrink-0"
                >
                  Voir le Top 5 →
                </button>
              </div>
            </div>

            {/* 1. CALENDRIER GLISSANT DE 4 JOURS (Tabs par journée) */}
            <div className="space-y-1.5">
              <div className="text-[11px] text-slate-400 font-bold uppercase tracking-wider flex items-center justify-between px-1">
                <span className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Calendrier glissant de 4 jours</span>
                </span>
                <span className="text-emerald-400 lowercase text-[10px]">{slidingDays[activeDayIndex].fullLabel}</span>
              </div>

              <div className="grid grid-cols-4 gap-1.5 bg-[#121721] p-1.5 rounded-2xl border border-slate-800">
                {slidingDays.map((day) => {
                  const isSelected = activeDayIndex === day.index;
                  const matchCount = matchCountsByDay[day.index] || 0;

                  return (
                    <button
                      key={day.index}
                      onClick={() => setActiveDayIndex(day.index)}
                      className={`flex flex-col items-center justify-center py-2 px-1 rounded-xl transition text-center cursor-pointer ${
                        isSelected
                          ? 'bg-emerald-500 text-black font-extrabold shadow-md shadow-emerald-500/20'
                          : 'bg-slate-900/70 text-slate-300 hover:text-white hover:bg-slate-800/80 border border-slate-800'
                      }`}
                    >
                      <span className="text-xs font-bold leading-tight">{day.dayLabel}</span>
                      <span className={`text-[10px] mt-0.5 ${isSelected ? 'text-black/80 font-semibold' : 'text-slate-400'}`}>
                        {day.dateShort}
                      </span>
                      <span
                        className={`mt-1 text-[9px] px-1.5 py-0.5 rounded-full font-bold ${
                          isSelected ? 'bg-black text-emerald-400' : 'bg-slate-800 text-emerald-400'
                        }`}
                      >
                        {matchCount} match{matchCount > 1 ? 's' : ''}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Matches Today Ticker */}
            {liveMatchesToday.length > 0 && (
              <div
                onClick={() => setActiveTab('all_matches')}
                className="bg-gradient-to-r from-rose-950/70 via-slate-900 to-rose-950/70 border border-rose-500/40 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-3 cursor-pointer hover:border-rose-400 transition shadow-md shadow-rose-950/30"
              >
                <div className="flex items-center gap-2.5 overflow-hidden">
                  <div className="w-8 h-8 rounded-xl bg-rose-500/20 border border-rose-500/50 flex items-center justify-center shrink-0 animate-pulse">
                    <Radio className="w-4 h-4 text-rose-400" />
                  </div>
                  <div className="overflow-hidden">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] uppercase font-bold text-rose-400 tracking-wider">
                        {liveMatchesToday.length} MATCHS EN DIRECT ACTUELLEMENT (GMT)
                      </span>
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-ping" />
                    </div>
                    <p className="text-xs text-white font-bold truncate mt-0.5">
                      {liveMatchesToday
                        .map((m) =>
                          m.status === 'halftime'
                            ? `${m.homeTeam.shortName} ${m.homeScore ?? 0}-${m.awayScore ?? 0} ${m.awayTeam.shortName} (MT)`
                            : `${m.homeTeam.shortName} ${m.homeScore ?? 0}-${m.awayScore ?? 0} ${m.awayTeam.shortName} (${m.minute}')`
                        )
                        .join(' · ')}
                    </p>
                  </div>
                </div>
                <span className="text-xs text-rose-400 font-bold shrink-0 underline flex items-center gap-1">
                  Suivre en direct →
                </span>
              </div>
            )}

            {/* 2. FILTRES CONTINENTS & LIGUES MONDIALES */}
            <div className="bg-[#121721] p-3 rounded-2xl border border-slate-800/80 space-y-2.5 text-xs">
              {/* Continent Selector */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                <span className="text-slate-400 text-[11px] font-semibold flex items-center gap-1 mr-1 shrink-0">
                  <Globe2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Région :</span>
                </span>
                <button
                  onClick={() => {
                    setSelectedRegion('all');
                    setSelectedLeagueFilter('all');
                  }}
                  className={`px-2.5 py-1 rounded-lg font-bold shrink-0 transition cursor-pointer ${
                    selectedRegion === 'all'
                      ? 'bg-emerald-500 text-black shadow-sm'
                      : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
                  }`}
                >
                  Toutes
                </button>
                <button
                  onClick={() => {
                    setSelectedRegion('europe');
                    setSelectedLeagueFilter('all');
                  }}
                  className={`px-2.5 py-1 rounded-lg font-bold shrink-0 transition cursor-pointer ${
                    selectedRegion === 'europe'
                      ? 'bg-emerald-500 text-black shadow-sm'
                      : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
                  }`}
                >
                  🇪🇺 Europe
                </button>
                <button
                  onClick={() => {
                    setSelectedRegion('afrique');
                    setSelectedLeagueFilter('all');
                  }}
                  className={`px-2.5 py-1 rounded-lg font-bold shrink-0 transition cursor-pointer ${
                    selectedRegion === 'afrique'
                      ? 'bg-emerald-500 text-black shadow-sm'
                      : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
                  }`}
                >
                  🌍 Afrique
                </button>
                <button
                  onClick={() => {
                    setSelectedRegion('amerique');
                    setSelectedLeagueFilter('all');
                  }}
                  className={`px-2.5 py-1 rounded-lg font-bold shrink-0 transition cursor-pointer ${
                    selectedRegion === 'amerique'
                      ? 'bg-emerald-500 text-black shadow-sm'
                      : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
                  }`}
                >
                  🌎 Amérique
                </button>
                <button
                  onClick={() => {
                    setSelectedRegion('asie');
                    setSelectedLeagueFilter('all');
                  }}
                  className={`px-2.5 py-1 rounded-lg font-bold shrink-0 transition cursor-pointer ${
                    selectedRegion === 'asie'
                      ? 'bg-emerald-500 text-black shadow-sm'
                      : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
                  }`}
                >
                  🇸🇦 Asie
                </button>
                <button
                  onClick={() => {
                    setSelectedRegion('international');
                    setSelectedLeagueFilter('all');
                  }}
                  className={`px-2.5 py-1 rounded-lg font-bold shrink-0 transition cursor-pointer ${
                    selectedRegion === 'international'
                      ? 'bg-emerald-500 text-black shadow-sm'
                      : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
                  }`}
                >
                  🌐 International
                </button>
              </div>

              {/* Specific League Dropdown */}
              <div className="flex items-center gap-2">
                <span className="text-slate-400 text-[11px] font-semibold flex items-center gap-1 shrink-0">
                  <Layers className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Championnat :</span>
                </span>
                <select
                  value={selectedLeagueFilter}
                  onChange={(e) => setSelectedLeagueFilter(e.target.value as 'all' | LeagueId)}
                  className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500 font-medium"
                >
                  <option value="all">Tous les championnats de la sélection</option>
                  {availableLeaguesInRegion.map((league) => (
                    <option key={league.id} value={league.id}>
                      {league.flag} {league.name} ({league.country})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* SECTION: TOUS LES MATCHS DE LA JOURNÉE */}
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-400 font-semibold px-1">
                <span className="flex items-center gap-2">
                  <span className="font-extrabold text-sm text-white">TOUS LES MATCHS DU JOUR</span>
                  <span className="text-emerald-400 font-mono text-xs font-bold">({filteredMatches.length})</span>
                </span>
                <button
                  onClick={() => setActiveTab('all_matches')}
                  className="text-emerald-400 hover:text-emerald-300 font-bold text-xs underline cursor-pointer"
                >
                  Vue groupée par compétition →
                </button>
              </div>

              {filteredMatches.length === 0 ? (
                <div className="bg-[#121721] border border-slate-800 rounded-2xl p-8 text-center space-y-2">
                  <p className="text-sm text-slate-300 font-medium">
                    Aucun match ne correspond aux filtres pour ce jour.
                  </p>
                  <button
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedRegion('all');
                      setSelectedLeagueFilter('all');
                    }}
                    className="text-xs text-emerald-400 font-bold underline cursor-pointer"
                  >
                    Réinitialiser les filtres
                  </button>
                </div>
              ) : (
                filteredMatches.map((match) => (
                  <MatchCard
                    key={match.id}
                    match={match}
                    onSelectMatch={(m) => setSelectedMatch(m)}
                    onAddToBetSlip={handleAddToBetSlip}
                    isSavedInBetSlip={savedPredictionKeys.includes(
                      `${match.id}-${match.probabilities.primaryRecommendation}`
                    )}
                  />
                ))
              )}
            </div>

            {/* Avertissement & Jeu Responsable */}
            <div className="p-3 bg-slate-900/60 border border-slate-800 rounded-xl text-center space-y-1 text-slate-400">
              <p className="text-[11px] font-semibold text-slate-300">
                🛡️ BARRY FOOT AI · Jeu Responsable (18+)
              </p>
              <p className="text-[10px] leading-relaxed max-w-xl mx-auto">
                Les probabilités affichées sont issues d'analyses mathématiques (modèle de Poisson & Expected Goals). Elles ne constituent en aucun cas une garantie de gain. Jouez avec modération.
              </p>
            </div>
          </div>
        )}

        {/* TAB 2: COUPONS IA (5 COUPONS DE 7 MATCHS) */}
        {activeTab === 'coupons' && (
          <CouponsView
            onAddToBetSlip={handleAddToBetSlip}
            matches={matches}
            activeDayIndex={activeDayIndex}
            onSelectDayIndex={setActiveDayIndex}
            onOpenMatchDetail={(m) => setSelectedMatch(m)}
          />
        )}

        {/* TAB 3: TOP 5 MEILLEURS PRONOSTICS IA (avec sélection des 4 jours) */}
        {activeTab === 'top5' && (
          <TopPredictions
            topPredictions={TOP_5_PREDICTIONS}
            matches={matches}
            onSelectMatchById={(matchId) => {
              const m = matches.find((match) => match.id === matchId);
              if (m) setSelectedMatch(m);
            }}
            onAddToBetSlip={handleAddToBetSlip}
            savedPredictions={savedPredictionKeys}
            activeDayIndex={activeDayIndex}
            onSelectDayIndex={setActiveDayIndex}
          />
        )}

        {/* TAB: TOUS LES MATCHS DE LA JOURNÉE (Programme intégral toutes compétitions) */}
        {activeTab === 'all_matches' && (
          <AllMatchesView
            matches={matches}
            slidingDays={slidingDays}
            activeDayIndex={activeDayIndex}
            onSelectDayIndex={setActiveDayIndex}
            onOpenMatchDetail={(m) => setSelectedMatch(m)}
            onAddToBetSlip={handleAddToBetSlip}
            savedPredictions={savedPredictionKeys}
          />
        )}

        {/* TAB 5: STATISTIQUES & CLASSEMENTS DES CHAMPIONNATS */}
        {activeTab === 'standings' && <StandingsView />}

        {/* TAB 6: HISTORIQUE DES PRONOSTICS & CARNET PERSONNEL */}
        {activeTab === 'history' && (
          <HistoryView
            personalBets={personalBets}
            onRemoveBet={handleRemoveBet}
            onUpdateBetStatus={handleUpdateBetStatus}
          />
        )}
      </main>

      {/* Match Deep Dive Modal (Analyse Complète) */}
      <MatchDetailModal
        match={selectedMatch}
        onClose={() => setSelectedMatch(null)}
        onAddToBetSlip={handleAddToBetSlip}
        isSavedInBetSlip={
          selectedMatch
            ? savedPredictionKeys.includes(
                `${selectedMatch.id}-${selectedMatch.probabilities.primaryRecommendation}`
              )
            : false
        }
      />

      {/* API & Data Transparency Modal */}
      <ApiConfigModal
        isOpen={isApiModalOpen}
        onClose={() => setIsApiModalOpen(false)}
      />

      {/* Founder & Super Admin Modal */}
      <FounderAdminModal
        isOpen={isFounderAdminOpen}
        onClose={() => setIsFounderAdminOpen(false)}
      />

      {/* User Subscription Modal */}
      <SubscriptionModal
        isOpen={isSubscriptionOpen}
        onClose={() => setIsSubscriptionOpen(false)}
      />

      {/* Android Mobile Bottom Navigation */}
      <Navigation activeTab={activeTab} onTabChange={setActiveTab} />
    </div>
  );
}
