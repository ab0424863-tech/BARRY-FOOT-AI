import React, { useState, useEffect } from 'react';
import {
  X,
  Crown,
  Users,
  CreditCard,
  Settings,
  TrendingUp,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RefreshCw,
  UserCheck,
  UserX,
  Smartphone,
  Copy,
  Check,
  RotateCcw,
  Bell,
  Search,
  Filter,
  DollarSign,
  Calendar,
  Lock,
  Download,
  Loader2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  UserProfile,
  PaymentTransaction,
  AdminStats,
  SubscriptionPlan,
  PaymentNotification,
} from '../types/auth';
import { formatPrice } from '../data/subscriptionPlans';
import { downloadSourceCodeArchive } from '../utils/sourceDownload';
import {
  AndroidDownloadStatus,
  downloadAndroidDirect,
  fetchAndroidStatus,
  uploadAndroidApk,
} from '../utils/androidDownload';

interface FounderAdminModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const FounderAdminModal: React.FC<FounderAdminModalProps> = ({ isOpen, onClose }) => {
  const { user, token, switchTestRole } = useAuth();
  const [activeTab, setActiveTab] = useState<
    'stats' | 'orangemoney' | 'transactions' | 'notifications' | 'users' | 'pricing' | 'security'
  >('stats');
  const [isDownloadingSource, setIsDownloadingSource] = useState(false);
  const [androidStatus, setAndroidStatus] = useState<AndroidDownloadStatus | null>(null);
  const [isDownloadingAndroidKit, setIsDownloadingAndroidKit] = useState(false);
  const [isUploadingApk, setIsUploadingApk] = useState(false);

  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [transactions, setTransactions] = useState<PaymentTransaction[]>([]);
  const [notifications, setNotifications] = useState<PaymentNotification[]>([]);
  const [pricingPlans, setPricingPlans] = useState<SubscriptionPlan[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Search & Filter for transactions
  const [txSearchQuery, setTxSearchQuery] = useState('');
  const [txStatusFilter, setTxStatusFilter] = useState<'all' | 'verified' | 'pending_validation' | 'refunded' | 'rejected'>('all');

  // Edit Pricing Form State
  const [editedPlans, setEditedPlans] = useState<SubscriptionPlan[]>([]);

  // Orange Money Configuration Form State
  const [omForm, setOmForm] = useState({
    merchantNumber: '+224 624 00 00 00',
    merchantName: 'BARRY FOOT AI - Compte Marchand Officiel',
    environment: 'production' as 'sandbox' | 'production',
    clientId: '',
    clientSecret: '',
    merchantKey: '',
  });
  const [isSavingOm, setIsSavingOm] = useState(false);
  const [copiedWebhook, setCopiedWebhook] = useState(false);

  // Refund Modal State
  const [refundTargetTx, setRefundTargetTx] = useState<PaymentTransaction | null>(null);
  const [refundReason, setRefundReason] = useState('Demande de remboursement client');
  const [isProcessingRefund, setIsProcessingRefund] = useState(false);

  useEffect(() => {
    if (isOpen) {
      loadAllAdminData();
    }
  }, [isOpen]);

  const authHeaders: Record<string, string> = token ? { 'x-auth-token': token } : {};

  const loadAllAdminData = async () => {
    setIsLoading(true);
    try {
      const [statsRes, usersRes, txRes, pricingRes, notifRes, omConfigRes, androidRes] = await Promise.all([
        fetch('/api/admin/stats', { headers: authHeaders }),
        fetch('/api/admin/users', { headers: authHeaders }),
        fetch('/api/admin/transactions', { headers: authHeaders }),
        fetch('/api/admin/pricing'),
        fetch('/api/notifications?target=admin', { headers: authHeaders }),
        fetch('/api/admin/payments/config', { headers: authHeaders }),
        fetchAndroidStatus(),
      ]);

      if (androidRes) setAndroidStatus(androidRes);

      if (statsRes.ok) setStats(await statsRes.json());
      if (usersRes.ok) setUsers(await usersRes.json());
      if (txRes.ok) setTransactions(await txRes.json());
      if (notifRes.ok) setNotifications(await notifRes.json());
      if (pricingRes.ok) {
        const plans = await pricingRes.json();
        setPricingPlans(plans);
        setEditedPlans(plans);
      }
      if (omConfigRes.ok) {
        const omData = await omConfigRes.json();
        setOmForm((prev) => ({
          ...prev,
          merchantNumber: omData.merchantNumber || prev.merchantNumber,
          merchantName: omData.merchantName || prev.merchantName,
          environment: omData.environment || prev.environment,
          clientId: omData.clientIdMasked || '',
        }));
      }
    } catch (e) {
      console.error('Error loading admin data', e);
    } finally {
      setIsLoading(false);
    }
  };

  const showNotification = (message: string, type: 'success' | 'error' = 'success') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 3500);
  };

  // Toggle User Active Status
  const handleToggleUserActive = async (userId: string) => {
    try {
      const res = await fetch(`/api/admin/users/${userId}/toggle-active`, {
        method: 'POST',
        headers: authHeaders,
      });
      const data = await res.json();
      if (res.ok) {
        setUsers(users.map((u) => (u.id === userId ? data.user : u)));
        showNotification(`Statut du compte ${data.user.name} mis à jour.`);
      } else {
        showNotification(data.error || 'Action refusée', 'error');
      }
    } catch {
      showNotification('Erreur réseau', 'error');
    }
  };

  // Extend User Subscription
  const handleExtendSubscription = async (userId: string, daysToAdd: number, makeLifetime = false) => {
    try {
      const res = await fetch(`/api/admin/users/${userId}/extend-subscription`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({ daysToAdd, makeLifetime }),
      });
      const data = await res.json();
      if (res.ok) {
        setUsers(users.map((u) => (u.id === userId ? data.user : u)));
        showNotification(
          makeLifetime
            ? `Accès VIP à vie accordé à ${data.user.name} !`
            : `+${daysToAdd} jours ajoutés à ${data.user.name}.`
        );
      }
    } catch {
      showNotification('Erreur lors de la prolongation', 'error');
    }
  };

  // Verify or Reject Payment Transaction Manually
  const handleVerifyTransaction = async (txId: string, approve: boolean) => {
    try {
      const res = await fetch(`/api/admin/transactions/${txId}/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({
          approve,
          adminNotes: approve
            ? 'Vérifié et validé manuellement par le Fondateur Barry.'
            : 'Rejeté : Référence opérateur non trouvée ou invalide.',
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setTransactions(transactions.map((t) => (t.id === txId ? data.transaction : t)));
        loadAllAdminData();
        showNotification(
          approve ? 'Paiement validé avec succès ! Abonnement activé.' : 'Transaction rejetée avec succès.'
        );
      }
    } catch {
      showNotification('Erreur lors de la vérification', 'error');
    }
  };

  // Check Real API Verification against Orange Money
  const handleVerifyViaOrangeMoneyApi = async (tx: PaymentTransaction) => {
    try {
      const res = await fetch('/api/payments/orange-money/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({
          transactionId: tx.id,
          operatorCode: tx.operatorTransactionRef,
          payToken: tx.payToken,
        }),
      });
      const data = await res.json();
      if (data.verified) {
        showNotification(data.message || 'Paiement confirmé par l’API Orange Money !');
      } else {
        showNotification(data.message || 'Paiement non confirmé par l’opérateur.', 'error');
      }
      loadAllAdminData();
    } catch {
      showNotification('Erreur de connexion à l’API Orange Money', 'error');
    }
  };

  // Process Refund
  const handleConfirmRefund = async () => {
    if (!refundTargetTx) return;
    setIsProcessingRefund(true);
    try {
      const res = await fetch('/api/admin/payments/refund', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({
          transactionId: refundTargetTx.id,
          refundReason: refundReason.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        showNotification(data.message || 'Remboursement effectué avec succès.');
        setRefundTargetTx(null);
        loadAllAdminData();
      } else {
        showNotification(data.error || 'Erreur lors du remboursement', 'error');
      }
    } catch {
      showNotification('Erreur réseau lors du remboursement', 'error');
    } finally {
      setIsProcessingRefund(false);
    }
  };

  // Save Orange Money Merchant Configuration
  const handleSaveOrangeMoneyConfig = async () => {
    setIsSavingOm(true);
    try {
      const res = await fetch('/api/admin/payments/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify(omForm),
      });
      const data = await res.json();
      if (res.ok) {
        showNotification('Paramètres Orange Money Guinée enregistrés avec succès !');
        loadAllAdminData();
      } else {
        showNotification(data.error || 'Erreur lors de l’enregistrement', 'error');
      }
    } catch {
      showNotification('Erreur réseau', 'error');
    } finally {
      setIsSavingOm(false);
    }
  };

  // Mark all notifications read
  const handleMarkAllNotifsRead = async () => {
    try {
      await fetch('/api/notifications/mark-all-read', { method: 'POST', headers: authHeaders });
      setNotifications(notifications.map((n) => ({ ...n, read: true })));
      showNotification('Toutes les notifications ont été marquées comme lues.');
    } catch {
      showNotification('Erreur de mise à jour des notifications', 'error');
    }
  };

  // Save Pricing Changes
  const handleSavePricing = async () => {
    try {
      const res = await fetch('/api/admin/pricing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({ plans: editedPlans }),
      });
      if (res.ok) {
        setPricingPlans(editedPlans);
        showNotification('Nouveaux tarifs enregistrés avec succès !');
      }
    } catch {
      showNotification('Erreur lors de l’enregistrement des tarifs', 'error');
    }
  };

  const handleDownloadSourceCode = async () => {
    setIsDownloadingSource(true);
    const res = await downloadSourceCodeArchive(token);
    setIsDownloadingSource(false);
    if (res.ok) {
      showNotification('Code source complet téléchargé (BARRY-FOOT-AI-source.zip) !');
    } else {
      showNotification(res.error || 'Échec du téléchargement du code source', 'error');
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedWebhook(true);
    setTimeout(() => setCopiedWebhook(false), 2000);
  };

  // Filtered transactions
  const filteredTransactions = transactions.filter((t) => {
    if (txStatusFilter !== 'all' && t.status !== txStatusFilter) return false;
    if (txSearchQuery.trim()) {
      const q = txSearchQuery.toLowerCase();
      return (
        t.userName.toLowerCase().includes(q) ||
        t.userEmail.toLowerCase().includes(q) ||
        t.operatorTransactionRef.toLowerCase().includes(q) ||
        (t.phoneNumber && t.phoneNumber.includes(q))
      );
    }
    return true;
  });

  const unreadNotifsCount = notifications.filter((n) => !n.read).length;

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-3 sm:p-5">
      <div className="w-full max-w-4xl bg-[#0F141F] border border-emerald-500/40 rounded-3xl shadow-2xl text-slate-100 flex flex-col max-h-[92vh] overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* MODAL TOP HEADER */}
        <div className="px-5 py-4 border-b border-slate-800 bg-[#121721] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-500/20 to-emerald-500/20 border border-amber-500/40 flex items-center justify-center shadow-lg shadow-amber-500/10">
              <Crown className="w-6 h-6 text-amber-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-base text-white">PANNEAU FONDATEUR & ADMINISTRATEUR</span>
                <span className="text-[10px] uppercase font-bold text-emerald-400 bg-emerald-950/80 px-2 py-0.5 rounded-full border border-emerald-800">
                  Accès Propriétaire
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Connecté en tant que <strong className="text-white">Barry</strong> (Fondateur BARRY FOOT AI · VIP à vie)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleDownloadSourceCode}
              disabled={isDownloadingSource}
              title="Télécharger tout le code source (.zip)"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-extrabold transition cursor-pointer disabled:opacity-60 shadow-sm"
            >
              {isDownloadingSource ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">
                {isDownloadingSource ? 'ZIP...' : 'Code Source (.zip)'}
              </span>
            </button>
            <button
              onClick={loadAllAdminData}
              title="Actualiser les données"
              className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-white transition cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 text-emerald-400 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-white transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* NOTIFICATION TOAST */}
        {notification && (
          <div
            className={`px-4 py-2 text-xs font-semibold flex items-center justify-between transition-all ${
              notification.type === 'success'
                ? 'bg-emerald-950/90 text-emerald-300 border-b border-emerald-800'
                : 'bg-rose-950/90 text-rose-300 border-b border-rose-800'
            }`}
          >
            <span>{notification.message}</span>
            <button onClick={() => setNotification(null)} className="text-slate-400 hover:text-white">
              ×
            </button>
          </div>
        )}

        {/* NAVIGATION TABS */}
        <div className="flex bg-[#0B0E14] px-4 pt-2 border-b border-slate-800/80 overflow-x-auto gap-1 text-xs shrink-0">
          <button
            onClick={() => setActiveTab('stats')}
            className={`flex items-center gap-2 px-3 py-2.5 rounded-t-xl font-bold transition shrink-0 cursor-pointer ${
              activeTab === 'stats'
                ? 'bg-[#121721] text-emerald-400 border-t-2 border-emerald-400 shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <TrendingUp className="w-4 h-4" />
            <span>Vue d'Ensemble & Revenus</span>
          </button>

          <button
            onClick={() => setActiveTab('orangemoney')}
            className={`flex items-center gap-2 px-3 py-2.5 rounded-t-xl font-bold transition shrink-0 cursor-pointer ${
              activeTab === 'orangemoney'
                ? 'bg-[#121721] text-emerald-400 border-t-2 border-emerald-400 shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Smartphone className="w-4 h-4 text-amber-400" />
            <span>Orange Money Guinée</span>
            {stats && (
              <span
                className={`text-[9px] px-1.5 py-0.5 rounded-full font-bold ${
                  stats.orangeMoneyConfig?.isApiConfigured
                    ? 'bg-emerald-500/20 text-emerald-400'
                    : 'bg-amber-500/20 text-amber-400'
                }`}
              >
                {stats.orangeMoneyConfig?.isApiConfigured ? 'Actif' : 'Clés'}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('transactions')}
            className={`flex items-center gap-2 px-3 py-2.5 rounded-t-xl font-bold transition shrink-0 cursor-pointer ${
              activeTab === 'transactions'
                ? 'bg-[#121721] text-emerald-400 border-t-2 border-emerald-400 shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <CreditCard className="w-4 h-4" />
            <span>Paiements & Audit</span>
            {stats && stats.pendingVerifications > 0 && (
              <span className="bg-amber-500 text-black font-extrabold text-[10px] px-1.5 py-0.5 rounded-full">
                {stats.pendingVerifications}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('notifications')}
            className={`flex items-center gap-2 px-3 py-2.5 rounded-t-xl font-bold transition shrink-0 cursor-pointer ${
              activeTab === 'notifications'
                ? 'bg-[#121721] text-emerald-400 border-t-2 border-emerald-400 shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Bell className="w-4 h-4" />
            <span>Notifications</span>
            {unreadNotifsCount > 0 && (
              <span className="bg-emerald-500 text-black font-black text-[10px] px-1.5 py-0.5 rounded-full">
                {unreadNotifsCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('users')}
            className={`flex items-center gap-2 px-3 py-2.5 rounded-t-xl font-bold transition shrink-0 cursor-pointer ${
              activeTab === 'users'
                ? 'bg-[#121721] text-emerald-400 border-t-2 border-emerald-400 shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Utilisateurs ({users.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('pricing')}
            className={`flex items-center gap-2 px-3 py-2.5 rounded-t-xl font-bold transition shrink-0 cursor-pointer ${
              activeTab === 'pricing'
                ? 'bg-[#121721] text-emerald-400 border-t-2 border-emerald-400 shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Settings className="w-4 h-4" />
            <span>Tarifs & Formules</span>
          </button>

          <button
            onClick={() => setActiveTab('security')}
            className={`flex items-center gap-2 px-3 py-2.5 rounded-t-xl font-bold transition shrink-0 cursor-pointer ${
              activeTab === 'security'
                ? 'bg-[#121721] text-emerald-400 border-t-2 border-emerald-400 shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Sécurité Fondateur</span>
          </button>
        </div>

        {/* TAB CONTENTS */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {/* ========================================================================= */}
          {/* TAB 1: VUE D'ENSEMBLE & SUIVI DES REVENUS (JOUR, SEMAINE, MOIS) */}
          {/* ========================================================================= */}
          {activeTab === 'stats' && stats && (
            <div className="space-y-5">
              {/* Founder VIP Status Box */}
              <div className="bg-gradient-to-r from-amber-950/40 via-emerald-950/30 to-[#121721] border border-amber-500/40 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center shrink-0">
                    <Crown className="w-7 h-7 text-amber-400" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-base text-white">Privilèges Fondateur Actifs</span>
                      <span className="text-[10px] text-amber-400 bg-amber-950 px-2 py-0.5 rounded border border-amber-700 font-mono">
                        GRATUIT À VIE
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 mt-0.5">
                      Tous les championnats mondiaux, les 5 coupons quotidiens de 7 matchs, les analyses IA et toutes les fonctions futures sont débloqués en illimité.
                    </p>
                  </div>
                </div>

                {/* Pre-release Google Play testing role switcher */}
                <div className="bg-slate-900/90 p-2 rounded-xl border border-slate-800 shrink-0 space-y-1">
                  <span className="text-[10px] text-slate-400 uppercase font-semibold block">Testeur Play Store :</span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => switchTestRole('founder')}
                      className={`px-2 py-1 rounded text-[11px] font-bold transition cursor-pointer ${
                        user?.role === 'founder'
                          ? 'bg-amber-500 text-black shadow-sm'
                          : 'bg-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      👑 Fondateur
                    </button>
                    <button
                      onClick={() => switchTestRole('premium')}
                      className={`px-2 py-1 rounded text-[11px] font-bold transition cursor-pointer ${
                        user?.role === 'premium'
                          ? 'bg-emerald-500 text-black shadow-sm'
                          : 'bg-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      ⭐ Abonné Payant
                    </button>
                    <button
                      onClick={() => switchTestRole('free')}
                      className={`px-2 py-1 rounded text-[11px] font-bold transition cursor-pointer ${
                        user?.role === 'free'
                          ? 'bg-slate-600 text-white shadow-sm'
                          : 'bg-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      🔒 Non-Abonné
                    </button>
                  </div>
                </div>
              </div>

              {/* 4 REVENUE CARDS: QUOTIDIEN, HEBDOMADAIRE, MENSUEL, TOTAL */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs uppercase font-extrabold text-slate-400 tracking-wider flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Suivi des Revenus Orange Money & Abonnements</span>
                  </span>
                  <span className="text-[11px] text-emerald-400 font-mono font-semibold">
                    Compte Marchand : {stats.orangeMoneyConfig.merchantNumber}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="bg-[#121721] p-3.5 rounded-2xl border border-emerald-500/30 shadow-sm relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-12 h-12 bg-emerald-500/10 rounded-bl-full pointer-events-none" />
                    <span className="text-[10px] text-slate-400 uppercase font-semibold">Aujourd'hui (Quotidien)</span>
                    <span className="text-lg sm:text-xl font-black font-mono text-emerald-400 block mt-1">
                      {stats.dailyRevenueGNF.toLocaleString('fr-FR')} GNF
                    </span>
                    <span className="text-[10px] text-slate-400 mt-0.5 block">Fuseau Africa/Conakry</span>
                  </div>

                  <div className="bg-[#121721] p-3.5 rounded-2xl border border-slate-800">
                    <span className="text-[10px] text-slate-400 uppercase font-semibold">7 Jours (Hebdomadaire)</span>
                    <span className="text-lg sm:text-xl font-black font-mono text-emerald-400 block mt-1">
                      {stats.weeklyRevenueGNF.toLocaleString('fr-FR')} GNF
                    </span>
                    <span className="text-[10px] text-slate-400 mt-0.5 block">Derniers 7 jours glissants</span>
                  </div>

                  <div className="bg-[#121721] p-3.5 rounded-2xl border border-slate-800">
                    <span className="text-[10px] text-slate-400 uppercase font-semibold">30 Jours (Mensuel)</span>
                    <span className="text-lg sm:text-xl font-black font-mono text-emerald-400 block mt-1">
                      {stats.monthlyRevenueGNF.toLocaleString('fr-FR')} GNF
                    </span>
                    <span className="text-[10px] text-slate-400 mt-0.5 block">Mois en cours</span>
                  </div>

                  <div className="bg-[#121721] p-3.5 rounded-2xl border border-slate-800">
                    <span className="text-[10px] text-slate-400 uppercase font-semibold">Total Cumulé Global</span>
                    <span className="text-lg sm:text-xl font-black font-mono text-white block mt-1">
                      {stats.revenueGNF.toLocaleString('fr-FR')} GNF
                    </span>
                    <span className="text-[10px] text-emerald-400 font-mono mt-0.5 block">
                      + ${stats.revenueUSD.toFixed(2)} USD (Cartes)
                    </span>
                  </div>
                </div>
              </div>

              {/* SECOND ROW: USERS, VERIFICATIONS, REFUNDS */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="bg-[#121721] p-3.5 rounded-2xl border border-slate-800">
                  <span className="text-[10px] text-slate-400 uppercase font-semibold">Abonnés Actifs</span>
                  <span className="text-lg font-black font-mono text-emerald-400 block mt-1">
                    {stats.activeSubscribers} / {stats.totalUsers}
                  </span>
                  <span className="text-[10px] text-slate-400 mt-0.5 block">{stats.conversionRate}% de conversion</span>
                </div>

                <div className="bg-[#121721] p-3.5 rounded-2xl border border-slate-800">
                  <span className="text-[10px] text-slate-400 uppercase font-semibold">Transactions en Attente</span>
                  <span
                    className={`text-lg font-black font-mono block mt-1 ${
                      stats.pendingVerifications > 0 ? 'text-amber-400' : 'text-slate-400'
                    }`}
                  >
                    {stats.pendingVerifications} en attente
                  </span>
                  <span className="text-[10px] text-slate-400 mt-0.5 block">Vérification opérateur API</span>
                </div>

                <div className="bg-[#121721] p-3.5 rounded-2xl border border-slate-800">
                  <span className="text-[10px] text-slate-400 uppercase font-semibold">Remboursements Effectués</span>
                  <span className="text-lg font-black font-mono text-rose-400 block mt-1">
                    {stats.totalRefundedGNF.toLocaleString('fr-FR')} GNF
                  </span>
                  <span className="text-[10px] text-slate-400 mt-0.5 block">
                    {stats.refundedCount} transaction(s) remboursée(s)
                  </span>
                </div>
              </div>

              {/* ORANGE MONEY MERCHANT ACCOUNT SUMMARY BANNER */}
              <div className="bg-gradient-to-r from-amber-500/10 via-slate-900 to-amber-500/10 border border-amber-500/30 p-4 rounded-2xl flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center shrink-0">
                    <Smartphone className="w-6 h-6 text-amber-400" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-white text-sm">Compte Marchand Orange Money Guinée</span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          stats.orangeMoneyConfig.isApiConfigured
                            ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                            : 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                        }`}
                      >
                        {stats.orangeMoneyConfig.isApiConfigured ? 'API Connectée' : 'Clés en attente'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 mt-0.5">
                      Numéro Marchand Officiel de Barry :{' '}
                      <strong className="text-emerald-400 font-mono">{stats.orangeMoneyConfig.merchantNumber}</strong> · Mode{' '}
                      <span className="uppercase text-amber-300 font-semibold">{stats.orangeMoneyConfig.environment}</span>
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setActiveTab('orangemoney')}
                  className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-black transition cursor-pointer"
                >
                  Configurer les clés API →
                </button>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 2: CONFIGURATION COMPTE MARCHAND ORANGE MONEY GUINÉE */}
          {/* ========================================================================= */}
          {activeTab === 'orangemoney' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-sm text-white">Compte Marchand Orange Money Guinée (Paiements en GNF)</h4>
                  <p className="text-xs text-slate-400">
                    Recevez les paiements d'abonnements directement sur votre compte marchand Orange Money Guinée officiel.
                  </p>
                </div>
                <button
                  onClick={handleSaveOrangeMoneyConfig}
                  disabled={isSavingOm}
                  className="px-4 py-2 rounded-xl text-xs font-extrabold bg-emerald-500 hover:bg-emerald-400 text-black transition cursor-pointer shadow-md flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{isSavingOm ? 'Enregistrement...' : 'Enregistrer la Configuration'}</span>
                </button>
              </div>

              {/* Orange Money Strict Security Box */}
              <div className="bg-amber-950/30 border border-amber-600/40 rounded-2xl p-3.5 space-y-1.5 text-xs text-amber-200">
                <div className="flex items-center gap-2 font-bold text-amber-400">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Règle Fondamentale de Sécurité & Rigueur</span>
                </div>
                <p className="text-[11px] leading-relaxed text-amber-200/90">
                  <strong>Ne jamais considérer un paiement comme réussi sans confirmation officielle du prestataire.</strong> L'application
                  n'autorise aucune simulation de faux paiement. L'activation des abonnements VIP se fait exclusivement après validation
                  officielle par l'API Orange Money Guinée ou confirmation auditée de l'identifiant SMS.
                </p>
              </div>

              {/* Form fields */}
              <div className="bg-[#121721] p-5 rounded-2xl border border-slate-800 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="text-[11px] text-slate-300 font-semibold block mb-1">
                      Numéro Marchand Orange Money (Propriétaire Barry) :
                    </label>
                    <input
                      type="text"
                      value={omForm.merchantNumber}
                      onChange={(e) => setOmForm({ ...omForm, merchantNumber: e.target.value })}
                      placeholder="Ex: +224 624 00 00 00 ou code marchand"
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                    />
                    <span className="text-[10px] text-slate-400 block mt-1">
                      Numéro de téléphone ou code court USSD (*144*4*4#) vers lequel les parieurs effectuent le transfert.
                    </span>
                  </div>

                  <div>
                    <label className="text-[11px] text-slate-300 font-semibold block mb-1">
                      Raison Sociale / Nom Marchand :
                    </label>
                    <input
                      type="text"
                      value={omForm.merchantName}
                      onChange={(e) => setOmForm({ ...omForm, merchantName: e.target.value })}
                      placeholder="Ex: BARRY FOOT AI"
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                    />
                    <span className="text-[10px] text-slate-400 block mt-1">
                      Nom affiché au client lors de la validation du paiement en Guinée.
                    </span>
                  </div>

                  <div>
                    <label className="text-[11px] text-slate-300 font-semibold block mb-1">
                      Environnement Orange Developer :
                    </label>
                    <select
                      value={omForm.environment}
                      onChange={(e) => setOmForm({ ...omForm, environment: e.target.value as 'sandbox' | 'production' })}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                    >
                      <option value="production">Production (https://api.orange.com/orange-money-webpay/gn/v1)</option>
                      <option value="sandbox">Sandbox / Développement (https://api.orange.com/orange-money-webpay/dev/v1)</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] text-slate-300 font-semibold block mb-1">
                      Clé Marchand (Merchant Key Orange) :
                    </label>
                    <input
                      type="password"
                      value={omForm.merchantKey}
                      onChange={(e) => setOmForm({ ...omForm, merchantKey: e.target.value })}
                      placeholder="••••••••••••••••"
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] text-slate-300 font-semibold block mb-1">
                      Orange Client ID (Orange Developer Portal) :
                    </label>
                    <input
                      type="text"
                      value={omForm.clientId}
                      onChange={(e) => setOmForm({ ...omForm, clientId: e.target.value })}
                      placeholder="Clé Client ID Orange"
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] text-slate-300 font-semibold block mb-1">
                      Orange Client Secret :
                    </label>
                    <input
                      type="password"
                      value={omForm.clientSecret}
                      onChange={(e) => setOmForm({ ...omForm, clientSecret: e.target.value })}
                      placeholder="••••••••••••••••"
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                {/* Webhook Callback URL */}
                <div className="pt-3 border-t border-slate-800 space-y-1.5">
                  <label className="text-[11px] text-slate-300 font-semibold block">
                    URL de Notification IPN Webhook (À copier dans votre console Orange Developer) :
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={stats?.orangeMoneyConfig.webhookUrl || `${window.location.origin}/api/payments/orange-money/webhook`}
                      className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-emerald-400 font-mono select-all"
                    />
                    <button
                      onClick={() =>
                        copyToClipboard(
                          stats?.orangeMoneyConfig.webhookUrl || `${window.location.origin}/api/payments/orange-money/webhook`
                        )
                      }
                      className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold transition cursor-pointer flex items-center gap-1.5 shrink-0"
                    >
                      {copiedWebhook ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedWebhook ? 'Copié' : 'Copier'}</span>
                    </button>
                  </div>
                  <p className="text-[10px] text-slate-400">
                    Dès qu'un client valide son paiement sur son téléphone en Guinée, Orange envoie une notification instantanée à cette URL
                    pour activer immédiatement son compte VIP.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 3: PAIEMENTS, AUDIT & GESTION DES REMBOURSEMENTS */}
          {/* ========================================================================= */}
          {activeTab === 'transactions' && (
            <div className="space-y-4">
              {/* Filter and Search Bar */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 flex-1 bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5">
                  <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <input
                    type="text"
                    value={txSearchQuery}
                    onChange={(e) => setTxSearchQuery(e.target.value)}
                    placeholder="Rechercher par client, email, référence SMS, téléphone..."
                    className="w-full bg-transparent text-xs text-white placeholder-slate-500 focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto text-[11px] font-bold">
                  {(['all', 'pending_validation', 'verified', 'refunded', 'rejected'] as const).map((st) => (
                    <button
                      key={st}
                      onClick={() => setTxStatusFilter(st)}
                      className={`px-2.5 py-1.5 rounded-lg transition cursor-pointer shrink-0 ${
                        txStatusFilter === st
                          ? 'bg-emerald-500 text-black shadow-sm'
                          : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                      }`}
                    >
                      {st === 'all'
                        ? 'Tous'
                        : st === 'pending_validation'
                        ? 'En attente'
                        : st === 'verified'
                        ? 'Vérifiés'
                        : st === 'refunded'
                        ? 'Remboursés'
                        : 'Rejetés'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Transactions List */}
              <div className="space-y-3">
                {filteredTransactions.length === 0 ? (
                  <div className="p-8 text-center bg-[#121721] rounded-2xl border border-slate-800 text-xs text-slate-400">
                    Aucune transaction ne correspond à vos critères de recherche.
                  </div>
                ) : (
                  filteredTransactions.map((tx) => (
                    <div
                      key={tx.id}
                      className="bg-[#121721] p-4 rounded-2xl border border-slate-800 space-y-2.5 shadow-md"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-800/80">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-extrabold text-sm text-white">{tx.userName}</span>
                            <span className="text-[10px] font-mono text-slate-400">{tx.userEmail}</span>
                          </div>
                          <span className="text-xs text-slate-300 font-semibold">
                            {tx.planName} · {formatPrice(tx.amount, tx.currency)}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          {tx.status === 'verified' && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400 bg-emerald-950/70 px-2.5 py-1 rounded-lg border border-emerald-800">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Paiement Confirmé</span>
                            </span>
                          )}
                          {tx.status === 'pending_validation' && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-400 bg-amber-950/70 px-2.5 py-1 rounded-lg border border-amber-800">
                              <AlertTriangle className="w-3.5 h-3.5" />
                              <span>En attente de confirmation</span>
                            </span>
                          )}
                          {tx.status === 'refunded' && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-300 bg-rose-950/70 px-2.5 py-1 rounded-lg border border-rose-800">
                              <RotateCcw className="w-3.5 h-3.5 text-rose-400" />
                              <span>Remboursé</span>
                            </span>
                          )}
                          {tx.status === 'rejected' && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-400 bg-slate-900 px-2.5 py-1 rounded-lg border border-slate-800">
                              <XCircle className="w-3.5 h-3.5 text-rose-400" />
                              <span>Rejeté</span>
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Transaction Details Grid */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs bg-slate-900/70 p-2.5 rounded-xl border border-slate-800/80">
                        <div>
                          <span className="text-[10px] text-slate-400 block font-semibold">Méthode</span>
                          <span className="font-bold text-white uppercase text-[11px]">
                            {tx.method === 'orange_money'
                              ? '🟠 Orange Money GN'
                              : tx.method === 'mtn_momo'
                              ? '🟡 MTN MoMo'
                              : '💳 Carte Bancaire'}
                          </span>
                        </div>

                        <div>
                          <span className="text-[10px] text-slate-400 block font-semibold">Téléphone / Marchand</span>
                          <span className="font-mono text-slate-200 text-[11px]">
                            {tx.phoneNumber || tx.merchantNumber || 'N/A'}
                          </span>
                        </div>

                        <div>
                          <span className="text-[10px] text-slate-400 block font-semibold">Réf. SMS / ID Transaction</span>
                          <span className="font-mono font-bold text-emerald-400 text-[11px] select-all">
                            {tx.operatorTransactionRef}
                          </span>
                        </div>

                        <div>
                          <span className="text-[10px] text-slate-400 block font-semibold">Date & Heure (Conakry)</span>
                          <span className="text-slate-300 text-[11px]">{tx.createdAt}</span>
                        </div>
                      </div>

                      {/* Notes & Actions Bar */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
                        <p className="text-[11px] text-slate-400 italic">
                          {tx.refundReason ? (
                            <span className="text-rose-300 font-semibold">Remboursé : {tx.refundReason}</span>
                          ) : (
                            tx.adminNotes
                          )}
                        </p>

                        <div className="flex items-center gap-2 shrink-0">
                          {/* Pending actions */}
                          {tx.status === 'pending_validation' && (
                            <>
                              {tx.method === 'orange_money' && (
                                <button
                                  onClick={() => handleVerifyViaOrangeMoneyApi(tx)}
                                  className="px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 transition cursor-pointer"
                                  title="Interroger l'API Orange Money pour valider automatiquement"
                                >
                                  Vérifier API OM
                                </button>
                              )}
                              <button
                                onClick={() => handleVerifyTransaction(tx.id, false)}
                                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-950/60 hover:bg-rose-900/60 text-rose-400 border border-rose-800 transition cursor-pointer"
                              >
                                Rejeter
                              </button>
                              <button
                                onClick={() => handleVerifyTransaction(tx.id, true)}
                                className="px-4 py-1.5 rounded-xl text-xs font-black bg-emerald-500 hover:bg-emerald-400 text-black transition cursor-pointer shadow-sm"
                              >
                                Valider manuellement
                              </button>
                            </>
                          )}

                          {/* Verified actions: Refund */}
                          {tx.status === 'verified' && (
                            <button
                              onClick={() => {
                                setRefundTargetTx(tx);
                                setRefundReason('Demande de remboursement client');
                              }}
                              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-950/40 hover:bg-rose-900/50 text-rose-300 border border-rose-800/60 transition cursor-pointer flex items-center gap-1.5"
                            >
                              <RotateCcw className="w-3.5 h-3.5 text-rose-400" />
                              <span>Rembourser</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 4: NOTIFICATIONS EN TEMPS RÉEL */}
          {/* ========================================================================= */}
          {activeTab === 'notifications' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-sm text-white">Journal des Notifications & Alertes</h4>
                  <p className="text-xs text-slate-400">
                    Alertes automatiques lors de chaque paiement, tentative ou remboursement.
                  </p>
                </div>
                {unreadNotifsCount > 0 && (
                  <button
                    onClick={handleMarkAllNotifsRead}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-emerald-400 border border-slate-700 transition cursor-pointer"
                  >
                    Tout marquer comme lu
                  </button>
                )}
              </div>

              <div className="space-y-2.5">
                {notifications.length === 0 ? (
                  <div className="p-8 text-center bg-[#121721] rounded-2xl border border-slate-800 text-xs text-slate-400">
                    Aucune notification enregistrée.
                  </div>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`p-3.5 rounded-2xl border transition flex items-start gap-3 ${
                        n.read
                          ? 'bg-[#121721] border-slate-800'
                          : 'bg-[#151D2A] border-emerald-500/40 shadow-sm'
                      }`}
                    >
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                          n.type === 'payment_success'
                            ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                            : n.type === 'refund'
                            ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                            : 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                        }`}
                      >
                        {n.type === 'payment_success' ? (
                          <CheckCircle2 className="w-5 h-5" />
                        ) : n.type === 'refund' ? (
                          <RotateCcw className="w-5 h-5" />
                        ) : (
                          <Bell className="w-5 h-5" />
                        )}
                      </div>

                      <div className="flex-1 space-y-0.5">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-xs text-white">{n.title}</span>
                          <span className="text-[10px] text-slate-400 font-mono">{n.createdAt}</span>
                        </div>
                        <p className="text-xs text-slate-300 leading-relaxed">{n.message}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 5: GESTION DES UTILISATEURS */}
          {/* ========================================================================= */}
          {activeTab === 'users' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-sm text-white">Gestion des Comptes & Abonnements</h4>
                  <p className="text-xs text-slate-400">Consultez, activez, désactivez ou prolongez les accès utilisateurs.</p>
                </div>
                <span className="text-xs text-emerald-400 font-mono bg-emerald-950/60 px-2.5 py-1 rounded-lg border border-emerald-800">
                  {users.length} comptes enregistrés
                </span>
              </div>

              <div className="space-y-2.5">
                {users.map((usr) => (
                  <div
                    key={usr.id}
                    className="bg-[#121721] p-3.5 rounded-2xl border border-slate-800 hover:border-slate-700 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-white">{usr.name}</span>
                        {usr.isFounder && (
                          <span className="flex items-center gap-1 text-[10px] font-extrabold text-amber-400 bg-amber-950/80 px-2 py-0.5 rounded-md border border-amber-800">
                            <Crown className="w-3 h-3" />
                            <span>FONDATEUR</span>
                          </span>
                        )}
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                            usr.isActive
                              ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-800/60'
                              : 'bg-rose-950/60 text-rose-400 border border-rose-800/60'
                          }`}
                        >
                          {usr.isActive ? 'Actif' : 'Suspendu'}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
                        <span>{usr.email}</span>
                        {usr.phone && <span>· {usr.phone}</span>}
                        <span>
                          · Formule : <strong className="text-slate-200">{usr.subscription.planName}</strong>
                        </span>
                        {usr.subscription.endDate && (
                          <span className="text-emerald-400 font-mono font-semibold">
                            (Fin : {usr.subscription.endDate})
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Actions: Extend & Toggle */}
                    <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
                      {!usr.isFounder && (
                        <>
                          <button
                            onClick={() => handleExtendSubscription(usr.id, 7)}
                            title="Ajouter 7 jours d'abonnement"
                            className="px-2 py-1 text-[11px] font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg border border-slate-700 transition cursor-pointer"
                          >
                            +7j
                          </button>
                          <button
                            onClick={() => handleExtendSubscription(usr.id, 30)}
                            title="Ajouter 30 jours d'abonnement"
                            className="px-2 py-1 text-[11px] font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg border border-slate-700 transition cursor-pointer"
                          >
                            +30j
                          </button>
                          <button
                            onClick={() => handleExtendSubscription(usr.id, 0, true)}
                            title="Accorder un accès VIP à vie"
                            className="px-2 py-1 text-[11px] font-bold bg-amber-500/15 hover:bg-amber-500/25 text-amber-400 rounded-lg border border-amber-500/40 transition cursor-pointer"
                          >
                            À vie
                          </button>
                          <button
                            onClick={() => handleToggleUserActive(usr.id)}
                            className={`p-1.5 rounded-lg border transition cursor-pointer ${
                              usr.isActive
                                ? 'bg-rose-950/40 text-rose-400 border-rose-800 hover:bg-rose-900/40'
                                : 'bg-emerald-950/40 text-emerald-400 border-emerald-800 hover:bg-emerald-900/40'
                            }`}
                            title={usr.isActive ? 'Désactiver le compte' : 'Activer le compte'}
                          >
                            {usr.isActive ? <UserX className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
                          </button>
                        </>
                      )}
                      {usr.isFounder && (
                        <span className="text-[11px] text-amber-400 font-mono font-bold bg-amber-950/50 px-2.5 py-1 rounded-lg border border-amber-800/50">
                          Protégé (Inaltérable)
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 6: GESTION DES TARIFS & FORMULES (GNF / USD) */}
          {/* ========================================================================= */}
          {activeTab === 'pricing' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-sm text-white">Gestion des Formules d'Abonnement</h4>
                  <p className="text-xs text-slate-400">Modifiez les tarifs en Francs Guinéens (GNF) et Dollars (USD).</p>
                </div>
                <button
                  onClick={handleSavePricing}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-black transition cursor-pointer shadow-md"
                >
                  Enregistrer les Tarifs
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {editedPlans.map((plan, idx) => (
                  <div key={plan.id} className="bg-[#121721] p-4 rounded-2xl border border-slate-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-sm text-white">{plan.name}</span>
                      <span className="text-[10px] font-mono text-emerald-400 bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-800">
                        {plan.durationLabel}
                      </span>
                    </div>

                    <div className="space-y-2 text-xs">
                      <div>
                        <label className="text-[10px] text-slate-400 block font-semibold mb-1">
                          Prix en Franc Guinéen (GNF) :
                        </label>
                        <input
                          type="number"
                          value={plan.priceGNF}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setEditedPlans((prev) =>
                              prev.map((p, i) => (i === idx ? { ...p, priceGNF: val } : p))
                            );
                          }}
                          className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                        />
                      </div>

                      <div>
                        <label className="text-[10px] text-slate-400 block font-semibold mb-1">
                          Prix en Dollar US ($ USD) :
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          value={plan.priceUSD}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setEditedPlans((prev) =>
                              prev.map((p, i) => (i === idx ? { ...p, priceUSD: val } : p))
                            );
                          }}
                          className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                        />
                      </div>

                      <div className="pt-2 border-t border-slate-800 text-[11px] text-slate-400 space-y-1">
                        <span className="font-semibold text-slate-300 block">Avantages inclus :</span>
                        {plan.features.slice(0, 3).map((feat, fIdx) => (
                          <div key={fIdx} className="flex items-center gap-1.5 text-[10px]">
                            <span className="text-emerald-400">✓</span>
                            <span className="line-clamp-1">{feat}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 7: SÉCURITÉ & PROTECTION DU COMPTE FONDATEUR */}
          {/* ========================================================================= */}
          {activeTab === 'security' && (
            <div className="space-y-4">
              <div className="bg-[#121721] p-4 rounded-2xl border border-slate-800 space-y-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-400" />
                  <h4 className="font-bold text-sm text-white">Protection Inaltérable du Compte Fondateur</h4>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Le compte fondateur est protégé côté serveur contre toute usurpation ou modification non autorisée. Même si un utilisateur
                  modifie son stockage local dans son navigateur, le serveur refuse toute élévation de privilège sans la <strong>clé maître fondatrice</strong>.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs">
                  <div className="bg-slate-900/90 p-3 rounded-xl border border-slate-800 space-y-1">
                    <span className="text-[10px] text-slate-400 font-semibold block">Identifiant Propriétaire</span>
                    <span className="font-mono font-bold text-white text-xs">ab0424863@gmail.com</span>
                    <span className="text-[10px] text-emerald-400 block">Statut : Propriétaire Fondateur Vérifié</span>
                  </div>

                  <div className="bg-slate-900/90 p-3 rounded-xl border border-slate-800 space-y-1">
                    <span className="text-[10px] text-slate-400 font-semibold block">Clé Maître Fondatrice (Secrète)</span>
                    <span className="font-mono font-bold text-amber-400 text-xs">BARRY-FOUNDER-MASTER-2026-VIP</span>
                    <span className="text-[10px] text-slate-400 block">Code PIN secours : 9926</span>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="font-bold text-xs text-white block">Sauvegarde & Export du Code Source</span>
                    <span className="text-[11px] text-slate-400">
                      Téléchargez l&apos;archive ZIP complète du projet (sans clés API secrètes ni fichiers .env).
                    </span>
                  </div>
                  <button
                    onClick={handleDownloadSourceCode}
                    disabled={isDownloadingSource}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-extrabold transition cursor-pointer disabled:opacity-60"
                  >
                    {isDownloadingSource ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Download className="w-4 h-4" />
                    )}
                    <span>
                      {isDownloadingSource ? 'Génération ZIP...' : 'Télécharger le Code Source (.zip)'}
                    </span>
                  </button>
                </div>

                <div className="pt-3 border-t border-slate-800 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="font-bold text-xs text-white block">
                        Distribution Directe Android (.apk / Kit Capacitor)
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {androidStatus?.apkAvailable
                          ? `APK publié : ${androidStatus.apkFilename} (${androidStatus.apkSizeMB} Mo) prêt au téléchargement direct.`
                          : 'Téléchargez le Kit Android (.zip) pour compiler BARRY-FOOT-AI.apk ou importez votre fichier .apk compilé.'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={async () => {
                          if (isDownloadingAndroidKit) return;
                          setIsDownloadingAndroidKit(true);
                          const res = await downloadAndroidDirect('package');
                          setIsDownloadingAndroidKit(false);
                          if (res.ok) {
                            showNotification('Pack Android (.zip) téléchargé !');
                          } else {
                            showNotification(res.error || 'Erreur', 'error');
                          }
                        }}
                        disabled={isDownloadingAndroidKit}
                        className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white text-xs font-bold transition cursor-pointer disabled:opacity-60"
                      >
                        {isDownloadingAndroidKit ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Download className="w-3.5 h-3.5 text-emerald-400" />
                        )}
                        <span>Kit Android (.zip)</span>
                      </button>

                      <label className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-extrabold transition cursor-pointer">
                        {isUploadingApk ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Smartphone className="w-3.5 h-3.5" />
                        )}
                        <span>{isUploadingApk ? 'Envoi APK...' : 'Publier un fichier .apk'}</span>
                        <input
                          type="file"
                          accept=".apk,application/vnd.android.package-archive"
                          className="hidden"
                          disabled={isUploadingApk}
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            if (!file) return;
                            setIsUploadingApk(true);
                            const res = await uploadAndroidApk(file, token);
                            setIsUploadingApk(false);
                            if (res.ok) {
                              showNotification(res.message || 'APK Android publié !');
                              const refreshed = await fetchAndroidStatus();
                              if (refreshed) setAndroidStatus(refreshed);
                            } else {
                              showNotification(res.error || 'Fichier APK refusé', 'error');
                            }
                          }}
                        />
                      </label>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* REFUND MODAL DIALOG */}
      {refundTargetTx && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-[#121721] border border-rose-500/40 rounded-2xl p-5 max-w-md w-full space-y-4 shadow-2xl">
            <div className="flex items-center gap-2 text-rose-400 font-bold text-sm">
              <RotateCcw className="w-5 h-5" />
              <span>Confirmer le Remboursement</span>
            </div>

            <p className="text-xs text-slate-300">
              Vous êtes sur le point de rembourser la transaction de{' '}
              <strong className="text-white">
                {formatPrice(refundTargetTx.amount, refundTargetTx.currency)}
              </strong>{' '}
              au client <strong className="text-white">{refundTargetTx.userName}</strong>.
            </p>

            <div className="text-xs space-y-1">
              <label className="text-slate-400 block font-semibold">Motif du remboursement :</label>
              <textarea
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                rows={2}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-rose-500"
              />
            </div>

            <p className="text-[11px] text-amber-300 bg-amber-950/40 p-2.5 rounded-xl border border-amber-800/50">
              ⚠️ L'accès VIP accordé lors de ce paiement sera automatiquement révoqué pour cet utilisateur.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setRefundTargetTx(null)}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-800 text-slate-300 hover:text-white"
              >
                Annuler
              </button>
              <button
                onClick={handleConfirmRefund}
                disabled={isProcessingRefund}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white transition flex items-center gap-1.5"
              >
                {isProcessingRefund ? 'Traitement...' : 'Valider le Remboursement'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
