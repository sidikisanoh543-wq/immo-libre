/* Vue d'accueil : recherche rapide, dernières annonces vérifiées, principe et tarifs. */
window.IMMO = window.IMMO || {};
window.IMMO.views = window.IMMO.views || {};

(function (IMMO) {
  'use strict';

  const escape = IMMO.escape;
  const components = IMMO.components;

  IMMO.views.accueil = {
    title: 'IMMO LIBRE — Location de logements partout en Guinée',

    async render() {
      const state = IMMO.state;
      let listings = [];
      let failed = false;

      try {
        const result = state.online
          ? await IMMO.api.search({ pageSize: 6 })
          : IMMO.offlineSearch({ pageSize: 6 });
        listings = result.items;
      } catch {
        failed = true;
      }

      const plans = (state.reference && state.reference.plans) || [];
      const publishAction = IMMO.canPublish()
        ? '<a class="button button-positive" href="#/publier">Publier une annonce</a>'
        : '<a class="button button-positive" href="#/inscription">Créer un compte</a>';

      const listingsBlock = failed
        ? components.errorState("Impossible de charger les annonces pour le moment.")
        : listings.length
          ? components.listingGrid(listings)
          : components.emptyState(
            'Aucune annonce publiée',
            "Les premières annonces vérifiées apparaîtront ici dès leur publication.",
          );

      return `
        <div class="container">
          <section class="hero">
            <h1>Trouvez votre logement partout en Guinée</h1>
            <p>IMMO LIBRE met en relation les propriétaires de logements vacants et les personnes qui cherchent à louer, dans toutes les régions de Guinée. Chaque annonce est vérifiée avant d'être publiée.</p>
            <div class="hero-search">
              ${components.searchForm({}, { submitLabel: 'Rechercher un logement', compact: true })}
            </div>
            <div class="button-row" style="margin-top: var(--gap);">
              <a class="button button-secondary" href="#/recherche">Voir tous les logements</a>
              ${publishAction}
            </div>
          </section>

          <section class="section">
            <div class="section-header">
              <h2>Logements disponibles</h2>
              <a href="#/recherche">Parcourir toutes les annonces</a>
            </div>
            ${listingsBlock}
          </section>

          <section class="section">
            <h2>Comment ça marche</h2>
            <ol class="steps">
              <li>
                <h3>Recherchez</h3>
                <p class="muted">Filtrez les logements par région, préfecture ou ville, quartier, type et budget.</p>
              </li>
              <li>
                <h3>Demandez une visite</h3>
                <p class="muted">Choisissez une date et envoyez votre demande au propriétaire ou à l'agence.</p>
              </li>
              <li>
                <h3>Louez en direct</h3>
                <p class="muted">Le propriétaire accepte la visite et vous rencontre sur place.</p>
              </li>
            </ol>
          </section>

          <section class="section">
            <div class="section-header">
              <h2>Tarifs</h2>
              <a href="#/abonnements">Voir le détail des formules</a>
            </div>
            <div class="plan-grid">
              ${plans.map((plan) => components.planCard(plan)).join('')}
            </div>
            <p class="small muted" style="margin-top: var(--gap-sm);">
              Aucun paiement n'est traité pour l'instant : l'intégration d'Orange Money et des cartes bancaires est prévue.
            </p>
          </section>
        </div>`;
    },

    mount(root) {
      IMMO.bindSearchForm(root);
    },
  };
})(window.IMMO);
