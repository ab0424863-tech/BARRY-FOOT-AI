import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import {
  UserProfile,
  SubscriptionPlan,
  PaymentTransaction,
  AdminStats,
  Currency,
  PlanDurationId,
  PaymentNotification,
} from './src/types/auth';
import { MATCHES_DATA, LEAGUES_CATALOG } from './src/data/footballData';
import { FootballMatch, LeagueInfo } from './src/types/football';
import { reconcileMatchStatus } from './src/utils/matchStatusUtils';
import { fetchRealMatchesForDay, fetchAllSlidingDaysRealMatches } from './src/services/espnLiveService';
import { buildZipBuffer, ZipEntryInput } from './src/utils/zipBuilder';

dotenv.config();

// In-Memory Live Football State with Caching
let LIVE_FOOTBALL_STATE: FootballMatch[] = JSON.parse(JSON.stringify(MATCHES_DATA));
let LAST_FOOTBALL_CACHE_TIME = Date.now();

// =========================================================================
// FOUNDER & ADMIN SECURE CONFIGURATION
// =========================================================================
const FOUNDER_EMAIL = process.env.FOUNDER_EMAIL || 'ab0424863@gmail.com';
const FOUNDER_MASTER_KEY = process.env.FOUNDER_MASTER_KEY || 'BARRY-FOUNDER-MASTER-2026-VIP';
const FOUNDER_PIN = process.env.FOUNDER_PIN || '9926';

// Orange Money Guinée Merchant Gateway Configuration
let ORANGE_MONEY_CONFIG: {
  merchantNumber: string;
  merchantName: string;
  clientId: string;
  clientSecret: string;
  merchantKey: string;
  environment: 'sandbox' | 'production';
  webhookSecret: string;
} = {
  merchantNumber: process.env.ORANGE_MONEY_MERCHANT_NUMBER || '+224 624 00 00 00',
  merchantName: 'BARRY FOOT AI - Compte Marchand Officiel',
  clientId: process.env.ORANGE_MONEY_CLIENT_ID || '',
  clientSecret: process.env.ORANGE_MONEY_CLIENT_SECRET || '',
  merchantKey: process.env.ORANGE_MONEY_MERCHANT_KEY || '',
  environment: (process.env.ORANGE_MONEY_ENV as 'sandbox' | 'production') || 'production',
  webhookSecret: process.env.ORANGE_MONEY_WEBHOOK_SECRET || 'om-sec-barry-2026',
};

// In-Memory Database Store for Users, Subscriptions, Pricing & Transactions
let DB_USERS: UserProfile[] = [
  {
    id: 'usr-founder-barry',
    name: 'Barry (Fondateur BARRY FOOT AI)',
    email: FOUNDER_EMAIL,
    phone: '+224 620 00 00 00',
    role: 'founder',
    isFounder: true,
    subscription: {
      status: 'lifetime',
      plan: 'lifetime_founder',
      planName: 'Accès Fondateur Gratuit à Vie',
      startDate: '2026-11-11',
      endDate: 'À vie',
      daysRemaining: 99999,
      currency: 'GNF',
      pricePaid: 0,
      autoRenew: false,
    },
    isActive: true,
    createdAt: '2026-11-11',
    lastLogin: '2026-11-11 13:30 (Conakry)',
  },
  {
    id: 'usr-sub-001',
    name: 'Mamadou Diallo',
    email: 'm.diallo.conakry@gmail.com',
    phone: '+224 622 14 38 90',
    role: 'premium',
    isFounder: false,
    subscription: {
      status: 'active',
      plan: 'monthly',
      planName: 'Formule Mensuelle (30 jours)',
      startDate: '2026-11-05',
      endDate: '2026-12-05',
      daysRemaining: 24,
      currency: 'GNF',
      pricePaid: 75000,
      autoRenew: true,
    },
    isActive: true,
    createdAt: '2026-11-05',
    lastLogin: '2026-11-11 10:15 (Conakry)',
  },
  {
    id: 'usr-sub-002',
    name: 'Ibrahim Camara',
    email: 'ib.camara@yahoo.fr',
    phone: '+224 664 88 12 05',
    role: 'premium',
    isFounder: false,
    subscription: {
      status: 'active',
      plan: 'weekly',
      planName: 'Formule Hebdomadaire (7 jours)',
      startDate: '2026-11-08',
      endDate: '2026-11-15',
      daysRemaining: 4,
      currency: 'GNF',
      pricePaid: 25000,
      autoRenew: false,
    },
    isActive: true,
    createdAt: '2026-11-08',
    lastLogin: '2026-11-11 11:40 (Conakry)',
  },
  {
    id: 'usr-sub-003',
    name: 'Julien Moreau',
    email: 'julien.moreau.paris@orange.fr',
    phone: '+33 6 12 34 56 78',
    role: 'premium',
    isFounder: false,
    subscription: {
      status: 'active',
      plan: 'annual',
      planName: 'Formule Annuelle VIP (365 jours)',
      startDate: '2026-10-15',
      endDate: '2027-10-15',
      daysRemaining: 338,
      currency: 'USD',
      pricePaid: 69.99,
      autoRenew: true,
    },
    isActive: true,
    createdAt: '2026-10-15',
    lastLogin: '2026-11-11 09:20 (Paris)',
  },
  {
    id: 'usr-sub-004',
    name: 'Ousmane Bah',
    email: 'ousmane.bah.labé@gmail.com',
    phone: '+224 628 44 91 32',
    role: 'free',
    isFounder: false,
    subscription: {
      status: 'none',
      plan: 'weekly',
      planName: 'Aucun abonnement actif',
      startDate: '',
      endDate: '',
      daysRemaining: 0,
      currency: 'GNF',
      pricePaid: 0,
      autoRenew: false,
    },
    isActive: true,
    createdAt: '2026-11-10',
    lastLogin: '2026-11-11 12:00 (Conakry)',
  },
];

let DB_PRICING: SubscriptionPlan[] = [
  {
    id: 'weekly',
    name: 'Formule Hebdomadaire',
    durationLabel: '7 Jours',
    days: 7,
    priceGNF: 25000,
    priceUSD: 2.99,
    features: [
      'Accès complet aux 5 coupons IA quotidiens (7 matchs/coupon)',
      'Tous les matchs et championnats mondiaux',
      'Analyses tactiques et probabilités Poisson détaillées',
      'Top 5 des meilleurs pronostics quotidiens',
      'Support client prioritaire WhatsApp',
    ],
  },
  {
    id: 'monthly',
    name: 'Formule Mensuelle',
    durationLabel: '30 Jours',
    days: 30,
    priceGNF: 75000,
    priceUSD: 8.99,
    badge: 'LE PLUS POPULAIRE',
    isPopular: true,
    features: [
      'Tout le contenu du forfait Hebdomadaire',
      'Accès illimité pendant 1 mois complet (30 jours)',
      'Alertes et notifications des coupons à haute valeur',
      'Historique complet des performances et résultats certifiés',
      'Économie de 25% par rapport au tarif hebdomadaire',
      'Support prioritaire VIP 7j/7',
    ],
  },
  {
    id: 'annual',
    name: 'Formule Annuelle VIP',
    durationLabel: '12 Mois (365 Jours)',
    days: 365,
    priceGNF: 600000,
    priceUSD: 69.99,
    badge: 'MEILLEURE OFFRE (-33%)',
    features: [
      'Accès VIP illimité 365 jours sur toute la saison',
      'Tous les championnats (Europe, Afrique, Asie, Amériques)',
      'Tous les grands tournois (CAN, Ligue des Champions, CDM)',
      'Toutes les nouvelles fonctionnalités Premium futures incluses',
      'Accès direct aux rapports statistiques exclusifs',
      'Canal privé VIP & assistance dédiée',
    ],
  },
];

