import React, { useState } from 'react';
import { Database, BookmarkCheck, Search, Crown, Sparkles, FileArchive, Loader2, Check } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import { useAuth } from '../context/AuthContext';
import { downloadSourceCodeArchive } from '../utils/sourceDownload';

interface HeaderProps {
  onOpenApiModal: () => void;
  onOpenBetSlip: () => void;
  onOpenFounderAdmin: () => void;
  onOpenSubscription: () => void;
  betSlipCount: number;
  searchQuery: string;
  onSearchChange: (q: string) => void;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenApiModal,
  onOpenBetSlip,
  onOpenFounderAdmin,
  onOpenSubscription,
  betSlipCount,
  searchQuery,
  onSearchChange,
}) => {
  const { token, isFounder } = useAuth();
  const [isDownloadingZip, setIsDownloadingZip] = useState(false);
  const [zipDownloaded, setZipDownloaded] = useState(false);

  const handleDownloadSource = async () => {
    if (isDownloadingZip) return;
    setIsDownloadingZip(true);
    const res = await downloadSourceCodeArchive(token);
    setIsDownloadingZip(false);
    if (res.ok) {
      setZipDownloaded(true);
      setTimeout(() => setZipDownloaded(false), 3000);
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-[#0B0E14]/95 backdrop-blur-md border-b border-slate-800/80 px-4 pt-safe pb-2.5">
      <div className="max-w-4xl mx-auto flex items-center justify-between gap-2.5">
        {/* Brand Logo */}
        <div className="flex items-center gap-2.5">
          <div className="relative flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-br from-[#121721] to-[#0B0E14] border border-emerald-500/40 shadow-sm shadow-emerald-500/20 shrink-0">
            <span className="text-lg">⚽</span>
            <div className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-[#0B0E14]" />
          </div>
          <div>
            <div className="flex items-center gap-1.5 leading-none">
              <span className="font-extrabold text-base tracking-tight text-white">BARRY</span>
              <span className="font-extrabold text-base tracking-tight text-emerald-400">FOOT AI</span>
            </div>
            <p className="text-[10px] text-slate-400 font-medium tracking-wide">Pronostics & Coupons IA</p>
          </div>
        </div>

        {/* Right Action Buttons */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Founder VIP Badge / Admin Panel Trigger */}
          {isFounder ? (
            <button
              onClick={onOpenFounderAdmin}
              title="Panneau Fondateur & Administrateur Principal"
              className="flex items-center gap-1.5 bg-gradient-to-r from-amber-500/20 to-emerald-500/20 hover:from-amber-500/30 hover:to-emerald-500/30 border border-amber-500/50 text-amber-300 font-extrabold px-2.5 py-1.5 rounded-xl text-xs transition cursor-pointer active:scale-95 shadow-sm"
            >
              <Crown className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">Fondateur & Admin</span>
              <span className="sm:hidden font-mono text-[10px]">Fondateur</span>
            </button>
          ) : (
            <button
              onClick={onOpenSubscription}
              title="S'abonner à BARRY FOOT AI VIP"
              className="flex items-center gap-1 bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/50 text-emerald-300 font-bold px-2.5 py-1.5 rounded-xl text-xs transition cursor-pointer active:scale-95"
            >
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden sm:inline">Abonnement VIP</span>
              <span className="sm:hidden font-mono text-[10px]">VIP</span>
            </button>
          )}

          {/* Direct Source Code ZIP Download Button */}
          {isFounder && (
            <button
              onClick={handleDownloadSource}
              disabled={isDownloadingZip}
              title="Télécharger le code source complet (.zip)"
              className="flex items-center gap-1.5 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/50 text-emerald-300 font-bold px-2.5 py-1.5 rounded-xl text-xs transition cursor-pointer active:scale-95 disabled:opacity-60"
            >
              {isDownloadingZip ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-400" />
              ) : zipDownloaded ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <FileArchive className="w-3.5 h-3.5 text-emerald-400" />
              )}
              <span className="hidden md:inline">
                {isDownloadingZip ? 'ZIP...' : zipDownloaded ? 'Téléchargé' : 'Code Source (.zip)'}
              </span>
              <span className="md:hidden text-[10px] font-mono">ZIP</span>
            </button>
          )}

          {/* PWA Install */}
          <PWAInstallButton />

          {/* Data API status button */}
          <button
            onClick={onOpenApiModal}
            title="État des données et API Football"
            className="flex items-center gap-1 bg-slate-900/90 hover:bg-slate-800 border border-slate-700/60 text-slate-300 hover:text-white px-2 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer"
          >
            <Database className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden md:inline">Données</span>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          </button>

          {/* Bet Slip / Carnet trigger */}
          <button
            onClick={onOpenBetSlip}
            title="Mon Carnet de Pronostics"
            className="relative flex items-center justify-center w-8 h-8 rounded-lg bg-slate-900 border border-slate-700/60 text-slate-200 hover:text-white transition cursor-pointer"
          >
            <BookmarkCheck className="w-4 h-4 text-emerald-400" />
            {betSlipCount > 0 && (
              <span className="absolute -top-1 -right-1 flex items-center justify-center min-w-4 h-4 px-1 rounded-full bg-emerald-500 text-black font-extrabold text-[10px]">
                {betSlipCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Quick Search Bar */}
      <div className="max-w-4xl mx-auto mt-2.5">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Rechercher une équipe, un match, un championnat..."
            className="w-full bg-[#121721] border border-slate-800/80 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/60 focus:ring-1 focus:ring-emerald-500/30 transition"
          />
          {searchQuery && (
            <button
              onClick={() => onSearchChange('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-white px-1"
            >
              Effacer
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
