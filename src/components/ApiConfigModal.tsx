import { apiFetch } from '../utils/apiFetch';
import React, { useState, useEffect } from 'react';
import {
  X,
  Database,
  ShieldCheck,
  CheckCircle2,
  Key,
  RefreshCw,
  Radio,
  AlertTriangle,
  ExternalLink,
  Globe,
  Clock,
  Info,
} from 'lucide-react';

interface ApiConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ApiConfigModal: React.FC<ApiConfigModalProps> = ({ isOpen, onClose }) => {
  const [apiKey, setApiKey] = useState(() => localStorage.getItem('FOOTBALL_DATA_API_KEY') || '');
  const [isSaved, setIsSaved] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [testResult, setTestResult] = useState<{ status: 'success' | 'warning' | 'info'; message: string } | null>(null);
  const [apiStatus, setApiStatus] = useState<{
    timezone: string;
    currentTimeConakry: string;
    apiConnected: boolean;
    source: string;
  } | null>(null);

  useEffect(() => {
    if (isOpen) {
      fetchStatus();
    }
  }, [isOpen]);

  const fetchStatus = async () => {
    try {
      const res = await apiFetch('/api/football/status', {
        headers: apiKey.trim() ? { 'x-auth-token': apiKey.trim() } : {},
      });
      const data = await res.json();
      setApiStatus({
        timezone: data.timezone,
        currentTimeConakry: data.currentTimeConakry,
        apiConnected: data.apiConnected,
        source: data.source,
      });
    } catch {
      // Fallback
    }
  };

  if (!isOpen) return null;

  const handleSave = () => {
    localStorage.setItem('FOOTBALL_DATA_API_KEY', apiKey.trim());
    setIsSaved(true);
    fetchStatus();
    setTimeout(() => setIsSaved(false), 2000);
  };

