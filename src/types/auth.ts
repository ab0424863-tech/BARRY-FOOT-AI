/**
 * Types for BARRY FOOT AI Authentication, Founder & Admin Management, and Subscriptions.
 */

export type UserRole = 'founder' | 'admin' | 'premium' | 'free';
export type Currency = 'GNF' | 'USD';
export type PlanDurationId = 'weekly' | 'monthly' | 'annual';
export type PaymentMethod = 'orange_money' | 'mtn_momo' | 'card';
export type TransactionStatus = 'verified' | 'pending_validation' | 'rejected' | 'initiated' | 'refunded';

export interface UserSubscription {
  status: 'active' | 'expired' | 'none' | 'lifetime';
  plan: PlanDurationId | 'lifetime_founder';
  planName: string;
  startDate: string;
  endDate: string;
  daysRemaining: number;
  currency: Currency;
  pricePaid: number;
  autoRenew: boolean;
}
export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  isFounder: boolean;
  subscription: UserSubscription;
  isActive: boolean;
  createdAt: string;
  lastLogin: string;
}
export interface SubscriptionPlan {
  id: PlanDurationId;
  name: string;
  durationLabel: string;
  days: number;
  priceGNF: number;
  priceUSD: number;
  badge?: string;
  isPopular?: boolean;
  features: string[];
}
export interface PaymentTransaction {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  planId: PlanDurationId;
  planName: string;
  amount: number;
  currency: Currency;
  method: PaymentMethod;
  phoneNumber?: string;
  merchantNumber?: string;
  operatorTransactionRef: string;
  payToken?: string;
  paymentUrl?: string;
  status: TransactionStatus;
  verifiedByAdmin: boolean;
  apiVerificationStatus?: 'confirmed_by_api' | 'pending_api_callback' | 'failed_api' | 'manual_audit';
  adminNotes?: string;
  refundReason?: string;
  refundedAt?: string;
  refundedBy?: string;
  createdAt: string;
  verifiedAt?: string;
}
export interface OrangeMoneyGatewayConfig {
  merchantNumber: string;
  merchantName: string;
  environment: 'sandbox' | 'production';
  isApiConfigured: boolean;
  webhookUrl: string;
  clientIdMasked?: string;
}
export interface AdminStats {
  totalUsers: number;
  activeSubscribers: number;
  revenueGNF: number;
  dailyRevenueGNF: number;
  weeklyRevenueGNF: number;
  monthlyRevenueGNF: number;
  revenueUSD: number;
  totalRefundedGNF: number;
  refundedCount: number;
  conversionRate: number;
  pendingVerifications: number;
  couponsViewedToday: number;
  orangeMoneyConfig: OrangeMoneyGatewayConfig;
}
export interface PaymentNotification {
  id: string;
  title: string;
  message: string;
  type: 'payment_success' | 'payment_pending' | 'refund' | 'admin_alert';
  amount?: number;
  currency?: Currency;
  target: 'user' | 'admin' | 'all';
  userId?: string;
  transactionId?: string;
  createdAt: string;
  read: boolean;
}
