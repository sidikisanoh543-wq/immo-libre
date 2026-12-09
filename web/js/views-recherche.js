/* Résultats de recherche avec filtres et pagination. */
window.IMMO = window.IMMO || {};
window.IMMO.views = window.IMMO.views || {};

(function (IMMO) {
  'use strict';

  const components = IMMO.components;

  function readFilters(params) {
    return {
      region: params.get('region') || '',
      prefecture: params.get('prefecture') || '',
      commune: params.get('commune') || '',
      quartier: params.get('quartier') || '',
      type: params.get('type') || '',
      minPrice: params.get('minPrice') || '',
      maxPrice: params.get('maxPrice') || '',
      q: params.get('q') || '',
      page: params.get('page') || '1',
      pageSize: 12,
    };
  }

  IMMO.views.recherche = {
    title: 'Rechercher un logement — IMMO LIBRE',

    async render(ctx) {
      const filters = readFilters(ctx.params);
      const state = IMMO.state;
      let result = null;
      let failure = null;

      try {
        result = state.online ? await IMMO.api.search(filters) : IMMO.offlineSearch(filters);
      } catch (error) {
        failure = error;
      }

      const results = failure
        ? components.errorState(IMMO.errorMessage(failure))
        : components.listingGrid(result.items);

      const count = failure
        ? ''
        : `<p class="muted">${result.total} logement${result.total > 1 ? 's' : ''} disponible${result.total > 1 ? 's' : ''}</p>`;

      return `
        <div class="container">
          <h1>Rechercher un logement</h1>
          <div class="search-layout">
            <aside class="panel search-filters" aria-label="Critères de recherche">
              <h2 class="h3-like">Critères</h2>
              ${components.searchForm(filters, { submitLabel: 'Appliquer' })}
            </aside>
            <section aria-label="Résultats">
              <div class="results-header">
                ${count}
              </div>
              ${results}
              ${failure ? '' : components.pagination(result, filters)}
            </section>
          </div>
        </div>`;
    },

    mount(root) {
      IMMO.bindSearchForm(root);
    },
  };
})(window.IMMO);
