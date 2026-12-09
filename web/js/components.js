/* Fragments d'interface réutilisés par les vues. */
window.IMMO = window.IMMO || {};

(function (IMMO) {
  'use strict';

  const escape = IMMO.escape;

  function plural(count, singular, pluralWord) {
    return `${count} ${count > 1 ? pluralWord : singular}`;
  }

  function listingMeta(listing) {
    const items = [];
    if (listing.bedrooms !== null && listing.bedrooms !== undefined) {
      items.push(plural(listing.bedrooms, 'chambre', 'chambres'));
    }
    if (listing.bathrooms !== null && listing.bathrooms !== undefined) {
      items.push(plural(listing.bathrooms, 'salle de bain', 'salles de bain'));
    }
    if (listing.areaM2) items.push(`${listing.areaM2} m²`);
    items.push(listing.furnished ? 'Meublé' : 'Non meublé');
    return items;
  }

  function statusBadge(status) {
    return `<span class="badge badge-status" data-status="${escape(status)}">${escape(IMMO.listingStatusLabel(status))}</span>`;
  }

  // Badge attribué manuellement par l'administration, à une annonce ou à un compte.
  function trustBadge() {
    return '<span class="badge badge-trust">✓ Vérifié</span>';
  }

  function listingBadges(listing, { showStatus = false } = {}) {
    const badges = [];
    if (listing.isDemo) badges.push('<span class="badge badge-demo">Annonce fictive</span>');
    if (listing.badgeVerified) badges.push(trustBadge());
    if (listing.verified) badges.push('<span class="badge badge-verified">Vérifiée</span>');
    if (showStatus) badges.push(statusBadge(listing.status));
    return badges.length ? `<div class="badge-row">${badges.join('')}</div>` : '';
  }

  function listingCard(listing) {
    const photo = listing.photos && listing.photos[0];
    const media = photo
      ? `<img src="${escape(photo)}" alt="${escape(`Photo du logement : ${listing.title}`)}" loading="lazy">`
      : '<span class="listing-media-empty">Pas de photo</span>';
    const overlay = listing.isDemo ? '<span class="badge badge-demo badge-overlay">Annonce fictive</span>' : '';
    const meta = listingMeta(listing)
      .map((item) => `<li>${escape(item)}</li>`)
      .join('');

    return `
      <article class="listing-card">
        <a class="listing-media" href="#/logement/${escape(listing.id)}" tabindex="-1" aria-hidden="true">${media}${overlay}</a>
        <div class="listing-body">
          ${listingBadges(listing)}
          <h3 class="listing-title"><a href="#/logement/${escape(listing.id)}">${escape(listing.title)}</a></h3>
          <p class="listing-place">${escape(IMMO.placeLine(listing))}</p>
          <ul class="listing-meta">${meta}</ul>
          <p class="listing-price">${escape(IMMO.formatGnf(listing.priceGnf))} <span>par mois</span></p>
        </div>
      </article>`;
  }

  function listingGrid(listings) {
    if (!listings.length) {
      return emptyState('Aucun logement trouvé', 'Modifiez les critères de recherche pour élargir les résultats.');
    }
    return `<div class="listing-grid">${listings.map(listingCard).join('')}</div>`;
  }

  function emptyState(title, text, action) {
    return `
      <div class="empty-state">
        <h3>${escape(title)}</h3>
        <p>${escape(text)}</p>
        ${action || ''}
      </div>`;
  }

  function errorState(message, retryId) {
    return `
      <div class="error-state" role="alert">
        <p><strong>${escape(message)}</strong></p>
        ${retryId ? `<button class="button button-secondary button-small" type="button" data-retry="${escape(retryId)}">Réessayer</button>` : ''}
      </div>`;
  }

  function loadingState(text) {
    return `<p class="loading-state">${escape(text || 'Chargement…')}</p>`;
  }

  function optionList(values, selected, placeholder) {
    const head = placeholder ? `<option value="">${escape(placeholder)}</option>` : '';
    return head + (values || []).map((value) => {
      const isSelected = value === selected ? ' selected' : '';
      return `<option value="${escape(value)}"${isSelected}>${escape(value)}</option>`;
    }).join('');
  }

  // Région, puis préfecture ou ville, puis commune pour la seule ville de Conakry.
  function locationFields({ prefix, values = {}, placeholders = {}, required = false }) {
    const reference = IMMO.state.reference || {};
    const prefectures = reference.prefectures || {};
    const region = values.region || '';
    const prefecture = values.prefecture || '';
    const showCommune = prefecture === 'Conakry';
    const needed = required ? ' required' : '';

    return `
      <div class="field">
        <label for="${prefix}-region">Région</label>
        <select id="${prefix}-region" name="region" data-location-region${needed}>
          ${optionList(reference.regions, region, placeholders.region)}
        </select>
      </div>
      <div class="field">
        <label for="${prefix}-prefecture">Préfecture ou ville</label>
        <select id="${prefix}-prefecture" name="prefecture" data-location-prefecture
          data-placeholder="${escape(placeholders.prefecture || '')}"${needed}>
          ${optionList(prefectures[region], prefecture, placeholders.prefecture)}
        </select>
      </div>
      <div class="field" data-location-commune-field${showCommune ? '' : ' hidden'}>
        <label for="${prefix}-commune">Commune de Conakry</label>
        <select id="${prefix}-commune" name="commune" data-location-commune${needed}${showCommune ? '' : ' disabled'}>
          ${optionList(reference.communes, values.commune || '', placeholders.commune)}
        </select>
      </div>`;
  }

  function bindLocationFields(root) {
    const regionSelect = IMMO.query('[data-location-region]', root);
    const prefectureSelect = IMMO.query('[data-location-prefecture]', root);
    const communeSelect = IMMO.query('[data-location-commune]', root);
    const communeField = IMMO.query('[data-location-commune-field]', root);
    if (!regionSelect || !prefectureSelect || !communeSelect || !communeField) return;

    const prefectures = (IMMO.state.reference && IMMO.state.reference.prefectures) || {};
    const placeholder = prefectureSelect.dataset.placeholder || '';
    const quartierList = IMMO.query('[data-quartier-list]', root);

    const syncCommune = () => {
      const show = prefectureSelect.value === 'Conakry';
      communeField.hidden = !show;
      communeSelect.disabled = !show;
      if (!show) communeSelect.value = '';
    };

    const syncQuartiers = () => {
      if (quartierList) {
        quartierList.innerHTML = quartierOptions(
          regionSelect.value,
          prefectureSelect.value,
          communeSelect.disabled ? '' : communeSelect.value,
        );
      }
    };

    regionSelect.addEventListener('change', () => {
      prefectureSelect.innerHTML = optionList(prefectures[regionSelect.value], '', placeholder);
      syncCommune();
      syncQuartiers();
    });
    prefectureSelect.addEventListener('change', () => {
      syncCommune();
      syncQuartiers();
    });
    communeSelect.addEventListener('change', syncQuartiers);
    syncCommune();
    syncQuartiers();
  }

  // Suggestions de quartiers : celles du lieu le plus précis choisi, sinon celles de la région, sinon toutes.
  function quartierSuggestions(region, prefecture, commune) {
    const reference = IMMO.state.reference || {};
    const map = reference.quartiers || {};
    const prefectures = reference.prefectures || {};
    const communes = reference.communes || [];
    const keysOf = (name) => (name === 'Conakry' ? communes : [name]);

    let keys;
    if (prefecture && commune) keys = [commune];
    else if (prefecture) keys = keysOf(prefecture);
    else if (region && prefectures[region]) keys = prefectures[region].flatMap(keysOf);
    else keys = Object.keys(map);

    const names = keys.flatMap((key) => map[key] || []);
    return [...new Set(names)].sort((left, right) => left.localeCompare(right, 'fr'));
  }

  function quartierOptions(region, prefecture, commune) {
    return quartierSuggestions(region, prefecture, commune)
      .map((quartier) => `<option value="${escape(quartier)}"></option>`)
      .join('');
  }

  // Formulaire de recherche partagé entre l'accueil et la page de résultats.
  function searchForm(filters, { submitLabel = 'Rechercher', compact = false } = {}) {
    const reference = IMMO.state.reference || { propertyTypes: [] };
    const typeOptions = ['<option value="">Tous les types</option>']
      .concat(reference.propertyTypes.map((type) => {
        const selected = filters.type === type.id ? ' selected' : '';
        return `<option value="${escape(type.id)}"${selected}>${escape(type.label)}</option>`;
      }))
      .join('');

    return `
      <form class="search-form" data-search-form>
        <div class="form-grid">
          ${locationFields({
            prefix: 'filtre',
            values: filters,
            placeholders: {
              region: 'Toutes les régions',
              prefecture: 'Toutes les préfectures et villes',
              commune: 'Toutes les communes',
            },
          })}
          <div class="field">
            <label for="filtre-quartier">Quartier</label>
            <input id="filtre-quartier" name="quartier" type="text" list="liste-quartiers"
              value="${escape(filters.quartier || '')}" placeholder="Ex. Kipé, Madina" autocomplete="off">
          </div>
          <div class="field">
            <label for="filtre-type">Type de logement</label>
            <select id="filtre-type" name="type">${typeOptions}</select>
          </div>
          <div class="field">
            <label for="filtre-prix-max">Budget maximum (GNF)</label>
            <input id="filtre-prix-max" name="maxPrice" type="number" min="0" step="1"
              value="${escape(filters.maxPrice || '')}" placeholder="Ex. 1500000">
          </div>
          ${compact ? '' : `
          <div class="field">
            <label for="filtre-mot-cle">Mot-clé</label>
            <input id="filtre-mot-cle" name="q" type="search" value="${escape(filters.q || '')}" placeholder="Ex. meublé, parking">
          </div>`}
        </div>
        <datalist id="liste-quartiers" data-quartier-list>${quartierOptions(filters.region, filters.prefecture, filters.commune)}</datalist>
        <div class="button-row" style="margin-top: var(--gap-sm);">
          <button class="button" type="submit">${escape(submitLabel)}</button>
          <button class="button button-secondary" type="button" data-search-reset>Effacer les critères</button>
        </div>
      </form>`;
  }

  function pagination(result, filters) {
    const totalPages = Math.max(1, Math.ceil(result.total / result.pageSize));
    if (totalPages <= 1) return '';

    const href = (page) => {
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([key, value]) => {
        if (value !== null && value !== undefined && value !== '' && key !== 'page') params.set(key, String(value));
      });
      params.set('page', String(page));
      return `#/recherche?${params.toString()}`;
    };

    const previous = result.page > 1
      ? `<a class="button button-secondary button-small" href="${escape(href(result.page - 1))}">Page précédente</a>`
      : '<span class="button button-secondary button-small" aria-disabled="true">Page précédente</span>';
    const next = result.page < totalPages
      ? `<a class="button button-secondary button-small" href="${escape(href(result.page + 1))}">Page suivante</a>`
      : '<span class="button button-secondary button-small" aria-disabled="true">Page suivante</span>';

    return `
      <nav class="pagination" aria-label="Pagination des résultats">
        ${previous}
        <span class="small muted">Page ${result.page} sur ${totalPages}</span>
        ${next}
      </nav>`;
  }

  function planCard(plan, { highlight = false, action = '' } = {}) {
    const price = plan.priceGnf === 0
      ? 'Gratuit'
      : `${escape(IMMO.formatGnf(plan.priceGnf))} <span>par mois</span>`;
    const note = plan.note ? `<span class="badge plan-note">${escape(plan.note)}</span>` : '';
    return `
      <article class="plan" data-highlight="${highlight ? 'true' : 'false'}">
        <h3>${escape(plan.name)}</h3>
        <p class="plan-price">${price}</p>
        ${note}
        <p class="muted">${escape(plan.summary)}</p>
        ${action}
      </article>`;
  }

  IMMO.components = {
    listingCard,
    listingGrid,
    listingBadges,
    listingMeta,
    statusBadge,
    trustBadge,
    emptyState,
    errorState,
    loadingState,
    locationFields,
    bindLocationFields,
    searchForm,
    pagination,
    planCard,
  };
})(window.IMMO);
