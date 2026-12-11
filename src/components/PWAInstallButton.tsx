import React, { useState, useEffect } from 'react';
import {
  Download,
  Smartphone,
  CheckCircle,
  X,
  ShieldCheck,
  Loader2,
  Check,
  Package,
  WifiOff,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  AndroidDownloadStatus,
  downloadAndroidDirect,
  fetchAndroidStatus,
} from '../utils/androidDownload';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const [showDownloadSheet, setShowDownloadSheet] = useState(false);
  const [androidStatus, setAndroidStatus] = useState<AndroidDownloadStatus | null>(null);
  const [isDownloadingFile, setIsDownloadingFile] = useState(false);
  const [downloadFeedback, setDownloadFeedback] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  useEffect(() => {
    if (showDownloadSheet) {
      fetchAndroidStatus().then((status) => {
        if (status) setAndroidStatus(status);
      });
    }
  }, [showDownloadSheet]);

  const handlePrimaryClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setShowDownloadSheet(true);
  };

  const handleDirectDownload = async (mode: 'auto' | 'apk' | 'package' = 'auto') => {
    if (isDownloadingFile) return;
    setIsDownloadingFile(true);
    setDownloadFeedback(null);
    const res = await downloadAndroidDirect(mode);
    setIsDownloadingFile(false);
    if (res.ok) {
      setDownloadFeedback({
        ok: true,
        text: `${res.filename} téléchargé directement sur votre appareil !`,
      });
      setTimeout(() => setDownloadFeedback(null), 5000);
    } else {
      setDownloadFeedback({
        ok: false,
        text: res.error || 'Erreur de téléchargement',
      });
    }
  };

  return (
    <>
      {isInstalled ? (
        <button
          onClick={() => setShowDownloadSheet(true)}
          title="Application installée · Télécharger le fichier Android"
          className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400 bg-emerald-950/40 hover:bg-emerald-950/70 border border-emerald-800/50 rounded-lg px-2.5 py-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
        >
          <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
          <span className="hidden sm:inline">App Installée</span>
          <span className="sm:hidden">Installée</span>
        </button>
      ) : (
        <button
          onClick={handlePrimaryClick}
          aria-label="Télécharger BARRY FOOT AI sur Android"
          className="flex items-center gap-1.5 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-black font-bold text-xs px-3 py-1.5 rounded-lg shadow-md shadow-emerald-900/30 transition-all active:scale-95 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5 text-black" />
          <span className="hidden sm:inline">Télécharger Android</span>
          <span className="sm:hidden">Android</span>
        </button>
      )}

      {/* Direct Android Download Modal — Sans passer par Chrome ni lien externe */}
      {showDownloadSheet && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#121721] border border-emerald-500/35 p-5 shadow-2xl text-slate-100 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5 text-emerald-400" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm text-white">Télécharger BARRY FOOT AI</h3>
                  <p className="text-[11px] text-slate-400">
                    Téléchargement direct sur téléphone Android (sans lien externe)
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowDownloadSheet(false)}
                aria-label="Fermer"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Feedback Banner */}
            {downloadFeedback && (
              <div
                className={`p-3 rounded-xl text-xs font-semibold flex items-center gap-2 border ${
                  downloadFeedback.ok
                    ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                    : 'bg-rose-950/60 border-rose-500/40 text-rose-300'
                }`}
              >
                {downloadFeedback.ok ? (
                  <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <X className="w-4 h-4 text-rose-400 shrink-0" />
                )}
                <span>{downloadFeedback.text}</span>
              </div>
            )}

            <div className="space-y-3 text-xs text-slate-300">
              {/* Direct Native Install Button when supported */}
              {isInstallable && (
                <button
                  onClick={install}
                  className="w-full min-h-[48px] py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-xs flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer shadow-lg shadow-emerald-500/20"
                >
                  <Smartphone className="w-4 h-4" />
                  <span>Installer Directement sur l&apos;Écran d&apos;Accueil</span>
                </button>
              )}

              {/* Direct File Download Button (APK if published, else Android APK Kit ZIP) */}
              <button
                onClick={() => handleDirectDownload('auto')}
                disabled={isDownloadingFile}
                className="w-full min-h-[48px] py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-black font-black text-xs flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer disabled:opacity-60 shadow-lg shadow-emerald-900/30"
              >
                {isDownloadingFile ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                <span>
                  {isDownloadingFile
                    ? 'Préparation du téléchargement...'
                    : androidStatus?.apkAvailable
                    ? `Télécharger l'APK Android (${androidStatus.apkSizeMB ?? ''} Mo)`
                    : 'Télécharger l’App Android (Pack APK Complet .zip)'}
                </span>
              </button>

              <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3.5 space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-white flex items-center gap-1.5">
                    <Package className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Contenu inclus pour Android</span>
                  </span>
                  <span className="font-mono text-emerald-400">com.barryfootai.app</span>
                </div>
                <ul className="space-y-1.5 text-[11px] text-slate-300">
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>Application web compilée prête pour mobile & mode hors-ligne</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>Configuration Capacitor Android + script APK en 1 commande</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <WifiOff className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>Cache automatique des matchs et coupons pour consultation hors-ligne</span>
                  </li>
                </ul>
              </div>

              <div className="flex items-center gap-2 pt-1 text-[11px] text-emerald-400/90">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Téléchargement direct depuis le serveur BARRY FOOT AI, sans redirection.</span>
              </div>
            </div>

            <button
              onClick={() => setShowDownloadSheet(false)}
              className="w-full min-h-[44px] py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs transition cursor-pointer"
            >
              Fermer
            </button>
          </div>
        </div>
      )}
    </>
  );
};
