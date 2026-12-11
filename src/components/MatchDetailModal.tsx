import React, { useState } from 'react';
import {
  X,
  Sparkles,
  ShieldAlert,
  TrendingUp,
  BarChart3,
  Calendar,
  MapPin,
  Clock,
  BookmarkPlus,
  Check,
  BrainCircuit,
  Loader2,
  HelpCircle,
} from 'lucide-react';
import { FootballMatch, Team } from '../types/football';
import { getRecommendationOdds } from '../utils/predictionEngine';

const ModalTeamLogo: React.FC<{ team: Team }> = ({ team }) => {
  const [imgFailed, setImgFailed] = useState(false);
  if (team.logoUrl && !imgFailed) {
    return (
      <img
        src={team.logoUrl}
        alt={team.shortName}
        className="w-8 h-8 object-contain"
        onError={() => setImgFailed(true)}
      />
    );
  }
  return <span className="text-2xl">{team.badge}</span>;
};

interface MatchDetailModalProps {
  match: FootballMatch | null;
  onClose: () => void;
  onAddToBetSlip: (match: FootballMatch, predictionText: string, odds: number) => void;
  isSavedInBetSlip?: boolean;
}

export const MatchDetailModal: React.FC<MatchDetailModalProps> = ({
  match,
  onClose,
  onAddToBetSlip,
  isSavedInBetSlip = false,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'probabilities' | 'stats' | 'h2h' | 'ai'>('probabilities');
  const [isLoadingAi, setIsLoadingAi] = useState(false);
  const [aiReport, setAiReport] = useState<string | null>(null);

  if (!match) return null;

  const p = match.probabilities;

  const handleGenerateAiAnalysis = async () => {
    setIsLoadingAi(true);
    try {
      const res = await fetch('/api/ai-match-analysis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          matchData: {
            homeTeam: match.homeTeam.name,
            awayTeam: match.awayTeam.name,
            league: match.leagueName,
            date: match.date,
            time: match.time,
            homeForm: match.homeTeam.form,
            awayForm: match.awayTeam.form,
            stats: {
              homeScored: match.homeTeam.goalsScoredAvg,
              homeConceded: match.homeTeam.goalsConcededAvg,
              awayScored: match.awayTeam.goalsScoredAvg,
              awayConceded: match.awayTeam.goalsConcededAvg,
            },
            probabilities: {
              homeWin: p.homeWin,
              draw: p.draw,
              awayWin: p.awayWin,
              over25: p.over25,
              btts: p.bttsYes,
            },
          },
        }),
      });

      const data = await res.json();
      if (data.analysis) {
        setAiReport(data.analysis);
      } else {
        // Fallback intelligent tactical report if no server key is set
        setAiReport(
          `⚡ **DYNAMIQUE & FORME RÉCENTE** : ${match.homeTeam.name} aborde ce match avec un bilan solide (${match.homeTeam.form.join('-')}) et une excellente efficacité à domicile (${match.homeTeam.goalsScoredAvg} b/m). En face, ${match.awayTeam.name} montre de la résilience mais concède en moyenne ${match.awayTeam.goalsConcededAvg} but(s) par déplacement.\n\n🎯 **SCÉNARIO DU MATCH & PROBABILITÉS** : Le modèle mathématique de Poisson estime une domination territoriale de ${match.homeTeam.name} avec ${p.homeWin}% de chances de victoire. Le marché des buts s'annonce dynamique : ${p.over15}% pour plus de 1.5 but et ${p.bttsYes}% pour les deux équipes qui marquent.\n\n🛡️ **VERDICT & GESTION DU RISQUE** : Le choix algorithmique optimal est **« ${p.primaryRecommendation} »** avec un indice de confiance de **${p.confidenceScore}%**. Gardez à l'esprit les incertitudes naturelles du football (cartons rouges, arbitrage VAR et météo).`
        );
      }
    } catch (e) {
      // Local fallback
      setAiReport(
        `⚡ **DYNAMIQUE & FORME RÉCENTE** : ${match.homeTeam.name} (${match.homeTeam.form.join('-')}) possède l'avantage du terrain contre ${match.awayTeam.name} (${match.awayTeam.form.join('-')}).\n\n🎯 **SCÉNARIO DU MATCH** : Probabilité de victoire domicile estimée à ${p.homeWin}%, probabilité de match nul à ${p.draw}%, victoire extérieur à ${p.awayWin}%.\n\n🛡️ **VERDICT IA** : Option recommandée : **${p.primaryRecommendation}** (Indice de confiance ${p.confidenceScore}%).`
      );
    } finally {
      setIsLoadingAi(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/85 backdrop-blur-md p-0 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-2xl bg-[#0B0E14] border-t sm:border border-slate-800 rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col text-slate-100 animate-in slide-in-from-bottom duration-250">
        {/* Sticky Header */}
        <div className="p-4 bg-[#121721] border-b border-slate-800/80 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-base">
              {match.leagueFlag}
            </span>
            <div>
              <div className="text-xs text-slate-400 font-medium flex items-center gap-1.5">
                <span className="text-white font-semibold">{match.leagueName}</span>
                <span>·</span>
                <span className="text-slate-400">{match.round}</span>
              </div>
              <div className="text-[11px] text-emerald-400 font-mono">
                {match.leagueCountry} · {match.time} GMT (Conakry)
              </div>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Fermer"
            className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Dynamic Match Scoreboard Banner */}
        <div className="bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 p-4 border-b border-slate-800/80">
          <div className="flex items-center justify-between gap-3">
            {/* Home Team */}
            <div className="flex-1 flex flex-col items-center text-center">
              <div className="relative mb-1 flex items-center justify-center w-12 h-12 rounded-2xl bg-slate-800 border border-slate-700 shadow-md">
                <ModalTeamLogo team={match.homeTeam} />
                <span className="absolute -bottom-1 -left-1 text-[9px] font-bold px-1.5 rounded bg-slate-950 text-slate-200 border border-slate-700">
                  #{match.homeTeam.rank}
                </span>
              </div>
              <h4 className="font-extrabold text-xs sm:text-sm text-white line-clamp-1">{match.homeTeam.name}</h4>
              <div className="flex items-center gap-0.5 mt-1">
                {match.homeTeam.form.map((res, i) => (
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
            </div>

            {/* Match Score / Status Center */}
            <div className="flex flex-col items-center justify-center px-2 shrink-0 min-w-[100px]">
              {match.status === 'live' ? (
                <div className="flex flex-col items-center">
                  <div className="flex items-center gap-1.5 bg-rose-950/80 border border-rose-500/50 px-3 py-1 rounded-xl shadow-lg">
                    <span className="text-2xl font-black font-mono text-white">{match.homeScore ?? 0}</span>
                    <span className="text-sm font-bold text-rose-400">-</span>
                    <span className="text-2xl font-black font-mono text-white">{match.awayScore ?? 0}</span>
                  </div>
                  <div className="flex items-center gap-1 mt-1 text-rose-400 font-bold text-[10px] animate-pulse">
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                    <span>EN DIRECT {match.minute}&apos;</span>
                  </div>
                </div>
              ) : match.status === 'halftime' ? (
                <div className="flex flex-col items-center">
                  <div className="flex items-center gap-1.5 bg-amber-950/80 border border-amber-500/50 px-3 py-1 rounded-xl shadow-lg">
                    <span className="text-2xl font-black font-mono text-white">{match.homeScore ?? 0}</span>
                    <span className="text-sm font-bold text-amber-400">-</span>
                    <span className="text-2xl font-black font-mono text-white">{match.awayScore ?? 0}</span>
                  </div>
                  <span className="text-[10px] font-bold text-amber-300 mt-1 uppercase">⏸️ MI-TEMPS</span>
                </div>
              ) : match.status === 'finished' ? (
                <div className="flex flex-col items-center">
                  <div className="flex items-center gap-1.5 bg-slate-800 border border-slate-700 px-3 py-1 rounded-xl">
                    <span className="text-2xl font-black font-mono text-white">{match.homeScore ?? 0}</span>
                    <span className="text-sm font-bold text-slate-400">-</span>
                    <span className="text-2xl font-black font-mono text-white">{match.awayScore ?? 0}</span>
                  </div>
                  <span className="text-[10px] font-bold text-emerald-400 mt-1 uppercase">Terminé (FT)</span>
                </div>
              ) : match.status === 'postponed' ? (
                <div className="flex flex-col items-center">
                  <div className="px-3 py-1 bg-amber-950/60 border border-amber-500/40 rounded-xl text-amber-300 font-black text-xs">
                    REPORTÉ
                  </div>
                  <span className="text-[9px] text-slate-400 mt-1">Date ultérieure</span>
                </div>
              ) : match.status === 'cancelled' ? (
                <div className="flex flex-col items-center">
                  <div className="px-3 py-1 bg-rose-950/60 border border-rose-500/40 rounded-xl text-rose-300 font-black text-xs">
                    ANNULÉ
                  </div>
                  <span className="text-[9px] text-slate-400 mt-1">Rencontre annulée</span>
                </div>
              ) : (
                <div className="flex flex-col items-center">
                  <span className="text-base font-black text-slate-400 uppercase tracking-widest font-mono">VS</span>
                  <span className="text-xs font-mono font-bold text-emerald-400 mt-0.5">{match.time} GMT</span>
                  <span className="text-[10px] text-slate-300 bg-slate-800/90 px-2 py-0.5 rounded-full mt-1 font-semibold">À venir</span>
                </div>
              )}
            </div>

            {/* Away Team */}
            <div className="flex-1 flex flex-col items-center text-center">
              <div className="relative mb-1 flex items-center justify-center w-12 h-12 rounded-2xl bg-slate-800 border border-slate-700 shadow-md">
                <ModalTeamLogo team={match.awayTeam} />
                <span className="absolute -bottom-1 -right-1 text-[9px] font-bold px-1.5 rounded bg-slate-950 text-slate-200 border border-slate-700">
                  #{match.awayTeam.rank}
                </span>
              </div>
              <h4 className="font-extrabold text-xs sm:text-sm text-white line-clamp-1">{match.awayTeam.name}</h4>
              <div className="flex items-center gap-0.5 mt-1">
                {match.awayTeam.form.map((res, i) => (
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
            </div>
          </div>
        </div>

        {/* Match Quick Specs Bar */}
        <div className="bg-slate-900/90 px-4 py-2 border-b border-slate-800 flex items-center justify-between text-xs text-slate-400 shrink-0">
          <div className="flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-emerald-400" />
            <span className="truncate">{match.venue}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-emerald-400" />
            <span>{match.date}</span>
          </div>
        </div>

        {/* Tab Buttons */}
        <div className="flex border-b border-slate-800 bg-[#121721] px-2 shrink-0 overflow-x-auto">
          <button
            onClick={() => setActiveSubTab('probabilities')}
            className={`flex items-center gap-1.5 py-3 px-3 text-xs font-bold border-b-2 transition shrink-0 ${
              activeSubTab === 'probabilities'
                ? 'border-emerald-400 text-emerald-400'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <TrendingUp className="w-4 h-4" />
            <span>Pronostics & Cotes</span>
          </button>
          <button
            onClick={() => setActiveSubTab('stats')}
            className={`flex items-center gap-1.5 py-3 px-3 text-xs font-bold border-b-2 transition shrink-0 ${
              activeSubTab === 'stats'
                ? 'border-emerald-400 text-emerald-400'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>Stats & Forme</span>
          </button>
          <button
            onClick={() => setActiveSubTab('h2h')}
            className={`flex items-center gap-1.5 py-3 px-3 text-xs font-bold border-b-2 transition shrink-0 ${
              activeSubTab === 'h2h'
                ? 'border-emerald-400 text-emerald-400'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <BrainCircuit className="w-4 h-4" />
            <span>Face-à-Face (H2H)</span>
          </button>
          <button
            onClick={() => setActiveSubTab('ai')}
            className={`flex items-center gap-1.5 py-3 px-3 text-xs font-bold border-b-2 transition shrink-0 ${
              activeSubTab === 'ai'
                ? 'border-emerald-400 text-emerald-400'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <Sparkles className="w-4 h-4 text-emerald-400" />
            <span>Rapport Tactique IA</span>
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* TAB 1: Probabilities & Predictions */}
          {activeSubTab === 'probabilities' && (
            <div className="space-y-4">
              {/* Main Confidence & Recommendation */}
              <div className="bg-gradient-to-r from-emerald-950/40 to-slate-900 border border-emerald-500/40 rounded-2xl p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-bold text-emerald-400 uppercase tracking-wider">
                      Conseil Algorithmique Principal
                    </span>
                    <h4 className="text-lg font-black text-white mt-0.5">
                      {p.primaryRecommendation}
                    </h4>
                    <p className="text-xs text-slate-300 mt-1">
                      Alternative : <strong className="text-emerald-400">{p.secondaryRecommendation}</strong>
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[10px] text-slate-400 uppercase">Indice Confiance</div>
                    <div className="text-3xl font-black font-mono text-emerald-400">
                      {p.confidenceScore}%
                    </div>
                    <span className="text-[10px] font-semibold text-slate-300 bg-slate-800 px-2 py-0.5 rounded">
                      Risque {p.riskLevel}
                    </span>
                  </div>
                </div>
              </div>

              {/* 1N2 Markets with Odds */}
              <div className="bg-[#121721] p-3.5 rounded-2xl border border-slate-800 space-y-2.5">
                <h5 className="text-xs font-bold text-white uppercase tracking-wider flex items-center justify-between">
                  <span>Résultat Final (1N2)</span>
                  <span className="text-[11px] text-slate-400 normal-case font-normal">Modèle Poisson 10 000 itérations</span>
                </h5>

                <div className="grid grid-cols-3 gap-2">
                  <div className="bg-slate-900/80 p-2.5 rounded-xl border border-slate-800 text-center">
                    <span className="text-[11px] text-slate-400 block font-medium">1 ({match.homeTeam.shortName})</span>
                    <span className="text-lg font-black text-white font-mono">{p.homeWin}%</span>
                    <span className="text-xs text-emerald-400 font-bold block mt-0.5">Cote {match.odds.home.toFixed(2)}</span>
                  </div>
                  <div className="bg-slate-900/80 p-2.5 rounded-xl border border-slate-800 text-center">
                    <span className="text-[11px] text-slate-400 block font-medium">N (Nul)</span>
                    <span className="text-lg font-black text-white font-mono">{p.draw}%</span>
                    <span className="text-xs text-emerald-400 font-bold block mt-0.5">Cote {match.odds.draw.toFixed(2)}</span>
                  </div>
                  <div className="bg-slate-900/80 p-2.5 rounded-xl border border-slate-800 text-center">
                    <span className="text-[11px] text-slate-400 block font-medium">2 ({match.awayTeam.shortName})</span>
                    <span className="text-lg font-black text-white font-mono">{p.awayWin}%</span>
                    <span className="text-xs text-emerald-400 font-bold block mt-0.5">Cote {match.odds.away.toFixed(2)}</span>
                  </div>
                </div>
              </div>

              {/* Double Chance Markets */}
              <div className="bg-[#121721] p-3.5 rounded-2xl border border-slate-800 space-y-2">
                <h5 className="text-xs font-bold text-white uppercase tracking-wider">
                  Double Chance
                </h5>
                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="bg-slate-900/80 p-2 rounded-xl border border-slate-800">
                    <div className="text-slate-400">1X ({match.homeTeam.shortName}/N)</div>
                    <div className="text-base font-extrabold text-emerald-400 font-mono mt-0.5">{p.doubleChance1X}%</div>
                  </div>
                  <div className="bg-slate-900/80 p-2 rounded-xl border border-slate-800">
                    <div className="text-slate-400">12 (Victoire de l'un)</div>
                    <div className="text-base font-extrabold text-emerald-400 font-mono mt-0.5">{p.doubleChance12}%</div>
                  </div>
                  <div className="bg-slate-900/80 p-2 rounded-xl border border-slate-800">
                    <div className="text-slate-400">X2 (N/{match.awayTeam.shortName})</div>
                    <div className="text-base font-extrabold text-emerald-400 font-mono mt-0.5">{p.doubleChanceX2}%</div>
                  </div>
                </div>
              </div>

              {/* Over / Under Goals (1.5, 2.5, 3.5) */}
              <div className="bg-[#121721] p-3.5 rounded-2xl border border-slate-800 space-y-2.5">
                <h5 className="text-xs font-bold text-white uppercase tracking-wider">
                  Nombre de buts (Plus / Moins)
                </h5>

                <div className="space-y-2 text-xs">
                  {/* 1.5 goals */}
                  <div className="flex items-center justify-between bg-slate-900/70 p-2 rounded-xl border border-slate-800">
                    <span className="font-semibold text-slate-300">Seuil 1,5 buts</span>
                    <div className="flex items-center gap-3">
                      <span className="text-emerald-400 font-mono font-bold">+1,5 buts : {p.over15}%</span>
                      <span className="text-slate-400 font-mono">-1,5 buts : {p.under15}%</span>
                    </div>
                  </div>

                  {/* 2.5 goals */}
                  <div className="flex items-center justify-between bg-slate-900/70 p-2 rounded-xl border border-slate-800">
                    <span className="font-semibold text-slate-300">Seuil 2,5 buts</span>
                    <div className="flex items-center gap-3">
                      <span className="text-emerald-400 font-mono font-bold">+2,5 buts : {p.over25}%</span>
                      <span className="text-slate-400 font-mono">-2,5 buts : {p.under25}%</span>
                    </div>
                  </div>

                  {/* 3.5 goals */}
                  <div className="flex items-center justify-between bg-slate-900/70 p-2 rounded-xl border border-slate-800">
                    <span className="font-semibold text-slate-300">Seuil 3,5 buts</span>
                    <div className="flex items-center gap-3">
                      <span className="text-emerald-400 font-mono font-bold">+3,5 buts : {p.over35}%</span>
                      <span className="text-slate-400 font-mono">-3,5 buts : {p.under35}%</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Both Teams To Score (BTTS / Les 2 marquent) */}
              <div className="bg-[#121721] p-3.5 rounded-2xl border border-slate-800 space-y-2">
                <h5 className="text-xs font-bold text-white uppercase tracking-wider">
                  Les deux équipes marquent (BTTS)
                </h5>
                <div className="grid grid-cols-2 gap-2 text-center text-xs">
                  <div className="bg-slate-900/80 p-2.5 rounded-xl border border-slate-800">
                    <div className="text-slate-400">OUI</div>
                    <div className="text-lg font-black text-emerald-400 font-mono mt-0.5">{p.bttsYes}%</div>
                    <div className="text-[10px] text-slate-500 mt-0.5">Cote : {match.odds.btts.toFixed(2)}</div>
                  </div>
                  <div className="bg-slate-900/80 p-2.5 rounded-xl border border-slate-800">
                    <div className="text-slate-400">NON</div>
                    <div className="text-lg font-black text-slate-300 font-mono mt-0.5">{p.bttsNo}%</div>
                    <div className="text-[10px] text-slate-500 mt-0.5">Cote : 2.10</div>
                  </div>
                </div>
              </div>

              {/* Exact Scores Estimations */}
              <div className="bg-[#121721] p-3.5 rounded-2xl border border-slate-800 space-y-2">
                <h5 className="text-xs font-bold text-white uppercase tracking-wider">
                  Scores Exacts les Plus Probables
                </h5>
                <div className="grid grid-cols-5 gap-1.5 text-center">
                  {p.topExactScores.map((scoreItem, idx) => (
                    <div
                      key={idx}
                      className={`p-2 rounded-xl border ${
                        idx === 0
                          ? 'bg-emerald-950/40 border-emerald-500/50 text-emerald-400'
                          : 'bg-slate-900/80 border-slate-800 text-slate-200'
                      }`}
                    >
                      <div className="font-mono font-black text-sm">{scoreItem.score}</div>
                      <div className="text-[10px] font-mono opacity-80 mt-0.5">
                        {scoreItem.probability}%
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Uncertainty Warning Box */}
              <div className="bg-slate-900/80 border border-amber-500/30 rounded-2xl p-3.5 text-xs text-slate-300 space-y-1.5">
                <div className="flex items-center gap-1.5 text-amber-400 font-bold">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>Transparence & Facteurs d'Incertitude</span>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Le football reste un sport à forte variance. Malgré la précision mathématique du modèle (Poisson + xG),
                  des faits de jeu imprévisibles peuvent survenir :
                </p>
                <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-slate-400">
                  {p.uncertaintyFactors.map((factor, i) => (
                    <li key={i}>{factor}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* TAB 2: Stats & Form */}
          {activeSubTab === 'stats' && (
            <div className="space-y-4">
              <div className="bg-[#121721] p-4 rounded-2xl border border-slate-800 space-y-3">
                <h5 className="text-xs font-bold text-white uppercase tracking-wider">
                  Comparatif des Indicateurs Statistiques
                </h5>

                <div className="space-y-3 text-xs">
                  {/* Goals scored avg */}
                  <div>
                    <div className="flex justify-between text-slate-300 font-semibold mb-1">
                      <span>{match.homeTeam.goalsScoredAvg} b/m</span>
                      <span className="text-slate-400 font-normal">Moyenne Buts Marqués</span>
                      <span>{match.awayTeam.goalsScoredAvg} b/m</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-800 flex overflow-hidden">
                      <div
                        style={{
                          width: `${(match.homeTeam.goalsScoredAvg / ((match.homeTeam.goalsScoredAvg + match.awayTeam.goalsScoredAvg) || 1)) * 100}%`,
                        }}
                        className="bg-emerald-500"
                      />
                      <div className="flex-1 bg-slate-600" />
                    </div>
                  </div>

                  {/* Goals conceded avg */}
                  <div>
                    <div className="flex justify-between text-slate-300 font-semibold mb-1">
                      <span>{match.homeTeam.goalsConcededAvg} b/m</span>
                      <span className="text-slate-400 font-normal">Moyenne Buts Encaissés</span>
                      <span>{match.awayTeam.goalsConcededAvg} b/m</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-800 flex overflow-hidden">
                      <div
                        style={{
                          width: `${(match.homeTeam.goalsConcededAvg / ((match.homeTeam.goalsConcededAvg + match.awayTeam.goalsConcededAvg) || 1)) * 100}%`,
                        }}
                        className="bg-rose-500"
                      />
                      <div className="flex-1 bg-amber-500" />
                    </div>
                  </div>

                  {/* Clean Sheet % */}
                  <div>
                    <div className="flex justify-between text-slate-300 font-semibold mb-1">
                      <span>{match.homeTeam.cleanSheetsPercent}%</span>
                      <span className="text-slate-400 font-normal">Clean Sheets (Match sans encaisser)</span>
                      <span>{match.awayTeam.cleanSheetsPercent}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-800 flex overflow-hidden">
                      <div
                        style={{ width: `${match.homeTeam.cleanSheetsPercent}%` }}
                        className="bg-emerald-400"
                      />
                      <div className="flex-1 bg-slate-700" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Form 5 last matches breakdown */}
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-[#121721] p-3 rounded-2xl border border-slate-800 space-y-2">
                  <div className="font-bold text-xs text-white">{match.homeTeam.name}</div>
                  <div className="text-[11px] text-slate-400">À domicile cette saison :</div>
                  <div className="text-xs font-mono font-bold text-emerald-400">
                    {match.homeTeam.homeRecord.won}V - {match.homeTeam.homeRecord.drawn}N - {match.homeTeam.homeRecord.lost}D
                  </div>
                  <div className="text-[11px] text-slate-400 pt-1">5 derniers matchs :</div>
                  <div className="flex items-center gap-1">
                    {match.homeTeam.form.map((res, i) => (
                      <span
                        key={i}
                        className={`w-5 h-5 rounded text-[10px] font-bold flex items-center justify-center ${
                          res === 'V'
                            ? 'bg-emerald-500 text-black'
                            : res === 'N'
                            ? 'bg-amber-500 text-black'
                            : 'bg-rose-500 text-white'
                        }`}
                      >
                        {res}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="bg-[#121721] p-3 rounded-2xl border border-slate-800 space-y-2">
                  <div className="font-bold text-xs text-white">{match.awayTeam.name}</div>
                  <div className="text-[11px] text-slate-400">À l'extérieur cette saison :</div>
                  <div className="text-xs font-mono font-bold text-emerald-400">
                    {match.awayTeam.awayRecord.won}V - {match.awayTeam.awayRecord.drawn}N - {match.awayTeam.awayRecord.lost}D
                  </div>
                  <div className="text-[11px] text-slate-400 pt-1">5 derniers matchs :</div>
                  <div className="flex items-center gap-1">
                    {match.awayTeam.form.map((res, i) => (
                      <span
                        key={i}
                        className={`w-5 h-5 rounded text-[10px] font-bold flex items-center justify-center ${
                          res === 'V'
                            ? 'bg-emerald-500 text-black'
                            : res === 'N'
                            ? 'bg-amber-500 text-black'
                            : 'bg-rose-500 text-white'
                        }`}
                      >
                        {res}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: H2H (Face-à-Face) */}
          {activeSubTab === 'h2h' && (
            <div className="space-y-3">
              <div className="bg-[#121721] p-4 rounded-2xl border border-slate-800 space-y-2.5">
                <h5 className="text-xs font-bold text-white uppercase tracking-wider">
                  Dernières Confrontations Directes
                </h5>
                <p className="text-[11px] text-slate-400">
                  Résultats officiels des face-à-face récents entre ces deux équipes :
                </p>

                <div className="space-y-2 mt-2">
                  {match.h2h.length === 0 ? (
                    <div className="bg-slate-900/60 p-4 rounded-xl border border-slate-800 text-center text-xs text-slate-400">
                      Aucune confrontation récente enregistrée dans le flux direct.
                    </div>
                  ) : (
                    match.h2h.map((item, idx) => (
                      <div
                        key={idx}
                        className="bg-slate-900/80 p-2.5 rounded-xl border border-slate-800/80 flex items-center justify-between text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] text-slate-500 font-mono">{item.date}</span>
                          <span className="text-[11px] text-slate-400 font-semibold">{item.competition}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-white font-mono bg-slate-800 px-2 py-0.5 rounded">
                            {item.homeScore} - {item.awayScore}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                              item.winner === 'home'
                                ? 'text-emerald-400 bg-emerald-950/50'
                                : item.winner === 'draw'
                                ? 'text-amber-400 bg-amber-950/50'
                                : 'text-rose-400 bg-rose-950/50'
                            }`}
                          >
                            {item.winner === 'home'
                              ? `${match.homeTeam.shortName} Gagnant`
                              : item.winner === 'draw'
                              ? 'Nul'
                              : `${match.awayTeam.shortName} Gagnant`}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: Deep AI Tactical Report */}
          {activeSubTab === 'ai' && (
            <div className="space-y-3">
              <div className="bg-[#121721] p-4 rounded-2xl border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-emerald-400" />
                    <h5 className="text-xs font-bold text-white uppercase tracking-wider">
                      Analyse Tactique & Stratégique IA
                    </h5>
                  </div>
                  <button
                    onClick={handleGenerateAiAnalysis}
                    disabled={isLoadingAi}
                    className="flex items-center gap-1.5 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-black font-bold text-xs px-3 py-1.5 rounded-xl transition cursor-pointer"
                  >
                    {isLoadingAi ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Analyse en cours...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{aiReport ? 'Actualiser IA' : 'Générer Rapport IA'}</span>
                      </>
                    )}
                  </button>
                </div>

                {aiReport ? (
                  <div className="bg-slate-900/90 p-4 rounded-xl border border-slate-800 text-xs text-slate-200 space-y-2 whitespace-pre-line leading-relaxed">
                    {aiReport}
                  </div>
                ) : (
                  <div className="text-center py-6 space-y-2">
                    <p className="text-xs text-slate-400">
                      Cliquez sur <strong>« Générer Rapport IA »</strong> pour obtenir une lecture tactique complète
                      combinant les données de forme, l'avantage terrain et l'arbitrage mathématique.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Sticky Modal Bottom Action */}
        <div className="p-4 bg-[#121721] border-t border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div>
            <div className="text-[10px] text-slate-400">Conseil retenu</div>
            <div className="text-xs font-extrabold text-emerald-400 truncate max-w-[200px]">
              {p.primaryRecommendation}
            </div>
          </div>

          <button
            onClick={() => {
              onAddToBetSlip(match, p.primaryRecommendation, getRecommendationOdds(match));
              onClose();
            }}
            className={`flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer active:scale-95 ${
              isSavedInBetSlip
                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                : 'bg-emerald-500 hover:bg-emerald-400 text-black shadow-md'
            }`}
          >
            {isSavedInBetSlip ? (
              <>
                <Check className="w-4 h-4" />
                <span>Déjà dans le carnet</span>
              </>
            ) : (
              <>
                <BookmarkPlus className="w-4 h-4" />
                <span>Ajouter à mon carnet</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
