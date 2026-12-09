/* État de l'application : session, référentiels et disponibilité du serveur. */
window.IMMO = window.IMMO || {};

(function (IMMO) {
  'use strict';

  const state = {
    user: null,
    reference: null,
    online: false,
    ready: false,
  };

  IMMO.state = state;

  IMMO.fold = function (value) {
    return String(value == null ? '' : value)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  };

  // Au démarrage, on interroge le serveur. S'il est absent (aperçu statique),
  // l'interface bascule sur les données fictives embarquées, en lecture seule.
  IMMO.bootstrap = async function () {
    try {
      state.reference = await IMMO.api.reference();
      state.online = true;
    } catch {
      state.online = false;
      state.reference = IMMO.offlineData ? IMMO.offlineData.reference : null;
    }

    if (state.online) {
      try {
        const result = await IMMO.api.session();
        state.user = result.user;
      } catch {
        state.user = null;
      }
    } else {
      state.user = null;
    }

    state.ready = true;
    IMMO.renderChrome();
  };

  IMMO.setUser = function (user) {
    state.user = user || null;
    IMMO.renderChrome();
  };

  IMMO.isOwner = () => ['proprietaire', 'agence'].includes(state.user && state.user.role);
  // L'administration publie et gère ses propres logements, comme un propriétaire.
  IMMO.canPublish = () => ['proprietaire', 'agence', 'admin'].includes(state.user && state.user.role);
  IMMO.isAdmin = () => Boolean(state.user && state.user.role === 'admin');
  IMMO.isTenant = () => Boolean(state.user && state.user.role === 'locataire');

  IMMO.requireOnline = function () {
    if (state.online) return true;
    IMMO.toast("Cette action nécessite le serveur d'application, indisponible dans cet aperçu.", 'error');
    return false;
  };

  IMMO.offlineSearch = function (filters) {
    const list = (IMMO.offlineData && IMMO.offlineData.listings) || [];
    const region = IMMO.fold(filters.region);
    const prefecture = IMMO.fold(filters.prefecture);
    const commune = IMMO.fold(filters.commune);
    const quartier = IMMO.fold(filters.quartier);
    const keyword = IMMO.fold(filters.q);
    const minPrice = filters.minPrice ? Number(filters.minPrice) : null;
    const maxPrice = filters.maxPrice ? Number(filters.maxPrice) : null;

    const filtered = list.filter((item) => {
      if (region && IMMO.fold(item.region) !== region) return false;
      if (prefecture && IMMO.fold(item.prefecture) !== prefecture) return false;
      if (commune && IMMO.fold(item.commune) !== commune) return false;
      if (quartier && !IMMO.fold(item.quartier).includes(quartier)) return false;
      if (filters.type && item.propertyType !== filters.type) return false;
      if (minPrice !== null && item.priceGnf < minPrice) return false;
      if (maxPrice !== null && item.priceGnf > maxPrice) return false;
      if (keyword && !IMMO.fold(`${item.title} ${item.description} ${item.region} ${item.prefecture} ${item.commune} ${item.quartier}`).includes(keyword)) {
        return false;
      }
      return true;
    });

    const page = Math.max(1, Number(filters.page) || 1);
    const pageSize = Math.min(24, Math.max(1, Number(filters.pageSize) || 12));
    const start = (page - 1) * pageSize;
    return { items: filtered.slice(start, start + pageSize), total: filtered.length, page, pageSize };
  };

  IMMO.offlineListing = function (id) {
    const list = (IMMO.offlineData && IMMO.offlineData.listings) || [];
    return list.find((item) => item.id === id) || null;
  };
})(window.IMMO);
