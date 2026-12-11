import React, { useState } from 'react';
import { History, CheckCircle2, XCircle, TrendingUp, DollarSign, Trash2, Filter } from 'lucide-react';
import { HISTORICAL_PREDICTIONS } from '../data/footballData';
import { PersonalBet } from '../types/football';

interface HistoryViewProps {
  personalBets: PersonalBet[];
  onRemoveBet: (id: string) => void;
  onUpdateBetStatus: (id: string, status: 'en_cours' | 'gagné' | 'perdu') => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  personalBets,
  onRemoveBet,
  onUpdateBetStatus,
}) => {
  const [subTab, setSubTab] = useState<'verified' | 'carnet'>('verified');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  // Compute verified statistics from official past matches
  const totalPredictions = HISTORICAL_PREDICTIONS.length;
  const wonPredictions = HISTORICAL_PREDICTIONS.filter((p) => p.result === 'Gagné').length;
  const overallSuccessRate = ((wonPredictions / totalPredictions) * 100).toFixed(1);

  const totalProfitSimulated = HISTORICAL_PREDICTIONS.reduce((acc, curr) => acc + curr.profit, 0).toFixed(1);
  const totalStakedSimulated = totalPredictions * 10;
  const roiSimulated = (((Number(totalProfitSimulated)) / totalStakedSimulated) * 100).toFixed(1);

  // Sub-category stats
  const calcCatRate = (cat: string) => {
    const list = HISTORICAL_PREDICTIONS.filter((p) => p.category === cat);
    if (!list.length) return '0%';
    const won = list.filter((p) => p.result === 'Gagné').length;
    return `${((won / list.length) * 100).toFixed(0)}%`;
  };

  const filteredHistory = HISTORICAL_PREDICTIONS.filter((item) => {
    if (categoryFilter === 'all') return true;
    return item.category === categoryFilter;
  });

  return (
    <div className="space-y-4">
      {/* Sub Tabs: Algorithmic Verification vs Personal Bet Slip */}
      <div className="flex bg-[#121721] p-1 rounded-2xl border border-slate-800">
        <button
          onClick={() => setSubTab('verified')}
          className={`flex-1 py-2 rounded-xl text-xs font-bold transition ${
            subTab === 'verified'
              ? 'bg-emerald-500 text-black shadow-md'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          Historique Vérifié ({overallSuccessRate}% Réussite)
        </button>
        <button
          onClick={() => setSubTab('carnet')}
          className={`flex-1 py-2 rounded-xl text-xs font-bold transition ${
            subTab === 'carnet'
              ? 'bg-emerald-500 text-black shadow-md'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          Mon Carnet Personnel ({personalBets.length})
        </button>
      </div>

      {subTab === 'verified' && (
        <div className="space-y-4">
          {/* Key Metrics Widgets */}
          <div className="grid grid-cols-3 gap-2">
            <div className="bg-[#121721] p-3.5 rounded-2xl border border-slate-800 text-center">
              <div className="text-[10px] text-slate-400 uppercase font-semibold">Taux de Réussite</div>
              <div className="text-xl font-black font-mono text-emerald-400 mt-0.5">
                {overallSuccessRate}%
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                {wonPredictions}/{totalPredictions} validés
              </div>
            </div>

            <div className="bg-[#121721] p-3.5 rounded-2xl border border-slate-800 text-center">
              <div className="text-[10px] text-slate-400 uppercase font-semibold">Rendement (ROI)</div>
              <div className="text-xl font-black font-mono text-white mt-0.5">
                +{roiSimulated}%
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                Sur mise plate 10€
              </div>
            </div>

            <div className="bg-[#121721] p-3.5 rounded-2xl border border-slate-800 text-center">
              <div className="text-[10px] text-slate-400 uppercase font-semibold">Gain Net Simulé</div>
              <div className="text-xl font-black font-mono text-emerald-400 mt-0.5">
                +{totalProfitSimulated}€
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                Mise : {totalStakedSimulated}€
              </div>
            </div>
          </div>

          {/* Breakdown by market types */}
          <div className="bg-[#121721] p-3.5 rounded-2xl border border-slate-800 space-y-2">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider">
              Taux de Réussite par Marché
            </h4>
            <div className="grid grid-cols-4 gap-2 text-center text-xs">
              <div className="bg-slate-900/80 p-2 rounded-xl border border-slate-800">
                <span className="text-[10px] text-slate-400 block">1N2</span>
                <span className="font-mono font-bold text-emerald-400 text-sm">{calcCatRate('1N2')}</span>
              </div>
              <div className="bg-slate-900/80 p-2 rounded-xl border border-slate-800">
                <span className="text-[10px] text-slate-400 block">Over/Under</span>
                <span className="font-mono font-bold text-emerald-400 text-sm">{calcCatRate('Over/Under')}</span>
              </div>
              <div className="bg-slate-900/80 p-2 rounded-xl border border-slate-800">
                <span className="text-[10px] text-slate-400 block">BTTS</span>
                <span className="font-mono font-bold text-emerald-400 text-sm">{calcCatRate('BTTS')}</span>
              </div>
              <div className="bg-slate-900/80 p-2 rounded-xl border border-slate-800">
                <span className="text-[10px] text-slate-400 block">Double Ch.</span>
                <span className="font-mono font-bold text-emerald-400 text-sm">{calcCatRate('Double Chance')}</span>
              </div>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
            <button
              onClick={() => setCategoryFilter('all')}
              className={`px-3 py-1.5 rounded-xl font-semibold shrink-0 transition ${
                categoryFilter === 'all'
                  ? 'bg-emerald-500 text-black font-bold'
                  : 'bg-[#121721] text-slate-300 border border-slate-800'
              }`}
            >
              Tous ({HISTORICAL_PREDICTIONS.length})
            </button>
            <button
              onClick={() => setCategoryFilter('1N2')}
              className={`px-3 py-1.5 rounded-xl font-semibold shrink-0 transition ${
                categoryFilter === '1N2'
                  ? 'bg-emerald-500 text-black font-bold'
                  : 'bg-[#121721] text-slate-300 border border-slate-800'
              }`}
            >
              1N2
            </button>
            <button
              onClick={() => setCategoryFilter('Over/Under')}
              className={`px-3 py-1.5 rounded-xl font-semibold shrink-0 transition ${
                categoryFilter === 'Over/Under'
                  ? 'bg-emerald-500 text-black font-bold'
                  : 'bg-[#121721] text-slate-300 border border-slate-800'
              }`}
            >
              Over / Under Buts
            </button>
            <button
              onClick={() => setCategoryFilter('BTTS')}
              className={`px-3 py-1.5 rounded-xl font-semibold shrink-0 transition ${
                categoryFilter === 'BTTS'
                  ? 'bg-emerald-500 text-black font-bold'
                  : 'bg-[#121721] text-slate-300 border border-slate-800'
              }`}
            >
              Les 2 marquent
            </button>
            <button
              onClick={() => setCategoryFilter('Double Chance')}
              className={`px-3 py-1.5 rounded-xl font-semibold shrink-0 transition ${
                categoryFilter === 'Double Chance'
                  ? 'bg-emerald-500 text-black font-bold'
                  : 'bg-[#121721] text-slate-300 border border-slate-800'
              }`}
            >
              Double Chance
            </button>
          </div>

          {/* Verified History Table */}
          <div className="bg-[#121721] border border-slate-800 rounded-2xl overflow-hidden shadow-md">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-300">
                <thead className="bg-slate-900/90 text-[10px] uppercase font-bold text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Rencontre</th>
                    <th className="py-2.5 px-3">Pronostic IA</th>
                    <th className="py-2.5 px-2 text-center">Score Réel</th>
                    <th className="py-2.5 px-2 text-center">Cote</th>
                    <th className="py-2.5 px-3 text-center">Statut</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {filteredHistory.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-800/40 transition">
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                        {item.date}
                      </td>
                      <td className="py-2.5 px-3 font-bold text-white">
                        <div className="truncate max-w-[150px] sm:max-w-none">{item.match}</div>
                        <div className="text-[10px] text-slate-400 font-normal">{item.league}</div>
                      </td>
                      <td className="py-2.5 px-3 text-slate-200">
                        <div className="font-semibold text-emerald-400">{item.prediction}</div>
                        <div className="text-[10px] text-slate-400">Proba : {item.predictedProbability}%</div>
                      </td>
                      <td className="py-2.5 px-2 text-center font-mono font-bold text-white bg-slate-900/40">
                        {item.realScore}
                      </td>
                      <td className="py-2.5 px-2 text-center font-mono text-slate-300 font-bold">
                        {item.odds.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-3 text-center whitespace-nowrap">
                        {item.result === 'Gagné' ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400 bg-emerald-950/50 px-2 py-0.5 rounded-md border border-emerald-800/50">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Gagné</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-400 bg-rose-950/50 px-2 py-0.5 rounded-md border border-rose-800/50">
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Perdu</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUB TAB 2: Personal Bet Slip (Mon Carnet de Paris) */}
      {subTab === 'carnet' && (
        <div className="space-y-4">
          <div className="bg-[#121721] p-4 rounded-2xl border border-slate-800 space-y-2">
            <h3 className="text-sm font-extrabold text-white flex items-center justify-between">
              <span>Mon Carnet Personnel de Paris</span>
              <span className="text-xs font-mono text-emerald-400">{personalBets.length} enregistrés</span>
            </h3>
            <p className="text-xs text-slate-400">
              Enregistrez vos sélections pour suivre vos performances personnelles au fil du temps.
            </p>
          </div>

          {personalBets.length === 0 ? (
            <div className="bg-[#121721] border border-slate-800 rounded-2xl p-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-slate-800/80 border border-slate-700/60 flex items-center justify-center mx-auto text-xl">
                📝
              </div>
              <h4 className="font-bold text-white text-sm">Votre carnet est vide</h4>
              <p className="text-xs text-slate-400 max-w-xs mx-auto">
                Appuyez sur le bouton <strong>« + »</strong> sur les cartes de match pour enregistrer des pronostics.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {personalBets.map((bet) => (
                <div
                  key={bet.id}
                  className="bg-[#121721] border border-slate-800/90 rounded-2xl p-3.5 flex items-center justify-between gap-3 shadow-md"
                >
                  <div className="flex-1">
                    <div className="text-[11px] text-slate-400 font-medium">{bet.matchTitle}</div>
                    <div className="text-sm font-extrabold text-emerald-400 mt-0.5">{bet.prediction}</div>
                    <div className="flex items-center gap-2 mt-1 text-xs">
                      <span className="font-mono text-slate-300 font-bold">Cote : {bet.odds.toFixed(2)}</span>
                      <span>·</span>
                      <span className="text-slate-400">Mise : {bet.stake}€</span>
                      <span>·</span>
                      <span className="text-emerald-400 font-semibold font-mono">Gain : {bet.potentialWin}€</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      value={bet.status}
                      onChange={(e) =>
                        onUpdateBetStatus(bet.id, e.target.value as 'en_cours' | 'gagné' | 'perdu')
                      }
                      className="bg-slate-900 border border-slate-700 rounded-lg text-xs py-1 px-2 text-white font-medium focus:outline-none focus:border-emerald-500"
                    >
                      <option value="en_cours">En cours</option>
                      <option value="gagné">Gagné ✅</option>
                      <option value="perdu">Perdu ❌</option>
                    </select>

                    <button
                      onClick={() => onRemoveBet(bet.id)}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-slate-800 transition cursor-pointer"
                      title="Supprimer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
