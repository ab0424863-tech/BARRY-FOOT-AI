import React, { useState, useEffect } from 'react';
import {
  X,
  CheckCircle2,
  ShieldCheck,
  CreditCard,
  Smartphone,
  Sparkles,
  Lock,
  ArrowRight,
  AlertTriangle,
  Clock,
  Check,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Currency, PlanDurationId, PaymentMethod, SubscriptionPlan } from '../types/auth';
import { DEFAULT_SUBSCRIPTION_PLANS, formatPrice } from '../data/subscriptionPlans';

interface SubscriptionModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SubscriptionModal: React.FC<SubscriptionModalProps> = ({ isOpen, onClose }) => {
  const { user, refreshUserProfile } = useAuth();

  const [plans, setPlans] = useState<SubscriptionPlan[]>(DEFAULT_SUBSCRIPTION_PLANS);
  const [selectedPlanId, setSelectedPlanId] = useState<PlanDurationId>('monthly');
  const [selectedCurrency, setSelectedCurrency] = useState<Currency>('GNF');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('orange_money');

  // Form Fields
  const [phoneNumber, setPhoneNumber] = useState('');
  const [operatorCode, setOperatorCode] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvc, setCardCvc] = useState('');

  // Flow State
  const [step, setStep] = useState<'select' | 'payment' | 'confirmation'>('select');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeTransactionId, setActiveTransactionId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setStep('select');
      setErrorMessage(null);
      fetch('/api/admin/pricing')
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (Array.isArray(data) && data.length > 0) {
            setPlans(data);
          }
        })
        .catch(() => {});
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const currentPlan = plans.find((p) => p.id === selectedPlanId) || plans[1] || plans[0];
  const priceDisplay = formatPrice(
    selectedCurrency === 'USD' ? currentPlan.priceUSD : currentPlan.priceGNF,
    selectedCurrency
  );

  const handleInitiatePayment = async () => {
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/subscription/initiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user?.id || 'usr-guest',
          planId: selectedPlanId,
          currency: selectedCurrency,
          method: paymentMethod,
          phoneNumber: phoneNumber.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setActiveTransactionId(data.transactionId);
        setStep('payment');
      } else {
        setErrorMessage(data.error || 'Erreur lors de l’initialisation du paiement');
      }
    } catch {
      setErrorMessage('Erreur réseau. Veuillez réessayer.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmPayment = async () => {
    if ((paymentMethod === 'orange_money' || paymentMethod === 'mtn_momo') && !operatorCode.trim()) {
      setErrorMessage('Veuillez saisir le code ou la référence de transaction SMS reçu de votre opérateur.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/subscription/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transactionId: activeTransactionId,
          operatorCode: operatorCode.trim() || 'CARD-OK-3DS',
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setStep('confirmation');
        refreshUserProfile();
      } else {
        setErrorMessage(data.error || 'Erreur lors de la confirmation.');
      }
    } catch {
      setErrorMessage('Erreur réseau. Veuillez réessayer.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-3 sm:p-5">
      <div className="w-full max-w-xl bg-[#0F141F] border border-emerald-500/40 rounded-3xl shadow-2xl text-slate-100 flex flex-col max-h-[92vh] overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* HEADER */}
        <div className="px-5 py-4 border-b border-slate-800 bg-[#121721] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-emerald-500/10 border border-emerald-500/40 flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-extrabold text-base text-white">Abonnement BARRY FOOT AI VIP</h3>
                <span className="text-[10px] font-bold text-emerald-400 bg-emerald-950 px-2 py-0.5 rounded border border-emerald-800">
                  Sécurisé
                </span>
              </div>
              <p className="text-xs text-slate-400">Accès illimité aux 5 coupons quotidiens et analyses IA</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-white transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* BODY */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* STEP 1: SELECT PLAN & CURRENCY */}
          {step === 'select' && (
            <div className="space-y-4">
              {/* Currency Selector (GNF vs USD) */}
              <div className="flex items-center justify-between bg-slate-900/90 p-2.5 rounded-2xl border border-slate-800">
                <span className="text-xs font-semibold text-slate-300">Devise de paiement :</span>
                <div className="flex bg-[#0B0E14] p-1 rounded-xl border border-slate-800 gap-1 text-xs font-bold">
                  <button
                    onClick={() => setSelectedCurrency('GNF')}
                    className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                      selectedCurrency === 'GNF'
                        ? 'bg-emerald-500 text-black shadow-sm'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    🇬🇳 Franc Guinéen (GNF)
                  </button>
                  <button
                    onClick={() => setSelectedCurrency('USD')}
                    className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                      selectedCurrency === 'USD'
                        ? 'bg-emerald-500 text-black shadow-sm'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    💵 Dollar ($ USD)
                  </button>
                </div>
              </div>

              {/* Plans Cards */}
              <div className="space-y-2.5">
                {plans.map((plan) => {
                  const isSelected = selectedPlanId === plan.id;
                  const price = formatPrice(
                    selectedCurrency === 'USD' ? plan.priceUSD : plan.priceGNF,
                    selectedCurrency
                  );

                  return (
                    <div
                      key={plan.id}
                      onClick={() => setSelectedPlanId(plan.id)}
                      className={`p-4 rounded-2xl border transition-all cursor-pointer relative ${
                        isSelected
                          ? 'bg-emerald-950/20 border-emerald-500 shadow-md shadow-emerald-500/10'
                          : 'bg-[#121721] border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      {plan.badge && (
                        <span className="absolute -top-2.5 right-4 bg-emerald-500 text-black font-extrabold text-[9px] px-2 py-0.5 rounded-full shadow-sm">
                          {plan.badge}
                        </span>
                      )}

                      <div className="flex items-center justify-between">
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="font-extrabold text-sm text-white">{plan.name}</h4>
                            <span className="text-[10px] text-slate-400 font-mono">({plan.durationLabel})</span>
                          </div>
                          <div className="mt-1 text-xs text-slate-300">
                            {plan.features.slice(0, 2).map((feat, idx) => (
                              <div key={idx} className="flex items-center gap-1.5 text-[11px] text-slate-400">
                                <span className="text-emerald-400">✓</span>
                                <span>{feat}</span>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <span className="text-base font-black font-mono text-emerald-400 block">{price}</span>
                          <span className="text-[10px] text-slate-400">
                            {plan.days === 7 ? '7 jours' : plan.days === 30 ? '30 jours' : '1 an'}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Payment Method Selector */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-white block">Moyen de paiement sécurisé :</label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('orange_money')}
                    className={`p-3 rounded-xl border text-center transition cursor-pointer flex flex-col items-center justify-center gap-1 ${
                      paymentMethod === 'orange_money'
                        ? 'bg-amber-950/30 border-amber-500 text-amber-300'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    <Smartphone className="w-5 h-5 text-amber-400" />
                    <span className="text-xs font-bold leading-tight">Orange Money</span>
                    <span className="text-[9px] text-slate-500 font-mono">Guinée</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('mtn_momo')}
                    className={`p-3 rounded-xl border text-center transition cursor-pointer flex flex-col items-center justify-center gap-1 ${
                      paymentMethod === 'mtn_momo'
                        ? 'bg-yellow-950/30 border-yellow-500 text-yellow-300'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    <Smartphone className="w-5 h-5 text-yellow-400" />
                    <span className="text-xs font-bold leading-tight">MTN MoMo</span>
                    <span className="text-[9px] text-slate-500 font-mono">Mobile Money</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('card')}
                    className={`p-3 rounded-xl border text-center transition cursor-pointer flex flex-col items-center justify-center gap-1 ${
                      paymentMethod === 'card'
                        ? 'bg-emerald-950/30 border-emerald-500 text-emerald-300'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    <CreditCard className="w-5 h-5 text-emerald-400" />
                    <span className="text-xs font-bold leading-tight">Carte Bancaire</span>
                    <span className="text-[9px] text-slate-500 font-mono">Visa / Mastercard</span>
                  </button>
                </div>
              </div>

              {/* Phone Input if Mobile Money */}
              {(paymentMethod === 'orange_money' || paymentMethod === 'mtn_momo') && (
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300 block">
                    Numéro de téléphone {paymentMethod === 'orange_money' ? 'Orange Money' : 'MTN'} :
                  </label>
                  <input
                    type="tel"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="Ex: +224 620 00 00 00"
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 font-mono focus:outline-none focus:border-emerald-500"
                  />
                </div>
              )}

              {/* Submit CTA */}
              <button
                onClick={handleInitiatePayment}
                disabled={isSubmitting}
                className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-sm transition shadow-lg shadow-emerald-500/20 cursor-pointer flex items-center justify-center gap-2"
              >
                <span>Continuer vers le paiement ({priceDisplay})</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* STEP 2: PAYMENT VERIFICATION FORM */}
          {step === 'payment' && (
            <div className="space-y-4 text-xs">
              {/* Instructions banner */}
              <div className="bg-slate-900/90 p-4 rounded-2xl border border-slate-800 space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                  <span className="font-bold text-white text-sm">Instructions de Paiement Sécurisé</span>
                  <span className="text-emerald-400 font-mono font-bold">{priceDisplay}</span>
                </div>

                {paymentMethod === 'orange_money' && (
                  <div className="space-y-2 text-slate-300">
                    <p className="leading-relaxed">
                      1. Composez le <strong className="text-white font-mono">*144#</strong> ou ouvrez l'application <strong>Orange Money</strong> sur votre téléphone.
                    </p>
                    <p className="leading-relaxed">
                      2. Effectuez le paiement de <strong className="text-emerald-400">{priceDisplay}</strong> vers le compte marchand agréé BARRY FOOT AI.
                    </p>
                    <p className="leading-relaxed">
                      3. Dès réception du SMS de confirmation Orange Money, renseignez la <strong>référence de transaction officielle</strong> ci-dessous.
                    </p>
                  </div>
                )}

                {paymentMethod === 'mtn_momo' && (
                  <div className="space-y-2 text-slate-300">
                    <p className="leading-relaxed">
                      1. Composez le <strong className="text-white font-mono">*440#</strong> ou validez l'invite USSD sur votre téléphone MTN.
                    </p>
                    <p className="leading-relaxed">
                      2. Confirmez le transfert de <strong className="text-yellow-400">{priceDisplay}</strong> avec votre code secret MoMo.
                    </p>
                    <p className="leading-relaxed">
                      3. Copiez la <strong>référence de transaction SMS</strong> reçue de MTN MoMo ci-dessous.
                    </p>
                  </div>
                )}

                {paymentMethod === 'card' && (
                  <div className="space-y-2.5">
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-1">Numéro de carte :</label>
                      <input
                        type="text"
                        value={cardNumber}
                        onChange={(e) => setCardNumber(e.target.value)}
                        placeholder="4532 •••• •••• ••••"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] text-slate-400 block mb-1">Expiration :</label>
                        <input
                          type="text"
                          value={cardExpiry}
                          onChange={(e) => setCardExpiry(e.target.value)}
                          placeholder="MM/AA"
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-400 block mb-1">CVC :</label>
                        <input
                          type="password"
                          maxLength={4}
                          value={cardCvc}
                          onChange={(e) => setCardCvc(e.target.value)}
                          placeholder="•••"
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Strict safety rule notice */}
              <div className="bg-amber-950/30 border border-amber-600/40 p-3 rounded-xl flex items-start gap-2.5 text-amber-200 text-xs">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <span className="font-bold text-amber-300">Règle de Sécurité Anti-Fraude :</span>
                  <p className="text-[11px] leading-relaxed text-amber-200/90">
                    <strong>Ne transmettez jamais de simple capture d’écran.</strong> L'activation se fait exclusivement par vérification
                    sécurisée de l'identifiant officiel SMS de la transaction auprès de l'opérateur telecom ou bancaire.
                  </p>
                </div>
              </div>

              {/* Operator code input */}
              {(paymentMethod === 'orange_money' || paymentMethod === 'mtn_momo') && (
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-white block">
                    Code / Référence de transaction SMS reçu :
                  </label>
                  <input
                    type="text"
                    value={operatorCode}
                    onChange={(e) => setOperatorCode(e.target.value)}
                    placeholder="Ex: OM-GN-2026... ou ID reçu par SMS"
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 font-mono focus:outline-none focus:border-emerald-500"
                  />
                </div>
              )}

              {errorMessage && (
                <div className="p-2.5 rounded-xl bg-rose-950/60 border border-rose-800 text-rose-300 text-xs">
                  {errorMessage}
                </div>
              )}

              <div className="flex items-center gap-2 pt-2">
                <button
                  onClick={() => setStep('select')}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-400 hover:text-white bg-slate-900 border border-slate-800 cursor-pointer"
                >
                  Retour
                </button>
                <button
                  onClick={handleConfirmPayment}
                  disabled={isSubmitting}
                  className="flex-1 py-2.5 rounded-xl text-xs font-extrabold bg-emerald-500 hover:bg-emerald-400 text-black transition shadow-md cursor-pointer flex items-center justify-center gap-2"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>{isSubmitting ? 'Vérification...' : 'Confirmer et Valider'}</span>
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: CONFIRMATION SUCCESS */}
          {step === 'confirmation' && (
            <div className="py-6 text-center space-y-4">
              <div className="w-14 h-14 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center mx-auto text-emerald-400">
                <CheckCircle2 className="w-8 h-8" />
              </div>

              <div className="space-y-1">
                <h4 className="text-lg font-black text-white">Demande Transmise avec Succès !</h4>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  Votre référence de paiement a été enregistrée. Notre système sécurisé procède à la vérification auprès de l’opérateur.
                </p>
              </div>

              <div className="bg-slate-900/80 p-3 rounded-xl border border-slate-800 max-w-xs mx-auto text-left text-xs space-y-1 font-mono">
                <div className="flex justify-between text-slate-400">
                  <span>Formule :</span>
                  <span className="text-white font-bold">{currentPlan.name}</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Montant :</span>
                  <span className="text-emerald-400 font-bold">{priceDisplay}</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Statut :</span>
                  <span className="text-amber-400 font-bold">En vérification opérateur</span>
                </div>
              </div>

              <button
                onClick={onClose}
                className="px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-xs transition cursor-pointer shadow-md"
              >
                Accéder à l'application
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