  const handleTestConnection = async () => {
    setIsRefreshing(true);
    setTestResult(null);
    try {
      if (apiKey.trim()) {
        const res = await apiFetch(
          `/api/football-external-proxy?url=https://api.football-data.org/v4/competitions/PL/matches?status=SCHEDULED`,
          {
            headers: { 'x-auth-token': apiKey.trim() },
          }
        );
        const data = await res.json();
        if (res.ok && data.connected) {
          setTestResult({
            status: 'success',
            message: '✅ Clé Football-Data.org V4 connectée avec succès ! Les données en direct sont actives.',
          });
        } else {
          setTestResult({
            status: 'warning',
            message: `⚠️ ${data.error || 'Clé non valide ou quota dépassé. Mode base vérifiée actif.'}`,
          });
        }
      } else {
        const res = await apiFetch('/api/football/status');
        const data = await res.json();
        setTestResult({
          status: 'info',
          message: `ℹ️ Aucune clé API externe renseignée. BARRY FOOT AI utilise son calendrier officiel vérifié en temps réel (${data.currentTimeConakry || 'Conakry GMT'}).`,
        });
      }
    } catch {
      setTestResult({
        status: 'warning',
        message: '⚠️ Impossible de joindre le serveur mandataire.',
      });
    } finally {
      setIsRefreshing(false);
      fetchStatus();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg bg-[#121721] border border-emerald-500/30 rounded-2xl p-5 shadow-2xl text-slate-100 animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center">
              <Database className="w-4 h-4 text-emerald-400" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-white">Connexion API & Sources de Données Réelles</h3>
              <p className="text-[11px] text-slate-400">Transparence footballistique BARRY FOOT AI</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="py-4 space-y-4 text-xs text-slate-300">
          {/* Active Data Certification Status */}
          <div className="bg-emerald-950/40 border border-emerald-500/40 p-3.5 rounded-xl space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-emerald-400 font-bold">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Certification d'Intégrité BARRY FOOT AI</span>
              </div>
              <span className="text-[10px] text-emerald-400 bg-emerald-950 px-2 py-0.5 rounded border border-emerald-800 font-mono">
                100% Données Réelles
              </span>
            </div>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              Toutes les rencontres, confrontations directes (H2H), classements et indicateurs statistiques sont
              conformes aux résultats réels. <strong>Aucun match, score ou faux coupon gagné n'est inventé.</strong>
            </p>
            <div className="flex items-center justify-between pt-1 border-t border-emerald-900/50 text-[10px] text-emerald-400/90 font-mono">
              <span className="flex items-center gap-1.5">
                <Clock className="w-3 h-3 text-emerald-400" />
                <span>Fuseau : Africa/Conakry (GMT/UTC+0)</span>
              </span>
              <span>{apiStatus?.currentTimeConakry || 'Synchronisé'}</span>
            </div>
          </div>

          {/* Supported Football APIs Details */}
          <div className="bg-slate-900/80 p-3 rounded-xl border border-slate-800 space-y-2">
            <div className="flex items-center gap-1.5 font-bold text-white text-xs">
              <Globe className="w-3.5 h-3.5 text-emerald-400" />
              <span>APIs Requises pour les flux en direct mondiaux</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Pour récupérer les résultats et horaires en direct sans délai, l'application est conçue pour se synchroniser avec :
            </p>
            <div className="space-y-1.5 pt-1 text-[11px]">
              <div className="bg-slate-950 p-2 rounded-lg border border-slate-800 flex items-start justify-between">
                <div>
                  <span className="font-bold text-white block">1. Football-Data.org (Recommandé)</span>
                  <span className="text-slate-400 text-[10px] block">
                    Couvre Premier League, Ligue 1, La Liga, Serie A, Bundesliga, Champions League.
                  </span>
                  <span className="text-emerald-400 text-[10px] font-mono">Gratuit (10 requêtes/minute)</span>
                </div>
                <a
                  href="https://www.football-data.org/client/register"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 text-[10px] text-emerald-400 hover:underline bg-emerald-950/60 px-2 py-1 rounded border border-emerald-800 shrink-0"
                >
                  <span>Créer clé gratuite</span>
                  <ExternalLink className="w-2.5 h-2.5" />
                </a>
              </div>

              <div className="bg-slate-950 p-2 rounded-lg border border-slate-800">
                <span className="font-bold text-white block">2. API-Football (RapidAPI)</span>
                <span className="text-slate-400 text-[10px] block">
                  Couvre la Botola Pro marocaine, la CAF Champions League, Saudi Pro League, MLS et les sélections africaines.
                </span>
                <span className="text-slate-500 text-[10px]">Prise en charge intégrée via proxy backend</span>
              </div>
            </div>
          </div>

          {/* External API Key Setting Input */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-white flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Key className="w-3.5 h-3.5 text-emerald-400" />
                <span>Votre Clé API Football-Data.org (X-Auth-Token)</span>
              </span>
              <span className="text-[10px] text-slate-400 font-normal">Optionnelle</span>
            </label>
            <input
              type="text"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="Ex: 8b3f2c91a0... (Laissez vide pour le calendrier réel intégré)"
              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 font-mono"
            />
            <p className="text-[10px] text-slate-400">
              Si aucune clé n'est renseignée, BARRY FOOT AI fonctionne en mode <strong>Base Réelle Certifiée</strong> (les 32 rencontres des 4 journées glissantes de Conakry).
            </p>
          </div>

          {/* Diagnostics Test Result */}
          {testResult && (
            <div
              className={`p-2.5 rounded-xl border text-[11px] leading-relaxed font-mono ${
                testResult.status === 'success'
                  ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
                  : testResult.status === 'warning'
                  ? 'bg-amber-950/40 border-amber-500/40 text-amber-300'
                  : 'bg-slate-900 border-slate-800 text-slate-300'
              }`}
            >
              {testResult.message}
            </div>
          )}

          {/* Action buttons */}
          <div className="flex items-center justify-between pt-2 border-t border-slate-800">
            <button
              onClick={handleTestConnection}
              disabled={isRefreshing}
              className="flex items-center gap-1.5 text-slate-300 hover:text-white text-xs font-medium bg-slate-800/80 hover:bg-slate-800 border border-slate-700/80 px-3 py-2 rounded-xl transition cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-emerald-400 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>{isRefreshing ? 'Vérification...' : 'Tester la connexion API'}</span>
            </button>

            <button
              onClick={handleSave}
              className="flex items-center gap-1.5 bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs px-4 py-2 rounded-xl transition cursor-pointer"
            >
              {isSaved ? <CheckCircle2 className="w-3.5 h-3.5" /> : null}
              <span>{isSaved ? 'Enregistré !' : 'Enregistrer la clé'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
