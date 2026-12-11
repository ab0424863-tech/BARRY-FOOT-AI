import { apiFetch } from '../utils/apiFetch';
/**
 * Service de gestion des appels API Football pour BARRY FOOT AI.
 * Gère le cache intelligent, les quotas, les scores en direct et les erreurs réseau.
 */

import { FootballMatch, FootballApiResponse, LeagueInfo, LeagueId, LeagueRegion, MatchStatus } from '../types/football';
import { MATCHES_DATA, LEAGUES_CATALOG } from '../data/footballData';
import { reconcileMatchStatus } from '../utils/matchStatusUtils';

const CACHE_KEY_PREFIX = 'BARRY_FOOT_AI_MATCHES_CACHE_';
const LIVE_CACHE_TTL_MS = 30 * 1000; // 30 secondes pour les matchs en direct
const FIXTURES_CACHE_TTL_MS = 3 * 60 * 1000; // 3 minutes pour les journées futures

interface CachedData {
  timestamp: number;
  data: FootballApiResponse;
}

const inMemoryCacheMap = new Map<string, CachedData>();

export const footballApiService = {
  /**
   * Récupère la liste des matchs (aujourd'hui, en direct, filtrés par ligue/statut)
   */
  async getMatches(options?: {
    dayIndex?: number;
    status?: 'all' | 'live' | 'finished' | 'upcoming' | 'postponed' | 'cancelled';
    leagueId?: string;
    region?: string;
    forceRefresh?: boolean;
  }): Promise<FootballApiResponse> {
    const now = Date.now();
    const cacheKey = options?.dayIndex !== undefined ? `day-${options.dayIndex}` : 'all';
    const ttl = options?.dayIndex === undefined || options?.dayIndex === 0 ? LIVE_CACHE_TTL_MS : FIXTURES_CACHE_TTL_MS;

    if (!options?.forceRefresh) {
      const exactCached = inMemoryCacheMap.get(cacheKey);
      if (exactCached && now - exactCached.timestamp < ttl) {
        return this.filterResponse(exactCached.data, options);
      }
      // If requesting a specific day and 'all' is already cached & fresh, serve from 'all'
      if (options?.dayIndex !== undefined) {
        const allCached = inMemoryCacheMap.get('all');
        if (allCached && now - allCached.timestamp < ttl) {
          return this.filterResponse(allCached.data, options);
        }
      }
    }

    try {
      const params = new URLSearchParams();
      if (options?.dayIndex !== undefined) params.append('dayIndex', String(options.dayIndex));
      if (options?.status && options.status !== 'all') params.append('status', options.status);
      if (options?.leagueId && options.leagueId !== 'all') params.append('leagueId', options.leagueId);
      if (options?.region && options.region !== 'all') params.append('region', options.region);
      if (options?.forceRefresh) params.append('forceRefresh', 'true');

      const response = await apiFetch(`/api/football/matches?${params.toString()}`);

      if (!response.ok) {
        throw new Error(`Erreur API (${response.status})`);
      }

      const rawApiData: FootballApiResponse = await response.json();
      const verifiedMatches = (rawApiData.matches || []).map(reconcileMatchStatus);
      const apiData: FootballApiResponse = {
        ...rawApiData,
        matches: verifiedMatches,
        liveMatchesCount: verifiedMatches.filter((m) => m.status === 'live' || m.status === 'halftime').length,
      };

      // Cache only unfiltered day/all queries cleanly
      if (!options?.status && !options?.leagueId && !options?.region) {
        inMemoryCacheMap.set(cacheKey, {
          timestamp: now,
          data: apiData,
        });
        try {
          localStorage.setItem(`${CACHE_KEY_PREFIX}${cacheKey}`, JSON.stringify(apiData));
        } catch (storageErr) {
          console.warn('LocalStorage non disponible pour le cache football:', storageErr);
        }
      }

      return apiData;
    } catch (error) {
      console.warn('Échec de récupération API serveur, utilisation du cache de secours local:', error);

      // Fallback to localStorage cache (exact key or 'all')
      try {
        const saved =
          localStorage.getItem(`${CACHE_KEY_PREFIX}${cacheKey}`) ||
          localStorage.getItem(`${CACHE_KEY_PREFIX}all`);
        if (saved) {
          const parsed: FootballApiResponse = JSON.parse(saved);
          if (parsed.isLive && parsed.source.includes('Données Réelles') && Date.now() - Date.parse(parsed.lastUpdated) < 300000 && new Date(parsed.lastUpdated).toISOString().slice(0,10) === new Date().toISOString().slice(0,10)) return this.filterResponse({...parsed, isLive: false}, options);
        }
      } catch {}

      // Ultimate Fallback: Base vérifiée locale intégrée
      const conakryTime = new Intl.DateTimeFormat('fr-FR', {
        timeZone: 'Africa/Conakry',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }).format(new Date());

      const fallbackMatches: FootballMatch[] = [];
      const liveCount = fallbackMatches.filter((m) => m.status === 'live').length;

      const fallbackResponse: FootballApiResponse = {
        success: false,
        source: 'Données indisponibles (hors ligne)',
        isLive: false,
        lastUpdated: new Date().toISOString(),
        lastUpdatedConakry: `${conakryTime} GMT`,
        totalMatches: fallbackMatches.length,
        liveMatchesCount: liveCount,
        matches: fallbackMatches,
      };

      return this.filterResponse(fallbackResponse, options);
    }
  },

  /**
   * Récupère uniquement les matchs en direct pour un rafraîchissement rapide
   */
  async getLiveMatches(): Promise<FootballMatch[]> {
    try {
      const res = await apiFetch('/api/football/live');
      if (res.ok) {
        const data = await res.json();
        return (data.matches || []).map(reconcileMatchStatus);
      }
    } catch {}

    // Fallback strictly validated against Conakry GMT clock
    return [];
  },

  /**
   * Récupère le statut de connexion API et les quotas
   */
  async getApiStatus(): Promise<{
    apiConnected: boolean;
    currentTimeConakry: string;
    source: string;
    lastUpdated?: string;
  }> {
    try {
      const res = await apiFetch('/api/football/status');
      if (res.ok) {
        return await res.json();
      }
    } catch {}

    const conakryTime = new Intl.DateTimeFormat('fr-FR', {
      timeZone: 'Africa/Conakry',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(new Date());

    return {
      apiConnected: false,
      currentTimeConakry: `${conakryTime} GMT`,
      source: 'Données indisponibles',
    };
  },

  /**
   * Filtre les résultats d'un cache en fonction des options
   */
  filterResponse(
    response: FootballApiResponse,
    options?: {
      dayIndex?: number;
      status?: 'all' | 'live' | 'finished' | 'upcoming' | 'postponed' | 'cancelled';
      leagueId?: string;
      region?: string;
    }
  ): FootballApiResponse {
    let filtered = response.matches.map(reconcileMatchStatus);

    if (options?.dayIndex !== undefined) {
      filtered = filtered.filter((m) => m.dayIndex === options.dayIndex);
    }
    if (options?.status && options.status !== 'all') {
      if (options.status === 'live') {
        filtered = filtered.filter((m) => m.status === 'live' || m.status === 'halftime');
      } else {
        filtered = filtered.filter((m) => m.status === options.status);
      }
    }
    if (options?.leagueId && options.leagueId !== 'all') {
      filtered = filtered.filter((m) => m.leagueId === options.leagueId);
    }
    if (options?.region && options.region !== 'all') {
      filtered = filtered.filter((m) => m.leagueRegion === options.region);
    }

    return {
      ...response,
      totalMatches: filtered.length,
      liveMatchesCount: filtered.filter((m) => m.status === 'live' || m.status === 'halftime').length,
      matches: filtered,
    };
  },
};
