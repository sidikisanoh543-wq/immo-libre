/* Tarifs et abonnements. */
window.IMMO = window.IMMO || {};
window.IMMO.views = window.IMMO.views || {};

(function (IMMO) {
  'use strict';

  const escape = IMMO.escape;
  const components = IMMO.components;

  IMMO.views.tarifs = {
    title: 'Tarifs et abonnements — IMMO LIBRE',

    async render() {
      const reference = IMMO.state.reference || { plans: [], providers: [] };
      const plans = reference.plans || [];
      const providers = reference.providers || [];

      const action = IMMO.isOwner()
        ? '<a class="button" href="#/espace?onglet=abonnement">Choisir ma formule</a>'
        : '<a class="button" href="#/inscription">Créer un compte</a>';

      return `
        <div class="container">
          <h1>Tarifs et abonnements</h1>
          <p class="muted">La recherche et les demandes de visite sont gratuites pour les locataire·rices. Les propriétaires et les agences s'abonnent pour publier et gérer leurs logements : la formule Propriétaire classique est gratuite pendant l'offre de lancement.</p>

          <div class="plan-grid">
            ${plans.map((plan) => components.planCard(plan, {
              highlight: plan.id === 'premium',
              action: `<p class="small muted">Pour : ${escape(IMMO.roleLabel(plan.audience).toLowerCase())}</p>`,
            })).join('')}
          </div>

          <section class="panel" style="margin-top: var(--gap-lg);">
            <h2>Paiements</h2>
            <p>Moyens de paiement prévus : ${escape(providers.map((provider) => provider.name).join(' et ')) || 'aucun pour le moment'}.</p>
            <p class="form-note">
              Aucun paiement n'est traité ni simulé sur ce site pour l'instant. Le choix d'une formule est enregistré
              comme une intention ; l'encaissement sera activé après l'intégration des fournisseurs de paiement.
            </p>
            <div class="button-row">${action}</div>
          </section>
        </div>`;
    },
  };
})(window.IMMO);
