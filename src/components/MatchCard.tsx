import React, { useState } from 'react';
import { Clock, TrendingUp, Sparkles, PlusCircle, Check } from 'lucide-react';
import { FootballMatch, Team } from '../types/football';
import { getRecommendationOdds } from '../utils/predictionEngine';

const TeamLogo: React.FC<{ team: Team }> = ({ team }) => {
  const [imgFailed, setImgFailed] = useState(false);
  if (team.logoUrl && !imgFailed) {
    return (
      <img
        src={team.logoUrl}
        alt={team.shortName}
        className="w-7 h-7 object-contain"
        loading="lazy"
        onError={() => setImgFailed(true)}
      />
    );
  }
  return <span className="text-xl">{team.badge}</span>;
};

interface MatchCardProps {
  match: FootballMatch;
  onSelectMatch: (match: FootballMatch) => void;
  onAddToBetSlip: (match: FootballMatch, predictionText: string, odds: number) => void;
  isSavedInBetSlip?: boolean;
}

export const MatchCard: React.FC<MatchCardProps> = ({
  match,
  onSelectMatch,
  onAddToBetSlip,
  isSavedInBetSlip = false,
}) => {
  const p = match.probabilities;

  return (
    <div className="bg-[#121721] border border-slate-800/90 hover:border-emerald-500/40 rounded-2xl p-4 transition-all shadow-md group">
      {/* League & Kickoff header */}
      <div className="flex items-center justify-between text-xs text-slate-400 pb-2.5 border-b border-slate-800/60">
        <div className="flex items-center gap-1.5 font-medium truncate">
          <span className="text-base">{match.leagueFlag}</span>
          <span className="text-slate-300 font-semibold">{match.leagueName}</span>
          <span>·</span>
          <span className="text-slate-400">{match.round}</span>
        </div>

        {/* Dynamic Status / Time Badge */}
        {match.status === 'live' ? (
          <div className="flex items-center gap-1.5 text-rose-400 font-mono font-bold shrink-0 bg-rose-950/60 px-2.5 py-0.5 rounded-full border border-rose-500/50 animate-pulse shadow-sm shadow-rose-900/30">
            <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
            <span className="text-[11px] uppercase tracking-wide">EN DIRECT</span>
            {match.minute && <span className="text-white bg-rose-900/80 px-1 rounded text-[10px]">{match.minute}&apos;</span>}
          </div>
        ) : match.status === 'halftime' ? (
          <div className="flex items-center gap-1 text-amber-300 font-mono font-semibold shrink-0 bg-amber-950/60 px-2 py-0.5 rounded-md border border-amber-500/50">
            <span className="text-[11px] font-bold">⏸️ MI-TEMPS</span>
          </div>
        ) : match.status === 'finished' ? (
          <div className="flex items-center gap-1 text-slate-300 font-mono font-semibold shrink-0 bg-slate-800 px-2 py-0.5 rounded-md border border-slate-700">
            <span className="text-emerald-400 text-xs">✓</span>
            <span className="text-[11px] font-bold">TERMINÉ (FT)</span>
          </div>
        ) : match.status === 'postponed' ? (
          <div className="flex items-center gap-1 text-amber-300 font-mono font-semibold shrink-0 bg-amber-950/50 px-2 py-0.5 rounded-md border border-amber-600/40">
            <span className="text-[11px] font-bold">⚠️ REPORTÉ</span>
          </div>
        ) : match.status === 'cancelled' ? (
          <div className="flex items-center gap-1 text-rose-300 font-mono font-semibold shrink-0 bg-rose-950/50 px-2 py-0.5 rounded-md border border-rose-600/40">
            <span className="text-[11px] font-bold">❌ ANNULÉ</span>
          </div>
        ) : (
          <div className="flex items-center gap-1 text-emerald-400 font-mono font-semibold shrink-0 bg-emerald-950/40 px-2.5 py-0.5 rounded-md border border-emerald-900/40">
            <Clock className="w-3 h-3" />
            <span>À VENIR · {match.time} GMT</span>
          </div>
        )}
      </div>

      {/* Teams & Current Form */}
      <div className="py-3.5 flex items-center justify-between gap-2">
        {/* Home Team */}
        <div className="flex-1 flex flex-col items-center text-center">
          <div className="relative mb-1.5 flex items-center justify-center w-11 h-11 rounded-xl bg-slate-900 border border-slate-700/60 shadow-inner">
            <TeamLogo team={match.homeTeam} />
            <span className="absolute -bottom-1 -left-1 text-[9px] font-bold px-1 rounded bg-slate-800 text-slate-300 border border-slate-700">
              #{match.homeTeam.rank}
            </span>
          </div>
          <h4 className="font-bold text-sm text-white line-clamp-1 leading-snug">
            {match.homeTeam.name}
          </h4>
          {/* Form dots */}
          <div className="flex items-center gap-1 mt-1">
            {match.homeTeam.form.slice(-5).map((res, i) => (
              <span
                key={i}
                className={`w-3.5 h-3.5 text-[8px] font-bold rounded flex items-center justify-center ${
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
          <span className="text-[9px] text-slate-400 mt-1 font-mono">
            {match.homeTeam.goalsScoredAvg} b/m · {match.homeTeam.cleanSheetsPercent}% CS
          </span>
        </div>

        {/* Center: Live Score OR VS / Time */}
        <div className="flex flex-col items-center justify-center px-2 shrink-0 min-w-[70px]">
          {match.status === 'live' || match.status === 'halftime' || match.status === 'finished' ? (
            <div className="flex flex-col items-center">
              <div className="flex items-center gap-1.5 bg-slate-900 px-3 py-1 rounded-xl border border-slate-700 shadow-inner">
                <span className="text-lg font-black font-mono text-white">
                  {match.homeScore ?? 0}
                </span>
                <span className="text-xs font-bold text-slate-500">-</span>
                <span className="text-lg font-black font-mono text-white">
                  {match.awayScore ?? 0}
                </span>
              </div>
              <span className={`text-[9px] font-bold mt-1 uppercase ${
                match.status === 'live'
                  ? 'text-rose-400 animate-pulse'
                  : match.status === 'halftime'
                  ? 'text-amber-400'
                  : 'text-slate-400'
              }`}>
                {match.status === 'live'
                  ? `Score direct (${match.minute}')`
                  : match.status === 'halftime'
                  ? 'Mi-temps'
                  : 'Score final'}
              </span>
            </div>
          ) : match.status === 'postponed' ? (
            <div className="flex flex-col items-center">
              <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">Reporté</span>
              <span className="text-[9px] text-slate-500 mt-0.5">Date à fixer</span>
            </div>
          ) : match.status === 'cancelled' ? (
            <div className="flex flex-col items-center">
              <span className="text-xs font-bold text-rose-400 uppercase tracking-wider">Annulé</span>
              <span className="text-[9px] text-slate-500 mt-0.5">Match annulé</span>
            </div>
          ) : (
            <div className="flex flex-col items-center">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">VS</span>
              <span className="text-[10px] text-emerald-400 font-mono font-bold mt-0.5">{match.time} GMT</span>
              <span className="text-[9px] text-slate-400 font-medium">À venir</span>
            </div>
          )}
        </div>

        {/* Away Team */}
        <div className="flex-1 flex flex-col items-center text-center">
          <div className="relative mb-1.5 flex items-center justify-center w-11 h-11 rounded-xl bg-slate-900 border border-slate-700/60 shadow-inner">
            <TeamLogo team={match.awayTeam} />
            <span className="absolute -bottom-1 -right-1 text-[9px] font-bold px-1 rounded bg-slate-800 text-slate-300 border border-slate-700">
              #{match.awayTeam.rank}
            </span>
          </div>
          <h4 className="font-bold text-sm text-white line-clamp-1 leading-snug">
            {match.awayTeam.name}
          </h4>
          {/* Form dots */}
          <div className="flex items-center gap-1 mt-1">
            {match.awayTeam.form.slice(-5).map((res, i) => (
              <span
                key={i}
                className={`w-3.5 h-3.5 text-[8px] font-bold rounded flex items-center justify-center ${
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
          <span className="text-[9px] text-slate-400 mt-1 font-mono">
            {match.awayTeam.goalsScoredAvg} b/m · {match.awayTeam.cleanSheetsPercent}% CS
          </span>
        </div>
      </div>

      {/* 1N2 Probabilities Bar */}
      <div className="space-y-1.5 bg-slate-900/60 p-2.5 rounded-xl border border-slate-800/80">
        <div className="flex items-center justify-between text-[11px] text-slate-400 font-medium">
          <div className="flex items-center gap-1">
            <span className="text-emerald-400 font-bold">1: {p.homeWin}%</span>
            <span className="text-[10px] text-slate-500">({match.odds.home.toFixed(2)})</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="text-slate-300 font-bold">N: {p.draw}%</span>
            <span className="text-[10px] text-slate-500">({match.odds.draw.toFixed(2)})</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="text-emerald-400 font-bold">2: {p.awayWin}%</span>
            <span className="text-[10px] text-slate-500">({match.odds.away.toFixed(2)})</span>
          </div>
        </div>

        {/* Visual segmented bar */}
        <div className="w-full h-2 rounded-full overflow-hidden flex bg-slate-800">
          <div
            style={{ width: `${p.homeWin}%` }}
            className="bg-emerald-500 transition-all duration-500"
            title={`Victoire Domicile: ${p.homeWin}%`}
          />
          <div
            style={{ width: `${p.draw}%` }}
            className="bg-slate-500 transition-all duration-500"
            title={`Nul: ${p.draw}%`}
          />
          <div
            style={{ width: `${p.awayWin}%` }}
            className="bg-emerald-400 transition-all duration-500"
            title={`Victoire Extérieur: ${p.awayWin}%`}
          />
        </div>
      </div>

      {/* AI Key Prediction Box */}
      <div className="mt-2.5 flex items-center justify-between bg-emerald-950/30 border border-emerald-500/20 rounded-xl px-3 py-2">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
          <div>
            <div className="text-[10px] uppercase font-bold text-emerald-400 tracking-wider">
              Conseil IA Pro
            </div>
            <div className="text-xs font-bold text-white">
              {p.primaryRecommendation}
            </div>
          </div>
        </div>
        <div className="text-right">
          <div className="text-[10px] text-slate-400">Confiance</div>
          <div className="text-xs font-extrabold text-emerald-400 font-mono">
            {p.confidenceScore}%
          </div>
        </div>
      </div>

      {/* Action Buttons: Deep Analysis & Add to Bet Slip */}
      <div className="mt-3 flex items-center gap-2">
        <button
          onClick={() => onSelectMatch(match)}
          className="flex-1 flex items-center justify-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs py-2 rounded-xl transition cursor-pointer active:scale-98"
        >
          <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
          <span>Analyse & Probabilités Complètes</span>
        </button>

        <button
          onClick={() => onAddToBetSlip(match, p.primaryRecommendation, getRecommendationOdds(match))}
          title={isSavedInBetSlip ? 'Déjà dans votre carnet' : 'Ajouter à mon carnet de paris'}
          className={`flex items-center justify-center p-2 rounded-xl border transition cursor-pointer active:scale-95 ${
            isSavedInBetSlip
              ? 'bg-emerald-500/20 border-emerald-500/60 text-emerald-400'
              : 'bg-slate-900 border-slate-700/70 text-slate-300 hover:text-white hover:border-emerald-500/40'
          }`}
        >
          {isSavedInBetSlip ? (
            <Check className="w-4 h-4" />
          ) : (
            <PlusCircle className="w-4 h-4" />
          )}
        </button>
      </div>
    </div>
  );
};
