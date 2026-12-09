// Catalogue des formules d'abonnement. Les montants sont en francs guinéens (GNF) par mois.
// Aucun quota ni service inclus n'est inventé ici : ils seront définis avant l'activation des paiements.
export const PLANS = [
  {
    id: 'gratuit',
    name: 'Locataire',
    audience: 'locataire',
    priceGnf: 0,
    period: 'month',
    summary: 'Recherche de logements et demandes de visite.',
  },
  {
    id: 'classique',
    name: 'Propriétaire classique',
    audience: 'proprietaire',
    priceGnf: 0,
    period: 'month',
    note: 'Offre de lancement',
    summary: 'Publication et gestion de logements pour un propriétaire.',
  },
  {
    id: 'premium',
    name: 'Propriétaire Premium',
    audience: 'proprietaire',
    priceGnf: 50000,
    period: 'month',
    summary: 'Formule supérieure pour un propriétaire.',
  },
  {
    id: 'agence',
    name: 'Agence',
    audience: 'agence',
    priceGnf: 100000,
    period: 'month',
    summary: 'Gestion de plusieurs logements et des demandes clients pour une agence.',
  },
];

// Fournisseurs envisagés. Aucun n'est encore intégré : aucun paiement n'est traité.
export const PAYMENT_PROVIDERS = [
  { id: 'orange_money', name: 'Orange Money' },
  { id: 'carte', name: 'Carte bancaire' },
];

export const SUBSCRIPTION_STATUSES = ['pending_payment', 'active', 'expired', 'cancelled'];

export function planById(id) {
  return PLANS.find((plan) => plan.id === id) ?? null;
}

export function plansForRole(role) {
  if (role === 'agence') return PLANS.filter((plan) => plan.audience === 'agence');
  if (role === 'proprietaire') return PLANS.filter((plan) => plan.audience === 'proprietaire');
  return [];
}

export function isPaymentProvider(id) {
  return PAYMENT_PROVIDERS.some((provider) => provider.id === id);
}
