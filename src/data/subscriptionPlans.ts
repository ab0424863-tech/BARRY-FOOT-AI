import { SubscriptionPlan, Currency } from '../types/auth';

export const DEFAULT_SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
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

export function formatPrice(amount: number, currency: Currency): string {
  if (currency === 'GNF') {
    return `${amount.toLocaleString('fr-FR')} GNF`;
  }
  return `$${amount.toFixed(2)} USD`;
}
