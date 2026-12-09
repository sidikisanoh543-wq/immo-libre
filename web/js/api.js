/* Accès au serveur d'application. Toutes les routes sont relatives à l'origine du site. */
window.IMMO = window.IMMO || {};

(function (IMMO) {
  'use strict';

  const BASE = '/functions/v1/app/api';

  class ApiError extends Error {
    constructor(code, status, retryAfterMs) {
      super(code);
      this.name = 'ApiError';
      this.code = code;
      this.status = status;
      this.retryAfterMs = retryAfterMs || 0;
    }
  }

  async function request(method, path, body, headers) {
    const init = { method, credentials: 'same-origin', headers: { ...(headers || {}) } };
    if (body !== undefined) {
      init.headers['content-type'] = 'application/json';
      init.body = JSON.stringify(body);
    }

    let response;
    try {
      response = await fetch(BASE + path, init);
    } catch {
      throw new ApiError('network', 0);
    }

    let payload = null;
    try {
      payload = await response.json();
    } catch {
      // Une réponse non JSON signale un serveur d'application absent (aperçu statique).
      throw new ApiError('network', response.status);
    }

    if (!response.ok) {
      const retry = Number(response.headers.get('retry-after') || 0);
      throw new ApiError(payload && payload.error ? payload.error : 'service_unavailable', response.status, retry * 1000);
    }
    return payload;
  }

  const query = function (params) {
    const search = new URLSearchParams();
    Object.entries(params || {}).forEach(([key, value]) => {
      if (value !== null && value !== undefined && value !== '') search.set(key, String(value));
    });
    const text = search.toString();
    return text ? `?${text}` : '';
  };

  IMMO.ApiError = ApiError;

  IMMO.api = {
    health: () => request('GET', '/health'),
    reference: () => request('GET', '/reference'),
    plans: () => request('GET', '/plans'),

    register: (payload) => request('POST', '/register', payload),
    login: (payload) => request('POST', '/login', payload),
    logout: () => request('POST', '/logout'),
    me: () => request('GET', '/me'),
    session: () => request('GET', '/session'),
    updateProfile: (payload) => request('PATCH', '/me', payload),

    search: (filters) => request('GET', `/listings${query(filters)}`),
    listing: (id) => request('GET', `/listings/${id}`),
    createListing: (payload) => request('POST', '/listings', payload),
    updateListing: (id, payload) => request('PATCH', `/listings/${id}`, payload),
    removeListing: (id) => request('DELETE', `/listings/${id}`),
    myListings: () => request('GET', '/my/listings'),

    requestVisit: (listingId, payload) => request('POST', `/listings/${listingId}/visits`, payload),
    myVisits: () => request('GET', '/visits/mine'),
    receivedVisits: () => request('GET', '/visits/received'),
    updateVisit: (id, payload) => request('PATCH', `/visits/${id}`, payload),

    subscription: () => request('GET', '/subscription'),
    choosePlan: (payload) => request('POST', '/subscription', payload),

    adminOverview: () => request('GET', '/admin/overview'),
    adminListings: (status) => request('GET', `/admin/listings${query({ status })}`),
    adminUsers: () => request('GET', '/admin/users'),
    adminVerify: (id) => request('POST', `/admin/listings/${id}/verify`),
    adminReject: (id, reason) => request('POST', `/admin/listings/${id}/reject`, { reason }),
    adminSetUserActive: (id, isActive) => request('PATCH', `/admin/users/${id}`, { isActive }),
    adminSetListingBadge: (id, verified) => request('PATCH', `/admin/listings/${id}/badge`, { verified }),
    adminSetUserBadge: (id, verified) => request('PATCH', `/admin/users/${id}/badge`, { verified }),
    adminGrantAdmin: (id) => request('POST', `/admin/users/${id}/grant-admin`),
    adminSeedDemo: () => request('POST', '/admin/demo-listings'),

    // Le jeton de configuration n'est transmis qu'une fois, dans l'en-tête de cette requête.
    adminBootstrap: (payload, setupToken) => request('POST', '/admin/bootstrap', payload, {
      'x-setup-token': setupToken,
    }),

    async uploadPhoto(listingId, file) {
      const intent = await request('POST', `/listings/${listingId}/photos`, {
        contentType: file.type,
        size: file.size,
      });

      let upload;
      try {
        upload = await fetch(intent.signedUrl, {
          method: 'PUT',
          credentials: 'same-origin',
          headers: { 'Content-Type': file.type },
          body: file,
        });
      } catch {
        throw new ApiError('storage_unavailable', 0);
      }
      if (!upload.ok) throw new ApiError('invalid_upload', upload.status);

      return request('POST', `/photos/${intent.id}/complete`);
    },

    removePhoto: (photoId) => request('DELETE', `/photos/${photoId}`),
  };
})(window.IMMO);