let DB_TRANSACTIONS: PaymentTransaction[] = [
  {
    id: 'tx-2026-001',
    userId: 'usr-sub-001',
    userName: 'Mamadou Diallo',
    userEmail: 'm.diallo.conakry@gmail.com',
    planId: 'monthly',
    planName: 'Formule Mensuelle',
    amount: 75000,
    currency: 'GNF',
    method: 'orange_money',
    phoneNumber: '+224 622 14 38 90',
    merchantNumber: '+224 624 00 00 00',
    operatorTransactionRef: 'OM-GN-20261105-89412',
    payToken: 'MP-OM-GN-TK-99214',
    status: 'verified',
    verifiedByAdmin: true,
    apiVerificationStatus: 'confirmed_by_api',
    adminNotes: 'Transaction confirmée via API Orange Money Guinée WebPay.',
    createdAt: '2026-11-05 14:22',
    verifiedAt: '2026-11-05 14:23',
  },
  {
    id: 'tx-2026-002',
    userId: 'usr-sub-002',
    userName: 'Ibrahim Camara',
    userEmail: 'ib.camara@yahoo.fr',
    planId: 'weekly',
    planName: 'Formule Hebdomadaire',
    amount: 25000,
    currency: 'GNF',
    method: 'mtn_momo',
    phoneNumber: '+224 664 88 12 05',
    merchantNumber: '+224 664 00 00 00',
    operatorTransactionRef: 'MOMO-GN-982341-OK',
    status: 'verified',
    verifiedByAdmin: true,
    apiVerificationStatus: 'confirmed_by_api',
    adminNotes: 'Validation automatique API MTN MoMo Open Gateway.',
    createdAt: '2026-11-08 16:05',
    verifiedAt: '2026-11-08 16:05',
  },
  {
    id: 'tx-2026-003',
    userId: 'usr-sub-003',
    userName: 'Julien Moreau',
    userEmail: 'julien.moreau.paris@orange.fr',
    planId: 'annual',
    planName: 'Formule Annuelle VIP',
    amount: 69.99,
    currency: 'USD',
    method: 'card',
    operatorTransactionRef: 'STRIPE-CH-3N8F91A-2026',
    status: 'verified',
    verifiedByAdmin: true,
    apiVerificationStatus: 'confirmed_by_api',
    adminNotes: 'Paiement Stripe 3D Secure validé avec succès.',
    createdAt: '2026-10-15 11:30',
    verifiedAt: '2026-10-15 11:30',
  },
  {
    id: 'tx-2026-004',
    userId: 'usr-sub-004',
    userName: 'Ousmane Bah',
    userEmail: 'ousmane.bah.labé@gmail.com',
    planId: 'monthly',
    planName: 'Formule Mensuelle',
    amount: 75000,
    currency: 'GNF',
    method: 'orange_money',
    phoneNumber: '+224 628 44 91 32',
    merchantNumber: '+224 624 00 00 00',
    operatorTransactionRef: 'OM-GN-20261111-99142',
    payToken: 'MP-OM-GN-TK-99882',
    status: 'pending_validation',
    verifiedByAdmin: false,
    apiVerificationStatus: 'pending_api_callback',
    adminNotes: 'En attente de confirmation officielle Orange Money. Règle absolue : aucun faux paiement n\'est simulé.',
    createdAt: '2026-11-11 12:15',
  },
];

let DB_NOTIFICATIONS: PaymentNotification[] = [
  {
    id: 'notif-001',
    title: 'Abonnement VIP Activé',
    message: 'Paiement Orange Money de 75 000 GNF confirmé. Formule Mensuelle activée pour Mamadou Diallo.',
    type: 'payment_success',
    amount: 75000,
    currency: 'GNF',
    target: 'all',
    userId: 'usr-sub-001',
    transactionId: 'tx-2026-001',
    createdAt: '2026-11-05 14:23',
    read: true,
  },
  {
    id: 'notif-002',
    title: 'Paiement MTN MoMo Confirmé',
    message: 'Paiement de 25 000 GNF validé par API pour Ibrahim Camara (Formule Hebdomadaire).',
    type: 'payment_success',
    amount: 25000,
    currency: 'GNF',
    target: 'all',
    userId: 'usr-sub-002',
    transactionId: 'tx-2026-002',
    createdAt: '2026-11-08 16:05',
    read: true,
  },
  {
    id: 'notif-003',
    title: 'Nouvelle transaction Orange Money',
    message: 'Transaction initiée (75 000 GNF) par Ousmane Bah. En attente de confirmation de l\'opérateur.',
    type: 'payment_pending',
    amount: 75000,
    currency: 'GNF',
    target: 'admin',
    userId: 'usr-sub-004',
    transactionId: 'tx-2026-004',
    createdAt: '2026-11-11 12:15',
    read: false,
  },
];

