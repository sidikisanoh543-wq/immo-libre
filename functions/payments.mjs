// Point d'extension pour les fournisseurs de paiement.
// Aucun fournisseur n'est implémenté : aucune transaction n'est traitée, simulée ou confirmée par l'application.
// Pour intégrer Orange Money ou une carte, enregistrer ici un fournisseur qui expose startCheckout() et
// vérifier la signature des notifications du fournisseur avant de passer un abonnement à 'active'.
import { AppError } from './http.mjs';

const PROVIDERS = new Map();

export function registerPaymentProvider(id, provider) {
  PROVIDERS.set(id, provider);
}

export function getPaymentProvider(id) {
  return PROVIDERS.get(id) ?? null;
}

export async function startCheckout(id, order) {
  const provider = getPaymentProvider(id);
  if (!provider) throw new AppError('payment_provider_unavailable', 503);
  return provider.startCheckout(order);
}
