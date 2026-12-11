import React, { useState } from 'react';
import { Trophy, Activity, Target, ShieldCheck, Globe2 } from 'lucide-react';
import { STANDINGS, LEAGUES_CATALOG } from '../data/footballData';
import { LeagueId, LeagueRegion } from '../types/football';

export const StandingsView: React.FC = () => {
  const [selectedRegion, setSelectedRegion] = useState<'all' | LeagueRegion>('all');
  const [selectedLeague, setSelectedLeague] = useState<LeagueId>('ligue1');

  // Filter leagues by region
  const availableLeagues = LEAGUES_CATALOG.filter((l) => {
    const table = STANDINGS[l.id];
    // Only display leagues with defined standings
    if (!table || table.length === 0) return false;
    if (selectedRegion === 'all') return true;
    return l.region === selectedRegion;
  });

  const currentTable = STANDINGS[selectedLeague] || STANDINGS['ligue1'] || [];
  const currentLeagueInfo = LEAGUES_CATALOG.find((l) => l.id === selectedLeague) || LEAGUES_CATALOG[0];

  // League summary stats
  const totalMatches = currentTable.reduce((acc, row) => acc + row.played, 0) / 2 || 1;
  const totalGoals = currentTable.reduce((acc, row) => acc + row.goalsFor, 0);
  const avgGoalsPerMatch = (totalGoals / totalMatches).toFixed(2);
  const bestAttack = [...currentTable].sort((a, b) => b.goalsFor - a.goalsFor)[0];
  const bestDefense = [...currentTable].sort((a, b) => a.goalsAgainst - b.goalsAgainst)[0];

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-[#121721] to-[#161F2E] border border-slate-800 rounded-2xl p-4 shadow-md">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center">
            <Trophy className="w-4 h-4 text-emerald-400" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-white">Classements & Statistiques Officielles</h2>
            <p className="text-xs text-slate-400">Ligues majeures d Europe, d Afrique, d Asie et d Amérique</p>
          </div>
        </div>

        {/* Region Filter */}
        <div className="mt-3.5 flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
          <button
            onClick={() => {
              setSelectedRegion('all');
              setSelectedLeague('ligue1');
            }}
            className={`flex items-center gap-1 px-3 py-1.5 rounded-xl font-bold shrink-0 transition ${
              selectedRegion === 'all'
                ? 'bg-emerald-500 text-black shadow-sm'
                : 'bg-slate-900/90 text-slate-300 hover:text-white border border-slate-800'
            }`}
          >
            <Globe2 className="w-3.5 h-3.5" />
            <span>Tous</span>
          </button>
          <button
            onClick={() => {
              setSelectedRegion('europe');
              setSelectedLeague('ligue1');
            }}
            className={`px-3 py-1.5 rounded-xl font-bold shrink-0 transition ${
              selectedRegion === 'europe'
                ? 'bg-emerald-500 text-black shadow-sm'
                : 'bg-slate-900/90 text-slate-300 hover:text-white border border-slate-800'
            }`}
          >
            🇪🇺 Europe
          </button>
          <button
            onClick={() => {
              setSelectedRegion('afrique');
              setSelectedLeague('botola-pro');
            }}
            className={`px-3 py-1.5 rounded-xl font-bold shrink-0 transition ${
              selectedRegion === 'afrique'
                ? 'bg-emerald-500 text-black shadow-sm'
                : 'bg-slate-900/90 text-slate-300 hover:text-white border border-slate-800'
            }`}
          >
            🌍 Afrique
          </button>
          <button
            onClick={() => {
              setSelectedRegion('asie');
              setSelectedLeague('saudi-pro-league');
            }}
            className={`px-3 py-1.5 rounded-xl font-bold shrink-0 transition ${
              selectedRegion === 'asie'
                ? 'bg-emerald-500 text-black shadow-sm'
                : 'bg-slate-900/90 text-slate-300 hover:text-white border border-slate-800'
            }`}
          >
            🇸🇦 Asie & Arabie
          </button>
        </div>

        {/* League Selector Tabs */}
        <div className="mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
          {availableLeagues.map((league) => (
            <button
              key={league.id}
              onClick={() => setSelectedLeague(league.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-semibold shrink-0 transition ${
                selectedLeague === league.id
                  ? 'bg-slate-800 text-emerald-400 border border-emerald-500/50 font-bold'
                  : 'bg-slate-900/80 text-slate-400 hover:text-white border border-slate-800/80'
              }`}
            >
              <span>{league.flag}</span>
              <span>{league.name}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Key League Stats Widget */}
      <div className="grid grid-cols-3 gap-2 text-center text-xs">
        <div className="bg-[#121721] p-3 rounded-2xl border border-slate-800">
          <Activity className="w-4 h-4 text-emerald-400 mx-auto mb-1" />
          <div className="text-slate-400 text-[10px]">Moyenne de buts</div>
          <div className="text-sm font-black text-white font-mono mt-0.5">{avgGoalsPerMatch} b/m</div>
        </div>
        <div className="bg-[#121721] p-3 rounded-2xl border border-slate-800">
          <Target className="w-4 h-4 text-emerald-400 mx-auto mb-1" />
          <div className="text-slate-400 text-[10px]">Meilleure Attaque</div>
          <div className="text-xs font-bold text-white truncate mt-0.5">{bestAttack?.teamName || '-'}</div>
          <div className="text-[10px] text-emerald-400 font-mono">{bestAttack?.goalsFor} buts</div>
        </div>
        <div className="bg-[#121721] p-3 rounded-2xl border border-slate-800">
          <ShieldCheck className="w-4 h-4 text-emerald-400 mx-auto mb-1" />
          <div className="text-slate-400 text-[10px]">Meilleure Défense</div>
          <div className="text-xs font-bold text-white truncate mt-0.5">{bestDefense?.teamName || '-'}</div>
          <div className="text-[10px] text-emerald-400 font-mono">{bestDefense?.goalsAgainst} encaissés</div>
        </div>
      </div>

      {/* Standings Table */}
      <div className="bg-[#121721] border border-slate-800/90 rounded-2xl overflow-hidden shadow-md">
        <div className="p-3 bg-slate-900/60 border-b border-slate-800 flex items-center justify-between text-xs">
          <span className="font-bold text-white flex items-center gap-1.5">
            <span>{currentLeagueInfo.flag}</span>
            <span>{currentLeagueInfo.name}</span>
          </span>
          <span className="text-slate-400 text-[11px]">{currentLeagueInfo.country}</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-900/90 text-[10px] uppercase font-bold text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2.5 px-3 w-8 text-center">#</th>
                <th className="py-2.5 px-3">Club</th>
                <th className="py-2.5 px-2 text-center">J</th>
                <th className="py-2.5 px-2 text-center">V</th>
                <th className="py-2.5 px-2 text-center">N</th>
                <th className="py-2.5 px-2 text-center">D</th>
                <th className="py-2.5 px-2 text-center hidden sm:table-cell">BP</th>
                <th className="py-2.5 px-2 text-center hidden sm:table-cell">BC</th>
                <th className="py-2.5 px-2 text-center">Diff</th>
                <th className="py-2.5 px-3 text-center text-emerald-400 font-extrabold">PTS</th>
                <th className="py-2.5 px-3 text-center hidden md:table-cell">Forme</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {currentTable.map((row) => (
                <tr key={row.rank} className="hover:bg-slate-800/40 transition">
                  {/* Rank */}
                  <td className="py-2.5 px-3 text-center font-bold font-mono">
                    <span
                      className={`inline-flex items-center justify-center w-5 h-5 rounded-md text-[10px] ${
                        row.rank <= 3
                          ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                          : row.rank <= 5
                          ? 'bg-blue-500/20 text-blue-400'
                          : 'text-slate-400'
                      }`}
                    >
                      {row.rank}
                    </span>
                  </td>

                  {/* Club */}
                  <td className="py-2.5 px-3 font-bold text-white flex items-center gap-2">
                    <div
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: row.badgeColor }}
                    />
                    <span className="truncate max-w-[130px] sm:max-w-none">{row.teamName}</span>
                  </td>

                  {/* Played, Won, Drawn, Lost */}
                  <td className="py-2.5 px-2 text-center font-mono text-slate-300">{row.played}</td>
                  <td className="py-2.5 px-2 text-center font-mono text-emerald-400">{row.won}</td>
                  <td className="py-2.5 px-2 text-center font-mono text-slate-400">{row.drawn}</td>
                  <td className="py-2.5 px-2 text-center font-mono text-rose-400">{row.lost}</td>

                  {/* BP, BC */}
                  <td className="py-2.5 px-2 text-center font-mono text-slate-400 hidden sm:table-cell">
                    {row.goalsFor}
                  </td>
                  <td className="py-2.5 px-2 text-center font-mono text-slate-400 hidden sm:table-cell">
                    {row.goalsAgainst}
                  </td>

                  {/* Diff */}
                  <td
                    className={`py-2.5 px-2 text-center font-mono font-bold ${
                      row.goalDiff > 0
                        ? 'text-emerald-400'
                        : row.goalDiff < 0
                        ? 'text-rose-400'
                        : 'text-slate-400'
                    }`}
                  >
                    {row.goalDiff > 0 ? `+${row.goalDiff}` : row.goalDiff}
                  </td>

                  {/* Points */}
                  <td className="py-2.5 px-3 text-center font-mono font-black text-white text-sm bg-slate-900/60">
                    {row.points}
                  </td>

                  {/* Recent Form */}
                  <td className="py-2.5 px-3 text-center hidden md:table-cell">
                    <div className="flex items-center justify-center gap-1">
                      {row.form.map((res, i) => (
                        <span
                          key={i}
                          className={`w-3.5 h-3.5 rounded text-[8px] font-bold flex items-center justify-center ${
                            res === 'V'
                              ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                              : res === 'N'
                              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                              : 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                          }`}
                        >
                          {res}
                        </span>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