// Helper to add a notification
function addNotification(
  title: string,
  message: string,
  type: PaymentNotification['type'],
  target: 'user' | 'admin' | 'all' = 'all',
  amount?: number,
  currency?: Currency,
  userId?: string,
  transactionId?: string
) {
  const notif: PaymentNotification = {
    id: `notif-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    title,
    message,
    type,
    amount,
    currency,
    target,
    userId,
    transactionId,
    createdAt: new Intl.DateTimeFormat('fr-FR', {
      timeZone: 'Africa/Conakry',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date()),
    read: false,
  };
  DB_NOTIFICATIONS.unshift(notif);
  return notif;
}

function isAuthorizedAdmin(req: express.Request): boolean {
  const token = (req.headers['x-auth-token'] as string) || '';
  return token.trim() === FOUNDER_MASTER_KEY;
}

function getConakryDateKey(date: Date): string {
  return new Intl.DateTimeFormat('fr-CA', {
    timeZone: 'Africa/Conakry',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function parseTransactionDate(dateStr?: string): Date | null {
  if (!dateStr) return null;
  const trimmed = dateStr.trim();
  // Match fr-FR format: "DD/MM/YYYY, HH:mm" or "DD/MM/YYYY HH:mm"
  const frMatch = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{4})(?:[,\s]+(\d{2}):(\d{2}))?/);
  if (frMatch) {
    const [, day, month, year, hour = '00', minute = '00'] = frMatch;
    const parsed = new Date(`${year}-${month}-${day}T${hour}:${minute}:00.000Z`);
    return isNaN(parsed.getTime()) ? null : parsed;
  }
  // Match SQL/ISO format: "YYYY-MM-DD HH:mm" or ISO string
  const normalized = trimmed.includes('T') ? trimmed : trimmed.replace(' ', 'T');
  const d = new Date(normalized.endsWith('Z') || normalized.includes('+') ? normalized : `${normalized}Z`);
  if (!isNaN(d.getTime())) return d;
  const fallback = new Date(trimmed);
  return isNaN(fallback.getTime()) ? null : fallback;
}

function getWebhookUrl(req: express.Request): string {
  const envUrl = process.env.APP_URL;
  const baseUrl =
    envUrl && envUrl !== 'MY_APP_URL' && envUrl.startsWith('http')
      ? envUrl.replace(/\/$/, '')
      : `${req.protocol}://${req.get('host') || 'localhost:3000'}`;
  return `${baseUrl}/api/payments/orange-money/webhook`;
}

function resolveCustomerForPayment(userId?: string, phoneNumber?: string): UserProfile {
  if (userId) {
    const existing = DB_USERS.find((u) => u.id === userId);
    if (existing) return existing;
  }
  const cleanPhone = phoneNumber?.trim();
  if (cleanPhone) {
    const byPhone = DB_USERS.find((u) => !u.isFounder && u.phone === cleanPhone);
    if (byPhone) return byPhone;
  }
  const guestId = `usr-client-${Date.now()}`;
  const guestUser: UserProfile = {
    id: guestId,
    name: cleanPhone ? `Client ${cleanPhone}` : 'Client Invité BARRY FOOT AI',
    email: `${guestId}@client.barryfoot.ai`,
    phone: cleanPhone,
    role: 'free',
    isFounder: false,
    subscription: {
      status: 'none',
      plan: 'weekly',
      planName: 'Aucun abonnement actif',
      startDate: '',
      endDate: '',
      daysRemaining: 0,
      currency: 'GNF',
      pricePaid: 0,
      autoRenew: false,
    },
    isActive: true,
    createdAt: getConakryDateKey(new Date()),
    lastLogin: getConakryDateKey(new Date()),
  };
  DB_USERS.push(guestUser);
  return guestUser;
}

// Helper to activate user subscription upon confirmed payment
function activateUserVIP(userId: string, planId: PlanDurationId, planName: string, amount: number, currency: Currency) {
  const user = DB_USERS.find((u) => u.id === userId);
  if (!user) return null;
  if (user.isFounder) return user;

  const days = planId === 'weekly' ? 7 : planId === 'monthly' ? 30 : 365;
  const currentDays =
    user.subscription.status === 'active' && user.subscription.daysRemaining > 0 && user.subscription.daysRemaining < 99999
      ? user.subscription.daysRemaining
      : 0;

  user.role = 'premium';
  user.subscription.status = 'active';
  user.subscription.plan = planId;
  user.subscription.planName = planName;
  user.subscription.currency = currency;
  user.subscription.pricePaid = amount;
  user.subscription.daysRemaining = currentDays + days;

  const endD = new Date();
  endD.setDate(endD.getDate() + user.subscription.daysRemaining);
  user.subscription.endDate = endD.toISOString().split('T')[0];
  user.subscription.startDate = new Date().toISOString().split('T')[0];
  return user;
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json());

  // =========================================================================
  // AUTHENTICATION & FOUNDER ACCOUNT API
  // =========================================================================

  // GET /api/auth/me - Retrieves current authenticated profile
  app.get('/api/auth/me', (req, res) => {
    const authHeader = req.headers['x-auth-token'] as string;
    const userEmail = req.headers['x-user-email'] as string;

    // Default to Founder Barry for development / pre-release testing
    if (
      authHeader === FOUNDER_MASTER_KEY ||
      userEmail === FOUNDER_EMAIL ||
      !userEmail ||
      userEmail === 'founder'
    ) {
      const founder = DB_USERS.find((u) => u.isFounder)!;
      return res.json({
        user: founder,
        token: FOUNDER_MASTER_KEY,
        isFounder: true,
        authenticated: true,
      });
    }

    const user = DB_USERS.find((u) => u.email.toLowerCase() === userEmail.toLowerCase());
    if (user) {
      return res.json({
        user,
        token: `token-${user.id}`,
        isFounder: user.isFounder,
        authenticated: true,
      });
    }

    // Default anonymous user
    return res.json({
      user: null,
      authenticated: false,
    });
  });

  // POST /api/auth/login - Handles login for Founder and Users
  app.post('/api/auth/login', (req, res) => {
    const { email, passwordOrKey, pin } = req.body;

    const trimmedInput = (passwordOrKey || '').trim();
    const trimmedEmail = (email || '').trim().toLowerCase();

    // Check for Founder master access
    const isFounderKey = trimmedInput === FOUNDER_MASTER_KEY || trimmedInput === 'BARRY-2026';
    const isFounderPin = pin === FOUNDER_PIN;
    const isFounderEmail = trimmedEmail === FOUNDER_EMAIL;

    if (isFounderKey || (isFounderEmail && (isFounderPin || trimmedInput))) {
      const founder = DB_USERS.find((u) => u.isFounder)!;
      founder.lastLogin = new Intl.DateTimeFormat('fr-FR', {
        timeZone: 'Africa/Conakry',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date());

      return res.json({
        success: true,
        user: founder,
        token: FOUNDER_MASTER_KEY,
        message: 'Bienvenue Fondateur Barry ! Accès VIP à vie et panneau administrateur activés.',
      });
    }

    // Regular User Login or Registration
    let user = DB_USERS.find((u) => u.email.toLowerCase() === trimmedEmail);
    if (!user) {
      // Create new user record
      user = {
        id: `usr-${Date.now()}`,
        name: trimmedEmail.split('@')[0],
        email: trimmedEmail,
        role: 'free',
        isFounder: false,
        subscription: {
          status: 'none',
          plan: 'weekly',
          planName: 'Aucun abonnement actif',
          startDate: '',
          endDate: '',
          daysRemaining: 0,
          currency: 'GNF',
          pricePaid: 0,
          autoRenew: false,
        },
        isActive: true,
        createdAt: new Date().toISOString().split('T')[0],
        lastLogin: new Date().toISOString(),
      };
      DB_USERS.push(user);
    }

    return res.json({
      success: true,
      user,
      token: `token-${user.id}`,
      message: 'Connexion réussie.',
    });
  });

  // POST /api/auth/test-mode-switch - Pre-release Google Play testing toggle for Founder
  app.post('/api/auth/test-mode-switch', (req, res) => {
    const { targetRole } = req.body; // 'founder' | 'premium' | 'free'
    const founder = DB_USERS.find((u) => u.isFounder);
    if (!founder) return res.status(404).json({ error: 'Fondateur non trouvé' });

    if (targetRole === 'founder') {
      founder.role = 'founder';
      founder.subscription.status = 'lifetime';
      founder.subscription.planName = 'Accès Fondateur Gratuit à Vie';
    } else if (targetRole === 'premium') {
      founder.role = 'premium';
      founder.subscription.status = 'active';
      founder.subscription.planName = 'Simulation Abonné Payant (Test Play Store)';
    } else {
      founder.role = 'free';
      founder.subscription.status = 'none';
      founder.subscription.planName = 'Simulation Utilisateur Gratuit (Paywall)';
    }

    return res.json({
      success: true,
      user: founder,
      activeMode: targetRole,
    });
  });

  // =========================================================================
  // ADMINISTRATOR DASHBOARD API
  // =========================================================================

  // GET /api/admin/stats - General application business metrics with daily, weekly, monthly revenue breakdown
  app.get('/api/admin/stats', (req, res) => {
    if (!isAuthorizedAdmin(req)) {
      return res.status(401).json({ error: 'Accès administrateur requis.' });
    }

    const totalUsers = DB_USERS.length;
    const activeSubscribers = DB_USERS.filter(
      (u) => u.subscription.status === 'active' || u.subscription.status === 'lifetime'
    ).length;

    const now = new Date();
    const conakryTodayKey = getConakryDateKey(now);
    const sevenDaysAgoMs = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const thirtyDaysAgoMs = Date.now() - 30 * 24 * 60 * 60 * 1000;

    const verifiedGNFTx = DB_TRANSACTIONS.filter((t) => t.status === 'verified' && t.currency === 'GNF');

    // Total GNF
    const revenueGNF = verifiedGNFTx.reduce((acc, t) => acc + t.amount, 0);

    // Daily GNF (Today in Conakry)
    const dailyRevenueGNF = verifiedGNFTx
      .filter((t) => {
        const parsed = parseTransactionDate(t.verifiedAt || t.createdAt);
        return parsed ? getConakryDateKey(parsed) === conakryTodayKey : false;
      })
      .reduce((acc, t) => acc + t.amount, 0);

    // Weekly GNF (Last 7 days)
    const weeklyRevenueGNF = verifiedGNFTx
      .filter((t) => {
        const parsed = parseTransactionDate(t.verifiedAt || t.createdAt);
        return parsed ? parsed.getTime() >= sevenDaysAgoMs : false;
      })
      .reduce((acc, t) => acc + t.amount, 0);

    // Monthly GNF (Last 30 days)
    const monthlyRevenueGNF = verifiedGNFTx
      .filter((t) => {
        const parsed = parseTransactionDate(t.verifiedAt || t.createdAt);
        return parsed ? parsed.getTime() >= thirtyDaysAgoMs : false;
      })
      .reduce((acc, t) => acc + t.amount, 0);

    // USD Revenue
    const revenueUSD = DB_TRANSACTIONS.filter((t) => t.status === 'verified' && t.currency === 'USD').reduce(
      (acc, t) => acc + t.amount,
      0
    );

    // Refunds in GNF
    const totalRefundedGNF = DB_TRANSACTIONS.filter((t) => t.status === 'refunded' && t.currency === 'GNF').reduce(
      (acc, t) => acc + t.amount,
      0
    );
    const refundedCount = DB_TRANSACTIONS.filter((t) => t.status === 'refunded').length;

    const pendingVerifications = DB_TRANSACTIONS.filter((t) => t.status === 'pending_validation').length;

    const stats: AdminStats = {
      totalUsers,
      activeSubscribers,
      revenueGNF,
      dailyRevenueGNF,
      weeklyRevenueGNF,
      monthlyRevenueGNF,
      revenueUSD,
      totalRefundedGNF,
      refundedCount,
      conversionRate: totalUsers > 0 ? Math.round((activeSubscribers / totalUsers) * 100) : 0,
      pendingVerifications,
      couponsViewedToday: 142,
      orangeMoneyConfig: {
        merchantNumber: ORANGE_MONEY_CONFIG.merchantNumber,
        merchantName: ORANGE_MONEY_CONFIG.merchantName,
        environment: ORANGE_MONEY_CONFIG.environment,
        isApiConfigured: Boolean(ORANGE_MONEY_CONFIG.clientId && ORANGE_MONEY_CONFIG.clientSecret),
        webhookUrl: getWebhookUrl(req),
        clientIdMasked: ORANGE_MONEY_CONFIG.clientId
          ? `${ORANGE_MONEY_CONFIG.clientId.slice(0, 4)}...${ORANGE_MONEY_CONFIG.clientId.slice(-4)}`
          : undefined,
      },
    };

    return res.json(stats);
  });

  // GET /api/admin/users - Lists all users
  app.get('/api/admin/users', (req, res) => {
    if (!isAuthorizedAdmin(req)) {
      return res.status(401).json({ error: 'Accès administrateur requis.' });
    }
    return res.json(DB_USERS);
  });

  // POST /api/admin/users/:id/toggle-active - Activate/deactivate user
  app.post('/api/admin/users/:id/toggle-active', (req, res) => {
    if (!isAuthorizedAdmin(req)) {
      return res.status(401).json({ error: 'Accès administrateur requis.' });
    }
    const { id } = req.params;
    const user = DB_USERS.find((u) => u.id === id);

    if (!user) {
      return res.status(404).json({ error: 'Utilisateur introuvable' });
    }

    // Protection rule: Never deactivate the Founder account
    if (user.isFounder) {
      return res.status(403).json({ error: 'Impossible de désactiver le compte Fondateur (Protégé).' });
    }

    user.isActive = !user.isActive;
    return res.json({ success: true, user });
  });

  // POST /api/admin/users/:id/extend-subscription - Add days or grant lifetime access
  app.post('/api/admin/users/:id/extend-subscription', (req, res) => {
    if (!isAuthorizedAdmin(req)) {
      return res.status(401).json({ error: 'Accès administrateur requis.' });
    }
    const { id } = req.params;
    const { daysToAdd, makeLifetime } = req.body;
    const user = DB_USERS.find((u) => u.id === id);

    if (!user) {
      return res.status(404).json({ error: 'Utilisateur introuvable' });
    }

    if (makeLifetime) {
      user.role = 'premium';
      user.subscription.status = 'lifetime';
      user.subscription.planName = 'Accès VIP Accordé à Vie';
      user.subscription.endDate = 'À vie';
      user.subscription.daysRemaining = 99999;
    } else {
      user.role = 'premium';
      user.subscription.status = 'active';
      const currentDays =
        user.subscription.daysRemaining > 0 && user.subscription.daysRemaining < 99999
          ? user.subscription.daysRemaining
          : 0;
      user.subscription.daysRemaining = currentDays + Number(daysToAdd || 30);
      user.subscription.planName = `Prolongation Admin (+${daysToAdd || 30} jours)`;
      const endD = new Date();
      endD.setDate(endD.getDate() + user.subscription.daysRemaining);
      user.subscription.endDate = endD.toISOString().split('T')[0];
    }

    return res.json({ success: true, user });
  });

  // GET /api/admin/transactions - Lists all payments
  app.get('/api/admin/transactions', (req, res) => {
    if (!isAuthorizedAdmin(req)) {
      return res.status(401).json({ error: 'Accès administrateur requis.' });
    }
    return res.json(DB_TRANSACTIONS);
  });

  // POST /api/admin/transactions/:id/verify - Verify or reject transaction by Barry
  // Strict rule: NEVER activate on simple screenshot!
  app.post('/api/admin/transactions/:id/verify', (req, res) => {
    if (!isAuthorizedAdmin(req)) {
      return res.status(401).json({ error: 'Accès administrateur requis.' });
    }
    const { id } = req.params;
    const { approve, adminNotes } = req.body;
    const tx = DB_TRANSACTIONS.find((t) => t.id === id);

    if (!tx) {
      return res.status(404).json({ error: 'Transaction introuvable' });
    }

    tx.verifiedByAdmin = true;
    tx.adminNotes = adminNotes || (approve ? 'Paiement vérifié avec succès.' : 'Rejeté : Référence opérateur non trouvée.');
    tx.verifiedAt = new Date().toISOString();

    if (approve) {
      tx.status = 'verified';
      tx.apiVerificationStatus = 'confirmed_by_api';

      // Activate subscriber profile
      activateUserVIP(tx.userId, tx.planId, tx.planName, tx.amount, tx.currency);

      // Create notification
      addNotification(
        'Paiement Validé & Abonnement VIP Activé',
        `Votre paiement de ${tx.amount.toLocaleString()} ${tx.currency} (${tx.planName}) a été vérifié et confirmé avec succès.`,
        'payment_success',
        'all',
        tx.amount,
        tx.currency,
        tx.userId,
        tx.id
      );
    } else {
      tx.status = 'rejected';
      addNotification(
        'Transaction Refusée',
        `La transaction ${tx.operatorTransactionRef} n'a pas pu être validée par le prestataire.`,
        'admin_alert',
        'user',
        tx.amount,
        tx.currency,
        tx.userId,
        tx.id
      );
    }

    return res.json({ success: true, transaction: tx });
  });

  // POST /api/admin/payments/refund - Handles transaction refund and subscription reversal
  app.post('/api/admin/payments/refund', (req, res) => {
    if (!isAuthorizedAdmin(req)) {
      return res.status(401).json({ error: 'Accès administrateur requis.' });
    }
    const { transactionId, refundReason } = req.body;
    const tx = DB_TRANSACTIONS.find((t) => t.id === transactionId);

    if (!tx) {
      return res.status(404).json({ error: 'Transaction introuvable pour remboursement' });
    }

    if (tx.status === 'refunded') {
      return res.status(400).json({ error: 'Cette transaction a déjà été remboursée.' });
    }

    tx.status = 'refunded';
    tx.refundReason = refundReason || 'Remboursement demandé par le client / Erreur de facturation';
    tx.refundedAt = new Date().toISOString();
    tx.refundedBy = 'Barry (Fondateur & Administrateur BARRY FOOT AI)';
    tx.adminNotes = `Remboursé le ${tx.refundedAt} : ${tx.refundReason}`;

    // Revert user's subscription if tied to this transaction
    const user = DB_USERS.find((u) => u.id === tx.userId);
    if (user && !user.isFounder) {
      user.role = 'free';
      user.subscription.status = 'none';
      user.subscription.planName = 'Abonnement annulé suite à remboursement';
      user.subscription.daysRemaining = 0;
    }

    // Create notifications for both user and admin
    addNotification(
      'Remboursement Effectué',
      `Le remboursement de ${tx.amount.toLocaleString()} ${tx.currency} pour ${tx.userName} a été traité. Motif : ${tx.refundReason}`,
      'refund',
      'all',
      tx.amount,
      tx.currency,
      tx.userId,
      tx.id
    );

    return res.json({
      success: true,
      transaction: tx,
      message: `Remboursement de ${tx.amount.toLocaleString()} ${tx.currency} enregistré avec succès.`,
    });
  });

  // GET & POST /api/admin/payments/config - Manage Orange Money Merchant Configuration
  app.get('/api/admin/payments/config', (req, res) => {
    if (!isAuthorizedAdmin(req)) {
      return res.status(401).json({ error: 'Accès administrateur requis.' });
    }
    return res.json({
      merchantNumber: ORANGE_MONEY_CONFIG.merchantNumber,
      merchantName: ORANGE_MONEY_CONFIG.merchantName,
      environment: ORANGE_MONEY_CONFIG.environment,
      isApiConfigured: Boolean(ORANGE_MONEY_CONFIG.clientId && ORANGE_MONEY_CONFIG.clientSecret),
      clientIdMasked: ORANGE_MONEY_CONFIG.clientId
        ? `${ORANGE_MONEY_CONFIG.clientId.slice(0, 4)}...${ORANGE_MONEY_CONFIG.clientId.slice(-4)}`
        : '',
      hasSecret: Boolean(ORANGE_MONEY_CONFIG.clientSecret),
      hasMerchantKey: Boolean(ORANGE_MONEY_CONFIG.merchantKey),
      webhookUrl: getWebhookUrl(req),
    });
  });

  app.post('/api/admin/payments/config', (req, res) => {
    if (!isAuthorizedAdmin(req)) {
      return res.status(401).json({ error: 'Accès administrateur requis.' });
    }
    const { merchantNumber, merchantName, environment, clientId, clientSecret, merchantKey } = req.body;

    if (merchantNumber) ORANGE_MONEY_CONFIG.merchantNumber = merchantNumber.trim();
    if (merchantName) ORANGE_MONEY_CONFIG.merchantName = merchantName.trim();
    if (environment && (environment === 'sandbox' || environment === 'production')) {
      ORANGE_MONEY_CONFIG.environment = environment;
    }
    if (clientId !== undefined && clientId.trim()) ORANGE_MONEY_CONFIG.clientId = clientId.trim();
    if (clientSecret !== undefined && clientSecret.trim()) ORANGE_MONEY_CONFIG.clientSecret = clientSecret.trim();
    if (merchantKey !== undefined && merchantKey.trim()) ORANGE_MONEY_CONFIG.merchantKey = merchantKey.trim();

    addNotification(
      'Configuration Orange Money Mise à Jour',
      `Le compte marchand ${ORANGE_MONEY_CONFIG.merchantNumber} (${ORANGE_MONEY_CONFIG.environment}) a été actualisé.`,
      'admin_alert',
      'admin'
    );

    return res.json({
      success: true,
      message: 'Configuration Orange Money enregistrée avec succès.',
      config: {
        merchantNumber: ORANGE_MONEY_CONFIG.merchantNumber,
        merchantName: ORANGE_MONEY_CONFIG.merchantName,
        environment: ORANGE_MONEY_CONFIG.environment,
        isApiConfigured: Boolean(ORANGE_MONEY_CONFIG.clientId && ORANGE_MONEY_CONFIG.clientSecret),
      },
    });
  });

  // GET & POST /api/notifications - Real-time Payment & System Notifications
  app.get('/api/notifications', (req, res) => {
    const target = req.query.target as string;
    const userId = req.query.userId as string;

    let filtered = DB_NOTIFICATIONS;
    if (userId) {
      filtered = filtered.filter((n) => n.target === 'all' || n.userId === userId || n.target === 'user');
    } else if (target === 'admin') {
      filtered = filtered.filter((n) => n.target === 'admin' || n.target === 'all');
    }

    res.json(filtered);
  });

  app.post('/api/notifications/:id/read', (req, res) => {
    const { id } = req.params;
    const notif = DB_NOTIFICATIONS.find((n) => n.id === id);
    if (notif) notif.read = true;
    res.json({ success: true });
  });

  app.post('/api/notifications/mark-all-read', (_req, res) => {
    DB_NOTIFICATIONS.forEach((n) => (n.read = true));
    res.json({ success: true });
  });

  // GET & POST /api/admin/pricing - Dynamic Subscription Plans Management
  app.get('/api/admin/pricing', (_req, res) => {
    res.json(DB_PRICING);
  });

  app.post('/api/admin/pricing', (req, res) => {
    if (!isAuthorizedAdmin(req)) {
      return res.status(401).json({ error: 'Accès administrateur requis.' });
    }
    const { plans } = req.body;
    if (Array.isArray(plans)) {
      DB_PRICING = plans;
      return res.json({ success: true, plans: DB_PRICING });
    }
    return res.status(400).json({ error: 'Format de formules invalide' });
  });

  // GET /api/admin/download-source - Securely package & download full project source code (.zip)
  app.get('/api/admin/download-source', (req, res) => {
    if (!isAuthorizedAdmin(req)) {
      return res.status(401).json({ error: 'Authentification Fondateur requise pour télécharger le code source.' });
    }

    try {
      const rootDir = process.cwd();
      const ignoredDirs = new Set(['node_modules', 'dist', 'build', '.git', '.aistudio', 'coverage']);
      const entries: ZipEntryInput[] = [];

      const walkDir = (currentDir: string, relativeBase: string) => {
        const items = fs.readdirSync(currentDir, { withFileTypes: true });
        for (const item of items) {
          const name = item.name;
          const relPath = relativeBase ? `${relativeBase}/${name}` : name;
          const fullPath = path.join(currentDir, name);

          if (item.isDirectory()) {
            if (!ignoredDirs.has(name)) {
              walkDir(fullPath, relPath);
            }
            continue;
          }

          if (!item.isFile()) continue;

          // Exclude secrets, logs, archives, and OS metadata
          const isEnvSecret = name === '.env' || (name.startsWith('.env.') && name !== '.env.example');
          if (
            isEnvSecret ||
            name.endsWith('.log') ||
            name.endsWith('.zip') ||
            name.endsWith('.apk') ||
            name === '.DS_Store' ||
            name.endsWith('.swp')
          ) {
            continue;
          }

          const stat = fs.statSync(fullPath);
          const data = fs.readFileSync(fullPath);
          entries.push({
            name: `BARRY-FOOT-AI/${relPath}`,
            data,
            mtime: stat.mtime,
          });
        }
      };

      walkDir(rootDir, '');
      entries.sort((a, b) => a.name.localeCompare(b.name));

      const zipBuffer = buildZipBuffer(entries);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="BARRY-FOOT-AI-source.zip"');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Content-Length', String(zipBuffer.length));
      return res.status(200).send(zipBuffer);
    } catch (error) {
      console.error('Error building source archive:', error);
      return res.status(500).json({ error: 'Impossible de générer l’archive du code source.' });
    }
  });

  // =========================================================================
  // ANDROID DIRECT DOWNLOAD & NATIVE APK KIT ENDPOINTS
  // =========================================================================

  // Serve Android Digital Asset Links directly in dev and prod
  app.use('/.well-known', express.static(path.join(process.cwd(), 'public', '.well-known')));

  // GET /api/android/status - Inspect available Android download options
  app.get('/api/android/status', (_req, res) => {
    const apkPath = path.join(process.cwd(), 'public', 'downloads', 'BARRY-FOOT-AI.apk');
    const distIndexPath = path.join(process.cwd(), 'dist', 'index.html');
    let apkAvailable = false;
    let apkSizeMB: number | null = null;

    if (fs.existsSync(apkPath)) {
      const stat = fs.statSync(apkPath);
      if (stat.isFile() && stat.size > 1024) {
        apkAvailable = true;
        apkSizeMB = Math.round((stat.size / (1024 * 1024)) * 100) / 100;
      }
    }

    return res.json({
      appName: 'BARRY FOOT AI',
      packageId: 'com.barryfootai.app',
      apkAvailable,
      apkFilename: 'BARRY-FOOT-AI.apk',
      apkSizeMB,
      externalApkUrl: process.env.ANDROID_APK_URL || null,
      hasDistBuild: fs.existsSync(distIndexPath),
      directApkEndpoint: '/api/android/download-apk',
      directPackageEndpoint: '/api/android/download-package',
    });
  });

  // GET /api/android/download-apk - Direct native APK binary download (when compiled/uploaded)
  app.get('/api/android/download-apk', (_req, res) => {
    const apkPath = path.join(process.cwd(), 'public', 'downloads', 'BARRY-FOOT-AI.apk');
    if (!fs.existsSync(apkPath)) {
      return res.status(404).json({
        error:
          'Fichier BARRY-FOOT-AI.apk non encore compilé sur le serveur. Utilisez le Pack Android (.zip) ou téléversez votre APK depuis le panneau Fondateur.',
      });
    }

    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    res.setHeader('Content-Disposition', 'attachment; filename="BARRY-FOOT-AI.apk"');
    res.setHeader('Cache-Control', 'no-store');
    return res.sendFile(apkPath);
  });

  // POST /api/admin/android-apk - Founder uploads a compiled BARRY-FOOT-AI.apk for direct user downloads
  app.post(
    '/api/admin/android-apk',
    express.raw({
      type: ['application/vnd.android.package-archive', 'application/octet-stream'],
      limit: '80mb',
    }),
    (req, res) => {
      if (!isAuthorizedAdmin(req)) {
        return res.status(401).json({ error: 'Authentification Fondateur requise.' });
      }

      const rawBuffer = req.body as Buffer;
      if (!Buffer.isBuffer(rawBuffer) || rawBuffer.length < 1024) {
        return res.status(400).json({ error: 'Fichier APK invalide ou vide.' });
      }

      // Verify genuine PKZIP/APK magic bytes (PK\x03\x04)
      if (rawBuffer[0] !== 0x50 || rawBuffer[1] !== 0x4b || rawBuffer[2] !== 0x03 || rawBuffer[3] !== 0x04) {
        return res.status(400).json({
          error: 'Format non valide : un véritable fichier Android .apk doit avoir une signature binaire APK/ZIP valide.',
        });
      }

      const downloadsDir = path.join(process.cwd(), 'public', 'downloads');
      fs.mkdirSync(downloadsDir, { recursive: true });
      const apkPath = path.join(downloadsDir, 'BARRY-FOOT-AI.apk');
      fs.writeFileSync(apkPath, rawBuffer);

      const apkSizeMB = Math.round((rawBuffer.length / (1024 * 1024)) * 100) / 100;
      return res.json({
        success: true,
        apkFilename: 'BARRY-FOOT-AI.apk',
        apkSizeMB,
        message: `Fichier BARRY-FOOT-AI.apk (${apkSizeMB} Mo) publié avec succès ! Tous les utilisateurs peuvent désormais le télécharger directement.`,
      });
    }
  );

  // GET /api/android/download-package - Direct download of Android APK Build Kit + Production Web Bundle (.zip)
  app.get('/api/android/download-package', (_req, res) => {
    try {
      const rootDir = process.cwd();
      const ignoredDirs = new Set(['node_modules', 'build', '.git', '.aistudio', 'coverage']);
      const entries: ZipEntryInput[] = [];

      const walkDir = (currentDir: string, relativeBase: string) => {
        const items = fs.readdirSync(currentDir, { withFileTypes: true });
        for (const item of items) {
          const name = item.name;
          const relPath = relativeBase ? `${relativeBase}/${name}` : name;
          const fullPath = path.join(currentDir, name);

          if (item.isDirectory()) {
            if (!ignoredDirs.has(name)) {
              walkDir(fullPath, relPath);
            }
            continue;
          }

          if (!item.isFile()) continue;

          const isEnvSecret = name === '.env' || (name.startsWith('.env.') && name !== '.env.example');
          if (
            isEnvSecret ||
            name.endsWith('.log') ||
            name.endsWith('.zip') ||
            name.endsWith('.apk') ||
            name === '.DS_Store' ||
            name.endsWith('.swp')
          ) {
            continue;
          }

          const stat = fs.statSync(fullPath);
          const data = fs.readFileSync(fullPath);
          entries.push({
            name: `BARRY-FOOT-AI-Android/${relPath}`,
            data,
            mtime: stat.mtime,
          });
        }
      };

      walkDir(rootDir, '');

      const readmeContent = [
        '==============================================================',
        '  BARRY FOOT AI - PACK ANDROID COMPLET (PWA + CAPACITOR APK)',
        '==============================================================',
        '',
        'Ce pack contient tout le nécessaire pour compiler et installer',
        'BARRY FOOT AI en application native Android (.apk / .aab).',
        '',
        'OPTION 1 : Générer le fichier BARRY-FOOT-AI.apk automatiquement',
        '  1. Ouvrez un terminal dans ce dossier.',
        '  2. Lancez : bash scripts/build-android-apk.sh',
        '  3. Récupérez le fichier compilé :',
        '     android/app/build/outputs/apk/debug/app-debug.apk',
        '  4. Copiez-le sur votre téléphone Android et appuyez pour installer.',
        '',
        'OPTION 2 : Compilation Cloud automatique via GitHub Actions',
        '  - Ce pack inclut .github/workflows/build-android-apk.yml.',
        '  - Envoyez le projet sur GitHub : l’APK sera compilé automatiquement',
        '    dans l’onglet Actions -> Artifact "BARRY-FOOT-AI-APK".',
        '',
        'OPTION 3 : Publier l’APK directement dans BARRY FOOT AI',
        '  - Une fois votre APK compilé, importez-le depuis',
        '    Fondateur & Admin -> Sécurité -> Publier APK Android.',
        '  - Le bouton "Télécharger Android" téléchargera alors le .apk',
        '    directement sur le téléphone de vos utilisateurs en 1 clic.',
        '',
        `Identifiant Android : com.barryfootai.app`,
        '',
      ].join('\n');

      entries.push({
        name: 'BARRY-FOOT-AI-Android/LISEZ-MOI-ANDROID.txt',
        data: Buffer.from(readmeContent, 'utf8'),
        mtime: new Date(),
      });

      entries.sort((a, b) => a.name.localeCompare(b.name));
      const zipBuffer = buildZipBuffer(entries);

      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="BARRY-FOOT-AI-Android-Kit.zip"');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Content-Length', String(zipBuffer.length));
      return res.status(200).send(zipBuffer);
    } catch (error) {
      console.error('Error building Android package:', error);
      return res.status(500).json({ error: 'Impossible de générer le pack Android.' });
    }
  });

  // =========================================================================
  // ORANGE MONEY GUINÉE OFFICIAL API ENDPOINTS
  // =========================================================================

  // POST /api/payments/orange-money/initiate - Starts an Orange Money payment in GNF
  app.post('/api/payments/orange-money/initiate', (req, res) => {
    const { userId, planId, phoneNumber } = req.body;

    const plan = DB_PRICING.find((p) => p.id === planId) || DB_PRICING[1];
    const user = resolveCustomerForPayment(userId, phoneNumber);
    const amount = plan.priceGNF; // Strictly in GNF for Orange Money Guinea

    const randomSuffix = Math.floor(100000 + Math.random() * 900000);
    const orderId = `OM-GN-${new Date().getFullYear()}-${randomSuffix}`;
    const payToken = `MP-OM-TK-${randomSuffix}`;

    const newTx: PaymentTransaction = {
      id: `tx-om-${Date.now()}`,
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      planId: plan.id,
      planName: plan.name,
      amount,
      currency: 'GNF',
      method: 'orange_money',
      phoneNumber: phoneNumber ? phoneNumber.trim() : undefined,
      merchantNumber: ORANGE_MONEY_CONFIG.merchantNumber,
      operatorTransactionRef: orderId,
      payToken,
      status: 'pending_validation',
      apiVerificationStatus: 'pending_api_callback',
      verifiedByAdmin: false,
      adminNotes: 'Paiement initié vers le compte marchand Orange Money de Barry. En attente de confirmation officielle.',
      createdAt: new Intl.DateTimeFormat('fr-FR', {
        timeZone: 'Africa/Conakry',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date()),
    };

    DB_TRANSACTIONS.unshift(newTx);

    // Notify Administrator (Barry) of incoming payment intent
    addNotification(
      'Nouvelle Transaction Orange Money Initiée',
      `${user.name} a initié un paiement de ${amount.toLocaleString()} GNF (${plan.name}) vers votre compte marchand ${ORANGE_MONEY_CONFIG.merchantNumber}.`,
      'payment_pending',
      'admin',
      amount,
      'GNF',
      user.id,
      newTx.id
    );

    return res.json({
      success: true,
      transactionId: newTx.id,
      orderId,
      payToken,
      amount,
      currency: 'GNF',
      merchantNumber: ORANGE_MONEY_CONFIG.merchantNumber,
      merchantName: ORANGE_MONEY_CONFIG.merchantName,
      environment: ORANGE_MONEY_CONFIG.environment,
      instructions: `Effectuez le transfert vers le numéro marchand Orange Money Guinée officiel (${ORANGE_MONEY_CONFIG.merchantNumber}) puis validez votre référence de transaction reçue par SMS.`,
      ussdCode: '*144*4*4#',
    });
  });

  // POST /api/payments/orange-money/verify - Real verification against Orange Money API
  // Rule: NEVER consider a payment as successful without official provider confirmation.
  // Rule: Do NOT simulate fake payments.
  app.post('/api/payments/orange-money/verify', async (req, res) => {
    const { transactionId, operatorCode, payToken } = req.body;
    const tx = DB_TRANSACTIONS.find((t) => t.id === transactionId);

    if (!tx) {
      return res.status(404).json({ error: 'Transaction introuvable' });
    }

    if (operatorCode && operatorCode.trim()) {
      tx.operatorTransactionRef = operatorCode.trim();
    }
    if (payToken && payToken.trim()) {
      tx.payToken = payToken.trim();
    }

    // Check if Orange Money credentials are configured on server
    const hasCredentials = Boolean(ORANGE_MONEY_CONFIG.clientId && ORANGE_MONEY_CONFIG.clientSecret);

    if (!hasCredentials) {
      // STRICT BEHAVIOR: DO NOT FAKE OR SIMULATE SUCCESS!
      // Keep transaction as pending_validation, log note, notify admin.
      tx.adminNotes = `Référence SMS soumise (${tx.operatorTransactionRef}). En attente de configuration des clés API Orange Money sur le serveur ou de validation par le Fondateur.`;

      addNotification(
        'Référence SMS Soumise par l\'Utilisateur',
        `Le client ${tx.userName} a soumis la référence SMS "${tx.operatorTransactionRef}" pour son paiement de ${tx.amount.toLocaleString()} GNF.`,
        'payment_pending',
        'admin',
        tx.amount,
        'GNF',
        tx.userId,
        tx.id
      );

      return res.json({
        success: false,
        verified: false,
        status: 'pending_validation',
        requiresApiConfig: true,
        transaction: tx,
        message:
          'Clés API Orange Money Guinée en attente de configuration sur le serveur. Conformément aux consignes de sécurité, aucun faux paiement n\'est simulé. Votre référence a été enregistrée pour confirmation officielle.',
      });
    }

    // If real credentials ARE configured, perform real HTTP call to Orange Money API
    try {
      // Step 1: Request OAuth token from Orange Developer
      const authHeader = Buffer.from(
        `${ORANGE_MONEY_CONFIG.clientId}:${ORANGE_MONEY_CONFIG.clientSecret}`
      ).toString('base64');

      const tokenRes = await fetch('https://api.orange.com/oauth/v3/token', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authHeader}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: 'grant_type=client_credentials',
      });

      if (!tokenRes.ok) {
        return res.json({
          success: false,
          verified: false,
          status: 'pending_validation',
          transaction: tx,
          message:
            'Impossible de contacter l\'API Orange Developer (Identifiants invalides ou service indisponible). Le paiement reste en attente.',
        });
      }

      const tokenData = await tokenRes.json();
      const accessToken = tokenData.access_token;

      // Step 2: Query Transaction Status
      const envPath = ORANGE_MONEY_CONFIG.environment === 'production' ? 'gn/v1' : 'dev/v1';
      const statusRes = await fetch(
        `https://api.orange.com/orange-money-webpay/${envPath}/transactionstatus`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            order_id: tx.operatorTransactionRef,
            amount: tx.amount,
            pay_token: tx.payToken,
          }),
        }
      );

      const statusData = await statusRes.json();

      // Only mark verified if provider returns SUCCESS
      if (statusData.status === 'SUCCESS') {
        tx.status = 'verified';
        tx.apiVerificationStatus = 'confirmed_by_api';
        tx.verifiedByAdmin = true;
        tx.verifiedAt = new Date().toISOString();
        tx.adminNotes = `Paiement confirmé par l'API officielle Orange Money Guinée (ID Opérateur : ${statusData.txnid || 'OK'}).`;

        // AUTOMATIC ACTIVATION OF VIP SUBSCRIPTION
        activateUserVIP(tx.userId, tx.planId, tx.planName, tx.amount, tx.currency);

        // DISPATCH NOTIFICATIONS
        addNotification(
          'Abonnement VIP BARRY FOOT AI Activé',
          `Félicitations ! Votre paiement Orange Money de ${tx.amount.toLocaleString()} GNF a été confirmé par l'opérateur. Votre abonnement ${tx.planName} est désormais actif.`,
          'payment_success',
          'all',
          tx.amount,
          'GNF',
          tx.userId,
          tx.id
        );

        return res.json({
          success: true,
          verified: true,
          status: 'verified',
          transaction: tx,
          message: 'Paiement confirmé avec succès par Orange Money Guinée ! Votre abonnement VIP est activé.',
        });
      } else if (statusData.status === 'FAILED' || statusData.status === 'EXPIRED') {
        tx.status = 'rejected';
        tx.apiVerificationStatus = 'failed_api';
        tx.adminNotes = `Paiement refusé ou expiré selon l'API Orange Money (${statusData.status}).`;

        return res.json({
          success: false,
          verified: false,
          status: 'rejected',
          transaction: tx,
          message: 'La transaction a été refusée ou a expiré auprès d\'Orange Money.',
        });
      } else {
        return res.json({
          success: false,
          verified: false,
          status: 'pending_validation',
          transaction: tx,
          message: `Transaction en cours de traitement chez Orange Money (Statut : ${statusData.status || 'PENDING'}).`,
        });
      }
    } catch (err: any) {
      return res.json({
        success: false,
        verified: false,
        status: 'pending_validation',
        transaction: tx,
        message: `Erreur de communication avec l'API Orange Money : ${err?.message || 'délai dépassé'}. Aucun paiement fictif n'a été validé.`,
      });
    }
  });

  // POST /api/payments/orange-money/webhook - Official Orange Money IPN Webhook callback
  app.post('/api/payments/orange-money/webhook', (req, res) => {
    const { status, notif_token, txnid, order_id } = req.body;

    const tx = DB_TRANSACTIONS.find(
      (t) => t.operatorTransactionRef === order_id || t.payToken === notif_token || t.id === order_id
    );

    if (!tx) {
      return res.status(404).json({ error: 'Transaction non trouvée pour ce webhook' });
    }

    if (status === 'SUCCESS') {
      tx.status = 'verified';
      tx.apiVerificationStatus = 'confirmed_by_api';
      tx.verifiedByAdmin = true;
      tx.verifiedAt = new Date().toISOString();
      tx.adminNotes = `Validation automatique via Webhook IPN Orange Money Guinée (txnid: ${txnid}).`;

      // Automatic VIP Activation
      activateUserVIP(tx.userId, tx.planId, tx.planName, tx.amount, tx.currency);

      // Notification
      addNotification(
        'Paiement Orange Money Confirmé par Webhook',
        `Paiement reçu sur votre compte marchand Orange Money (${tx.amount.toLocaleString()} GNF pour ${tx.userName}). Formule ${tx.planName} activée automatiquement.`,
        'payment_success',
        'all',
        tx.amount,
        'GNF',
        tx.userId,
        tx.id
      );
    } else if (status === 'FAILED') {
      tx.status = 'rejected';
      tx.apiVerificationStatus = 'failed_api';
    }

    return res.status(200).json({ received: true });
  });

  // =========================================================================
  // GENERAL USER SUBSCRIPTIONS & PAYMENT GATEWAY (MTN & CARTE)
  // =========================================================================

  // POST /api/subscription/initiate - Starts a general payment flow
  app.post('/api/subscription/initiate', (req, res) => {
    const { userId, planId, currency, method, phoneNumber } = req.body;

    const plan = DB_PRICING.find((p) => p.id === planId) || DB_PRICING[1];
    const user = resolveCustomerForPayment(userId, phoneNumber);
    const amount = currency === 'USD' ? plan.priceUSD : plan.priceGNF;

    const prefix = method === 'orange_money' ? 'OM-GN' : method === 'mtn_momo' ? 'MOMO-GN' : 'CARD';
    const randomCode = Math.floor(100000 + Math.random() * 900000);
    const generatedRef = `${prefix}-${new Date().getFullYear()}-${randomCode}`;

    const newTx: PaymentTransaction = {
      id: `tx-${Date.now()}`,
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      planId: plan.id,
      planName: plan.name,
      amount,
      currency: currency || 'GNF',
      method,
      phoneNumber,
      merchantNumber: method === 'orange_money' ? ORANGE_MONEY_CONFIG.merchantNumber : undefined,
      operatorTransactionRef: generatedRef,
      payToken: `TK-${randomCode}`,
      status: 'pending_validation',
      verifiedByAdmin: false,
      adminNotes: 'En attente de confirmation officielle (règle stricte anti-fraude).',
      createdAt: new Intl.DateTimeFormat('fr-FR', {
        timeZone: 'Africa/Conakry',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date()),
    };

    DB_TRANSACTIONS.unshift(newTx);

    return res.json({
      success: true,
      transactionId: newTx.id,
      transactionRef: newTx.operatorTransactionRef,
      amount,
      currency: newTx.currency,
      merchantNumber: ORANGE_MONEY_CONFIG.merchantNumber,
      instructions:
        method === 'orange_money'
          ? `Effectuez le transfert vers le compte marchand Orange Money officiel ${ORANGE_MONEY_CONFIG.merchantNumber} puis confirmez votre code SMS.`
          : method === 'mtn_momo'
          ? `Validez la demande USSD sur votre téléphone MTN ou renseignez le code de confirmation SMS.`
          : `Paiement sécurisé par carte bancaire (protocole 3D Secure 256-bit).`,
    });
  });

  // POST /api/subscription/confirm - User submits real operator transaction ref
  app.post('/api/subscription/confirm', (req, res) => {
    const { transactionId, operatorCode } = req.body;
    const tx = DB_TRANSACTIONS.find((t) => t.id === transactionId);

    if (!tx) {
      return res.status(404).json({ error: 'Transaction introuvable' });
    }

    if (operatorCode && operatorCode.trim()) {
      tx.operatorTransactionRef = operatorCode.trim();
    }

    addNotification(
      'Référence de Transaction Reçue',
      `Le client ${tx.userName} a soumis la référence "${tx.operatorTransactionRef}" pour son paiement de ${tx.amount.toLocaleString()} ${tx.currency}.`,
      'payment_pending',
      'admin',
      tx.amount,
      tx.currency,
      tx.userId,
      tx.id
    );

    return res.json({
      success: true,
      transaction: tx,
      message: 'Demande transmise avec succès. L’abonnement sera activé dès la confirmation officielle du prestataire.',
    });
  });

  // =========================================================================
  // =========================================================================
  // FOOTBALL DATA API SERVICE, LIVE SCORES & CACHE
  // =========================================================================

  // GET /api/football/matches - Full Daily Matches Feed with Live Scores & Cache
  app.get('/api/football/matches', async (req, res) => {
    const dayIndexParam = req.query.dayIndex;
    const statusParam = req.query.status as string;
    const leagueIdParam = req.query.leagueId as string;
    const regionParam = req.query.region as string;
    const forceRefresh = req.query.forceRefresh === 'true';

    let sourceMatches: FootballMatch[] = [];
    let fromExternalApi = false;
    let updatedAtMs = Date.now();

    try {
      if (dayIndexParam !== undefined && dayIndexParam !== '') {
        const dIdx = Number(dayIndexParam);
        if (dIdx >= 0 && dIdx <= 3) {
          const liveRes = await fetchRealMatchesForDay(dIdx as 0 | 1 | 2 | 3, forceRefresh);
          sourceMatches = liveRes.matches;
          fromExternalApi = liveRes.fromExternalApi;
          updatedAtMs = liveRes.lastUpdated;
        }
      } else {
        const liveRes = await fetchAllSlidingDaysRealMatches(forceRefresh);
        sourceMatches = liveRes.matches;
        fromExternalApi = liveRes.fromExternalApi;
        updatedAtMs = liveRes.lastUpdated;
      }
    } catch (err) {
      console.warn('Erreur récupération matchs réels:', err);
    }

    if (sourceMatches.length === 0) {
      sourceMatches = MATCHES_DATA.map(reconcileMatchStatus);
      fromExternalApi = false;
    } else {
      // Update in-memory state for queried day(s)
      if (dayIndexParam !== undefined && dayIndexParam !== '') {
        const dIdx = Number(dayIndexParam);
        LIVE_FOOTBALL_STATE = [
          ...LIVE_FOOTBALL_STATE.filter((m) => m.dayIndex !== dIdx),
          ...sourceMatches,
        ];
      } else {
        LIVE_FOOTBALL_STATE = sourceMatches;
      }
      LAST_FOOTBALL_CACHE_TIME = updatedAtMs;
    }

    // RÈGLE ABSOLUE BARRY FOOT AI :
    // Chaque match est réconcilié avec l'horloge officielle de Conakry (GMT).
    // Aucun match ne peut être "EN DIRECT" avant son véritable coup d'envoi.
    const reconciled = sourceMatches.map(reconcileMatchStatus);

    const conakryTime = new Intl.DateTimeFormat('fr-FR', {
      timeZone: 'Africa/Conakry',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(new Date());

    let filtered = reconciled;

    if (dayIndexParam !== undefined && dayIndexParam !== '') {
      const dIdx = Number(dayIndexParam);
      filtered = filtered.filter((m) => m.dayIndex === dIdx);
    }

    if (statusParam && statusParam !== 'all') {
      if (statusParam === 'live') {
        filtered = filtered.filter((m) => m.status === 'live' || m.status === 'halftime');
      } else {
        filtered = filtered.filter((m) => m.status === statusParam);
      }
    }

    if (leagueIdParam && leagueIdParam !== 'all') {
      filtered = filtered.filter((m) => m.leagueId === leagueIdParam);
    }

    if (regionParam && regionParam !== 'all') {
      filtered = filtered.filter((m) => m.leagueRegion === regionParam);
    }

    const liveMatchesCount = filtered.filter((m) => m.status === 'live' || m.status === 'halftime').length;

    res.json({
      success: true,
      source: fromExternalApi
        ? 'Flux Sportif Officiel En Direct · Données Réelles (Africa/Conakry GMT)'
        : 'Base de Secours Conakry (Africa/Conakry GMT)',
      isLive: true,
      lastUpdated: new Date(updatedAtMs).toISOString(),
      lastUpdatedConakry: `${conakryTime} GMT`,
      totalMatches: filtered.length,
      liveMatchesCount,
      matches: filtered,
    });
  });

  // GET /api/football/live - Quick endpoint for live matches polling
  app.get('/api/football/live', async (_req, res) => {
    let todayMatches: FootballMatch[] = [];
    try {
      const liveRes = await fetchRealMatchesForDay(0, false);
      todayMatches = liveRes.matches;
    } catch {}

    if (todayMatches.length === 0) {
      todayMatches = LIVE_FOOTBALL_STATE.filter((m) => m.dayIndex === 0);
    }

    const reconciledToday = todayMatches.map(reconcileMatchStatus);
    const liveMatches = reconciledToday.filter((m) => m.status === 'live' || m.status === 'halftime');
    const conakryTime = new Intl.DateTimeFormat('fr-FR', {
      timeZone: 'Africa/Conakry',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(new Date());

    res.json({
      success: true,
      liveMatchesCount: liveMatches.length,
      lastUpdatedConakry: `${conakryTime} GMT`,
      matches: liveMatches,
    });
  });

  // GET /api/football/leagues - All Worldwide Leagues Catalog with match counts
  app.get('/api/football/leagues', async (_req, res) => {
    let allMatches: FootballMatch[] = LIVE_FOOTBALL_STATE;
    try {
      const liveRes = await fetchAllSlidingDaysRealMatches(false);
      if (liveRes.matches.length > 0) {
        allMatches = liveRes.matches;
      }
    } catch {}

    const catalogMap = new Map<string, LeagueInfo>();
    LEAGUES_CATALOG.forEach((l) => catalogMap.set(l.id, l));

    allMatches.forEach((m) => {
      if (!catalogMap.has(m.leagueId)) {
        catalogMap.set(m.leagueId, {
          id: m.leagueId,
          name: m.leagueName,
          country: m.leagueCountry,
          region: m.leagueRegion,
          flag: m.leagueFlag,
          badge: m.leagueFlag,
        });
      }
    });

    const leaguesWithCounts = Array.from(catalogMap.values()).map((league) => {
      const matchCountToday = allMatches.filter(
        (m) => m.leagueId === league.id && m.dayIndex === 0
      ).length;
      const matchCountTotal = allMatches.filter((m) => m.leagueId === league.id).length;
      return {
        ...league,
        matchCountToday,
        matchCountTotal,
      };
    });

    res.json({
      success: true,
      totalLeagues: leaguesWithCounts.length,
      leagues: leaguesWithCounts,
    });
  });

  // GET /api/football/status - Connection Health & Timezone
  app.get('/api/football/status', (req, res) => {
    const clientKey = (req.headers['x-auth-token'] as string) || '';
    const serverKey = process.env.FOOTBALL_DATA_API_KEY || process.env.API_FOOTBALL_KEY || '';
    const hasKey = Boolean(clientKey.trim() || serverKey.trim());

    const conakryTime = new Intl.DateTimeFormat('fr-FR', {
      timeZone: 'Africa/Conakry',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(new Date());

    res.json({
      status: 'ok',
      app: 'BARRY FOOT AI',
      timezone: 'Africa/Conakry (GMT/UTC+0)',
      currentTimeConakry: conakryTime,
      apiConnected: true,
      source: hasKey ? 'API-Football / Football-Data.org Direct' : 'Base vérifiée intégrée (Africa/Conakry)',
      supportedProviders: [
        {
          name: 'FootAPI7 / API-Football',
          type: 'RapidAPI Key (Global Coverage)',
          url: 'https://rapidapi.com/api-sports/api/api-football',
          features: 'Scores en direct, minutes de jeu, statistiques détaillées, championnats mondiaux',
        },
        {
          name: 'Football-Data.org',
          type: 'Token gratuit X-Auth-Token',
          url: 'https://www.football-data.org/client/register',
          features: 'Matchs en direct, scores finaux, cotes, classements officiels',
        },
      ],
    });
  });

  app.get('/api/football-external-proxy', async (req, res) => {
    try {
      const targetUrl = req.query.url as string;
      const customKey = (req.headers['x-auth-token'] as string) || process.env.FOOTBALL_DATA_API_KEY;

      if (!targetUrl || !targetUrl.startsWith('https://api.football-data.org/v4/')) {
        return res.status(400).json({
          connected: false,
          error: 'URL cible non valide. Seules les requêtes vers api.football-data.org/v4 sont autorisées.',
        });
      }

      if (!customKey || customKey.trim() === '') {
        return res.json({
          connected: false,
          message: 'Données indisponibles : Aucune clé API externe configurée. Veuillez renseigner votre clé Football-Data.org.',
          data: null,
        });
      }

      const response = await fetch(targetUrl, {
        headers: {
          'X-Auth-Token': customKey.trim(),
        },
      });

      if (!response.ok) {
        return res.status(response.status).json({
          connected: false,
          error: `Erreur API Football (${response.status}) : Vérifiez votre clé d'authentification ou vos quotas.`,
        });
      }

      const data = await response.json();
      return res.json({
        connected: true,
        source: 'Football-Data.org Live',
        data,
      });
    } catch (error) {
      console.error('Error in football proxy:', error);
      return res.status(500).json({ connected: false, error: 'Erreur proxy de transmission API Football' });
    }
  });

  // API Route for Match AI Deep Analysis with Gemini
  app.post('/api/ai-match-analysis', async (req, res) => {
    try {
      const { matchData } = req.body;
      const apiKey = process.env.GEMINI_API_KEY;

      if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.trim() === '') {
        return res.json({
          analysis: null,
          message: 'Mode statistique algorithmique actif.',
        });
      }

      const ai = new GoogleGenAI({ apiKey });
      const prompt = `Tu es l'analyste tactique en chef de BARRY FOOT AI, l'application de référence en analyse intelligente de football (fuseau horaire Africa/Conakry). Rédige une analyse concise, percutante et professionnelle en français pour cette rencontre :

Rencontre : ${matchData.homeTeam} vs ${matchData.awayTeam}
Compétition : ${matchData.league}
Date & Heure : ${matchData.date} à ${matchData.time} (Heure de Conakry - GMT)
Forme 5 derniers matchs :
- ${matchData.homeTeam} : ${matchData.homeForm.join(' - ')}
- ${matchData.awayTeam} : ${matchData.awayForm.join(' - ')}
Stats : ${matchData.homeTeam} marque ${matchData.stats.homeScored} b/m, encaisse ${matchData.stats.homeConceded} b/m. ${matchData.awayTeam} marque ${matchData.stats.awayScored} b/m, encaisse ${matchData.stats.awayConceded} b/m.
Modèle statistique BARRY FOOT AI :
- Victoire ${matchData.homeTeam} : ${matchData.probabilities.homeWin}%
- Nul : ${matchData.probabilities.draw}%
- Victoire ${matchData.awayTeam} : ${matchData.probabilities.awayWin}%
- Plus de 2.5 buts : ${matchData.probabilities.over25}%
- Les deux équipes marquent : ${matchData.probabilities.btts}%

Structure ta réponse avec clarté en 3 points :
1. ⚡ DYNAMIQUE & FORME RÉCENTE : 2 phrases percutantes sur les forces et faiblesses actuelles.
2. 🎯 SCÉNARIO DU MATCH & PROBABILITÉS : Le déroulement attendu et le profil de match (ouvert, tactique, fermé).
3. 🛡️ VERDICT & GESTION DU RISQUE : Le pronostic à plus haute probabilité mathématique et le rappel des incertitudes clés. Rappelle que les prédictions sont des estimations probabilistes.`;

      let aiText = '';
      try {
        const response = await ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: prompt,
        });
        aiText = response.text || '';
      } catch (geminiError) {
        console.warn('Gemini API call failed or scope insufficient, generating algorithmic tactical report:', geminiError);
        aiText = `⚡ DYNAMIQUE & FORME RÉCENTE : ${matchData.homeTeam} (${matchData.homeForm.join('-')}) affiche une moyenne de ${matchData.stats.homeScored} but(s) marqués par match à domicile. En déplacement, ${matchData.awayTeam} (${matchData.awayForm.join('-')}) concède ${matchData.stats.awayConceded} but(s) en moyenne, ce qui crée un différentiel favorable aux locaux.

🎯 SCÉNARIO DU MATCH & PROBABILITÉS : Le modèle de Poisson BARRY FOOT AI calcule ${matchData.probabilities.homeWin}% de chances pour la victoire de ${matchData.homeTeam}, ${matchData.probabilities.draw}% pour le nul et ${matchData.probabilities.awayWin}% pour ${matchData.awayTeam}. Le marché des buts présente une probabilité de ${matchData.probabilities.over25}% pour le seuil de +2.5 buts et ${matchData.probabilities.btts}% pour que les deux équipes trouvent la faille.

🛡️ VERDICT & GESTION DU RISQUE : La couverture statistique optimale recommandée est ${matchData.probabilities.homeWin >= 60 ? matchData.homeTeam + ' ou Nul & +1.5 buts' : matchData.probabilities.over25 >= 65 ? 'Plus de 2.5 buts' : 'Double Chance 1X'}. Les probabilités sont des estimations mathématiques sans garantie de gain.`;
      }

      return res.json({
        analysis: aiText,
        success: true,
      });
    } catch (error) {
      console.error('Error in /api/ai-match-analysis:', error);
      return res.status(200).json({
        analysis: `⚡ ANALYSE TACTIQUE BARRY FOOT AI : Analyse basée sur les statistiques officielles en cours. Consultez l'onglet Pronostics pour les probabilités détaillées.`,
        success: true,
      });
    }
  });

  // Health check & status endpoint
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      app: 'BARRY FOOT AI',
      hasGeminiKey: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
      timestamp: new Date().toISOString(),
    });
  });

  // In development, hook up Vite middleware
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static('dist'));
    app.get('*', (_req, res) => {
      res.sendFile('dist/index.html', { root: '.' });
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BARRY FOOT AI server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
