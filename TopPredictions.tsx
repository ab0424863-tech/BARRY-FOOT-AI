import React, { useState } from 'react';
import { Flame, ShieldCheck, ArrowRight, BookmarkPlus, Check, Sparkles, Calendar } from 'lucide-react';
import { TopPrediction, FootballMatch } from '../types/football';
import { TOP_5_PREDICTIONS_BY_DAY } from '../data/footballData';
import { getSlidingFourDays } from '../utils/dateUtils';

interface TopPredictionsProps {
  topPredictions: TopPrediction[];
  matches: FootballMatch[];
  onSelectMatchById: (matchId: string) => void;
  onAddToBetSlip: (match: FootballMatch, predictionText: string, odds: number) => void;
  savedPredictions: string[];
  activeDayIndex: 0 | 1 | 2 | 3;
  onSelectDayIndex: (index: 0 | 1 | 2 | 3) => void;
}

export const TopPredictions: React.FC<TopPredictionsProps> = ({
  matches,
  onSelectMatchById,
  onAddToBetSlip,
  savedPredictions,
  activeDayIndex,
  onSelectDayIndex,
}) => {
  const [filterType, setFilterType] = useState<string>('all');
  const slidingDays = getSlidingFourDays();

  // Compute current day's Top 5 dynamically from real matches (fallback to static only if empty)
  const dayMatches = matches.filter(
    (m) => m.dayIndex === activeDayIndex && m.status !== 'postponed' && m.status !== 'cancelled'
  );

  const dynamicTop5: TopPrediction[] = [...dayMatches]
    .sort((a, b) => b.probabilities.confidenceScore - a.probabilities.confidenceScore)
    .slice(0, 5)
    .map((m, idx) => {
      const p = m.probabilities;
      let predictionType: TopPrediction['predictionType'] = 'Double Chance';
      let odds = m.odds.home;

      if (p.primaryRecommendation.includes('Plus de') || p.primaryRecommendation.includes('Moins de')) {
        predictionType = 'Over/Under';
        odds = p.primaryRecommendation.includes('1.5') ? 1.28 : m.odds.over25;
      } else if (p.primaryRecommendation.includes('marquent')) {
        predictionType = 'BTTS';
        odds = m.odds.btts;
      } else if (p.primaryRecommendation.includes('Victoire') && !p.primaryRecommendation.includes('ou Nul')) {
        predictionType = '1N2';
        odds = p.homeWin >= p.awayWin ? m.odds.home : m.odds.away;
      } else {
        predictionType = 'Double Chance';
        odds = Math.max(1.18, Number((100 / Math.max(55, p.doubleChance1X) * 0.96).toFixed(2)));
      }

      const riskLevel: TopPrediction['riskLevel'] =
        p.confidenceScore >= 84 ? 'Très Faible' : p.confidenceScore >= 72 ? 'Faible' : 'Modéré';

      return {
        id: `dyn-top-${activeDayIndex}-${idx}-${m.id}`,
        matchId: m.id,
        dayIndex: activeDayIndex,
        matchTitle: `${m.homeTeam.name} vs ${m.awayTeam.name}`,
        league: `${m.leagueFlag} ${m.leagueName}`,
        time: m.time,
        prediction: p.primaryRecommendation,
        predictionType,
        odds,
        confidence: p.confidenceScore,
        statisticalEdge: `Modèle Poisson : 1 (${p.homeWin}%) · N (${p.draw}%) · 2 (${p.awayWin}%)`,
        riskLevel,
        keyStat: `${m.homeTeam.shortName} (${m.homeTeam.goalsScoredAvg} b/m marqués) vs ${m.awayTeam.shortName} (${m.awayTeam.goalsConcededAvg} b/m encaissés). Forme : ${m.homeTeam.form.join('-')} / ${m.awayTeam.form.join('-')}.`,
      };
    });

  const currentTop5 =
    dynamicTop5.length > 0
      ? dynamicTop5
      : TOP_5_PREDICTIONS_BY_DAY[activeDayIndex] || TOP_5_PREDICTIONS_BY_DAY[0];

  const filtered = currentTop5.filter((item) => {
    if (filterType === 'all') return true;
    if (filterType === '1N2') return item.predictionType === '1N2';
    if (filterType === 'goals') return item.predictionType === 'Over/Under';
    if (filterType === 'btts') return item.predictionType === 'BTTS';
    if (filterType === 'dc') return item.predictionType === 'Double Chance';
    return true;
  });

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-[#121721] via-[#161F2E] to-[#121721] border border-emerald-500/30 rounded-2xl p-4 shadow-lg relative overflow-hidden">
        <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/10 rounded-full blur-2xl pointer-events-none" />
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/40 flex items-center justify-center">
              <Flame className="w-5 h-5 text-emerald-400 fill-emerald-400" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-white flex items-center gap-2">
                TOP 5 DES MEILLEURS PRONOSTICS
              </h2>
              <p className="text-xs text-slate-400">
                Classés par probabilité estimée et indicateurs statistiques de valeur
              </p>
            </div>
          </div>
          <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400 bg-emerald-950/40 px-2.5 py-1 rounded-full border border-emerald-800/40">
            <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
            Classé par probabilité
          </span>
        </div>

        {/* 4-Day Sliding Calendar Tabs for Top 5 */}
        <div className="mt-3.5 flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
          {slidingDays.map((d) => (
            <button
              key={d.index}
              onClick={() => onSelectDayIndex(d.index)}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-xl font-bold shrink-0 transition cursor-pointer ${
                activeDayIndex === d.index
                  ? 'bg-emerald-500 text-black shadow-md shadow-emerald-500/20'
                  : 'bg-slate-900/90 text-slate-300 hover:text-white border border-slate-800'
              }`}
            >
              <Calendar className="w-3 h-3" />
              <span>{d.fullLabel}</span>
            </button>
          ))}
        </div>

        {/* Filter Segmented Control by Market Type */}
        <div className="mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
          <button
            onClick={() => setFilterType('all')}
            className={`px-2.5 py-1 rounded-lg font-semibold shrink-0 transition ${
              filterType === 'all'
                ? 'bg-slate-800 text-emerald-400 border border-emerald-500/50'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Tous ({currentTop5.length})
          </button>
          <button
            onClick={() => setFilterType('1N2')}
            className={`px-2.5 py-1 rounded-lg font-semibold shrink-0 transition ${
              filterType === '1N2'
                ? 'bg-slate-800 text-emerald-400 border border-emerald-500/50'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            1N2
          </button>
          <button
            onClick={() => setFilterType('goals')}
            className={`px-2.5 py-1 rounded-lg font-semibold shrink-0 transition ${
              filterType === 'goals'
                ? 'bg-slate-800 text-emerald-400 border border-emerald-500/50'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Plus / Moins Buts
          </button>
          <button
            onClick={() => setFilterType('btts')}
            className={`px-2.5 py-1 rounded-lg font-semibold shrink-0 transition ${
              filterType === 'btts'
                ? 'bg-slate-800 text-emerald-400 border border-emerald-500/50'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Les 2 marquent
          </button>
          <button
            onClick={() => setFilterType('dc')}
            className={`px-2.5 py-1 rounded-lg font-semibold shrink-0 transition ${
              filterType === 'dc'
                ? 'bg-slate-800 text-emerald-400 border border-emerald-500/50'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Double Chance
          </button>
        </div>
      </div>

      {/* Top 5 Cards List */}
      <div className="space-y-3">
        {filtered.map((item, index) => {
          const match = matches.find((m) => m.id === item.matchId);
          const isSaved = savedPredictions.includes(`${item.matchId}-${item.prediction}`);

          return (
            <div
              key={item.id}
              className="bg-[#121721] border border-slate-800/90 hover:border-emerald-500/50 rounded-2xl p-4 transition-all shadow-md relative"
            >
              {/* Top row: Rank badge + League + Time */}
              <div className="flex items-center justify-between text-xs pb-2 border-b border-slate-800/60">
                <div className="flex items-center gap-2">
                  <span className="flex items-center justify-center w-5 h-5 rounded-md bg-emerald-500 text-black font-extrabold text-[11px]">
                    #{index + 1}
                  </span>
                  <span className="font-bold text-white text-sm">{item.matchTitle}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-400">
                  <span>{item.league}</span>
                  <span>·</span>
                  {match?.status === 'live' ? (
                    <span className="font-mono text-rose-400 font-bold bg-rose-950/60 px-1.5 py-0.5 rounded border border-rose-500/40 animate-pulse text-[11px]">
                      🔴 {match.homeScore ?? 0}-{match.awayScore ?? 0} ({match.minute}')
                    </span>
                  ) : match?.status === 'halftime' ? (
                    <span className="font-mono text-amber-300 font-bold bg-amber-950/60 px-1.5 py-0.5 rounded border border-amber-500/40 text-[11px]">
                      ⏸️ MT {match.homeScore ?? 0}-{match.awayScore ?? 0}
                    </span>
                  ) : match?.status === 'finished' ? (
                    <span className="font-mono text-slate-200 font-semibold bg-slate-800 px-1.5 py-0.5 rounded text-[11px]">
                      FT {match.homeScore ?? 0}-{match.awayScore ?? 0}
                    </span>
                  ) : (
                    <span className="font-mono text-emerald-400 font-semibold">{item.time} GMT</span>
                  )}
                </div>
              </div>

              {/* Main Prediction & Confidence Gauge */}
              <div className="mt-3 flex items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] text-slate-400 font-medium flex items-center gap-1.5">
                    <span>Type :</span>
                    <span className="text-slate-200 font-bold">{item.predictionType}</span>
                  </div>
                  <div className="text-base font-extrabold text-emerald-400 mt-0.5">
                    {item.prediction}
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-xs font-bold text-slate-300 bg-slate-800/80 px-2 py-0.5 rounded-md border border-slate-700">
                      Cote : {item.odds.toFixed(2)}
                    </span>
                    <span className="text-[11px] text-emerald-400/90 font-medium">
                      {item.statisticalEdge}
                    </span>
                  </div>
                </div>

                {/* Circular / Box Confidence */}
                <div className="text-right shrink-0 flex flex-col items-end">
                  <div className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">
                    Probabilité / Confiance
                  </div>
                  <div className="flex items-baseline gap-0.5">
                    <span className="text-2xl font-black font-mono text-white">
                      {item.confidence}
                    </span>
                    <span className="text-sm font-bold text-emerald-400">%</span>
                  </div>
                  <div className="flex items-center gap-1 text-[10px] font-semibold text-emerald-400 bg-emerald-950/60 px-2 py-0.5 rounded-md mt-0.5 border border-emerald-900/60">
                    <ShieldCheck className="w-3 h-3 text-emerald-400" />
                    <span>Risque {item.riskLevel}</span>
                  </div>
                </div>
              </div>

              {/* Concrete Statistical Rationale */}
              <div className="mt-3 bg-slate-900/80 p-2.5 rounded-xl border border-slate-800/80 text-xs text-slate-300">
                <span className="font-bold text-slate-200">Indicateur statistique clé : </span>
                <span>{item.keyStat}</span>
              </div>

              {/* Action buttons */}
              <div className="mt-3 flex items-center justify-between gap-2 pt-1">
                {match ? (
                  <button
                    onClick={() => onSelectMatchById(item.matchId)}
                    className="flex items-center gap-1.5 text-xs text-emerald-400 hover:text-emerald-300 font-bold transition cursor-pointer"
                  >
                    <span>Voir l'analyse détaillée</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <span />
                )}

                {match && (
                  <button
                    onClick={() => onAddToBetSlip(match, item.prediction, item.odds)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                      isSaved
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                        : 'bg-emerald-500 hover:bg-emerald-400 text-black shadow-sm'
                    }`}
                  >
                    {isSaved ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Enregistré</span>
                      </>
                    ) : (
                      <>
                        <BookmarkPlus className="w-3.5 h-3.5" />
                        <span>Ajouter au carnet</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
