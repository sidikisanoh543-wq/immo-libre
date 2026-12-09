/* Routeur, garde d'accès et éléments permanents (en-tête, bandeau d'aperçu). */
window.IMMO = window.IMMO || {};

(function (IMMO) {
  'use strict';

  const escape = IMMO.escape;

  const ROUTES = [
    { pattern: /^\/$/, view: 'accueil' },
    { pattern: /^\/recherche$/, view: 'recherche' },
    { pattern: /^\/logement\/([^/]+)$/, view: 'logement', param: 'id' },
    { pattern: /^\/connexion$/, view: 'connexion' },
    { pattern: /^\/inscription$/, view: 'inscription' },
    { pattern: /^\/creation-admin$/, view: 'creationAdmin' },
    { pattern: /^\/espace$/, view: 'espace' },
    { pattern: /^\/publier$/, view: 'publier' },
    { pattern: /^\/modifier\/([^/]+)$/, view: 'modifier', param: 'id' },
    { pattern: /^\/admin$/, view: 'admin' },
    { pattern: /^\/abonnements$/, view: 'tarifs' },
  ];

  let renderToken = 0;

  function parseHash() {
    const raw = window.location.hash.replace(/^#/, '') || '/';
    const separator = raw.indexOf('?');
    const path = separator === -1 ? raw : raw.slice(0, separator);
    const params = new URLSearchParams(separator === -1 ? '' : raw.slice(separator + 1));
    return { path: path.startsWith('/') ? path : `/${path}`, params };
  }

  function match(path) {
    for (const route of ROUTES) {
      const found = path.match(route.pattern);
      if (found) return { view: IMMO.views[route.view], id: route.param ? decodeURIComponent(found[1]) : null };
    }
    return null;
  }

  IMMO.navigate = function (path) {
    const target = path.startsWith('#') ? path : `#${path}`;
    if (window.location.hash === target) {
      IMMO.refresh();
      return;
    }
    window.location.hash = target;
  };

  IMMO.refresh = function () {
    render();
  };

  function allowed(view) {
    const user = IMMO.state.user;
    if (!view.requires) return { ok: true };
    if (!user) return { ok: false, redirect: `/connexion?suite=${encodeURIComponent(window.location.hash || '#/')}` };
    if (view.requires === 'owner' && !IMMO.canPublish()) {
      return { ok: false, message: "Cette page est réservée aux propriétaires, aux agences et à l'administration.", redirect: '/espace' };
    }
    if (view.requires === 'admin' && !IMMO.isAdmin()) {
      return { ok: false, message: "Cette page est réservée à l'administration.", redirect: '/espace' };
    }
    return { ok: true };
  }

  async function render() {
    const token = ++renderToken;
    const main = document.getElementById('contenu');
    const { path, params } = parseHash();
    const found = match(path);

    updateNav(path);

    if (!found || !found.view) {
      document.title = 'Page introuvable — IMMO LIBRE';
      main.innerHTML = `
        <div class="container">
          <div class="panel">
            <h1>Page introuvable</h1>
            <p class="muted">Le lien que vous avez suivi ne correspond à aucune page.</p>
            <p><a class="button" href="#/">Retour à l'accueil</a></p>
          </div>
        </div>`;
      return;
    }

    const guard = allowed(found.view);
    if (!guard.ok) {
      if (guard.message) IMMO.toast(guard.message, 'error');
      window.location.hash = `#${guard.redirect}`;
      return;
    }

    document.title = found.view.title || 'IMMO LIBRE';
    main.setAttribute('aria-busy', 'true');
    main.innerHTML = IMMO.components.loadingState('Chargement…');

    try {
      const html = await found.view.render({ params, path, id: found.id });
      if (token !== renderToken) return;
      main.innerHTML = html;
      main.removeAttribute('aria-busy');
      if (found.view.mount) found.view.mount(main, { params, path, id: found.id });
      window.scrollTo(0, 0);
    } catch (error) {
      if (token !== renderToken) return;
      main.removeAttribute('aria-busy');
      main.innerHTML = `
        <div class="container">
          ${IMMO.components.errorState(IMMO.errorMessage(error))}
        </div>`;
    }
  }

  function updateNav(path) {
    IMMO.queryAll('.nav-link').forEach((link) => {
      const href = link.getAttribute('href') || '';
      const current = href === `#${path}` || (href === '#/' && path === '/');
      if (current) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
  }

  IMMO.renderChrome = function () {
    const state = IMMO.state;
    const zone = document.getElementById('zone-compte');
    const banner = document.getElementById('banniere-apercu');

    IMMO.queryAll('[data-nav]').forEach((link) => {
      const role = link.dataset.nav;
      const visible = role === 'admin' ? IMMO.isAdmin() : IMMO.canPublish();
      link.hidden = !visible;
    });

    if (zone) {
      zone.innerHTML = state.user
        ? `
          <a class="account-chip" href="#/espace" title="Ouvrir mon espace">
            <span>${escape(state.user.fullName)}</span>
          </a>
          <button class="button button-secondary button-small" type="button" id="bouton-deconnexion">Déconnexion</button>`
        : `
          <a class="button button-secondary button-small" href="#/connexion">Connexion</a>
          <a class="button button-small" href="#/inscription">Créer un compte</a>`;

      const logout = document.getElementById('bouton-deconnexion');
      if (logout) {
        logout.addEventListener('click', async () => {
          logout.disabled = true;
          try {
            await IMMO.api.logout();
          } catch {
            // La session locale est fermée quoi qu'il arrive.
          }
          IMMO.setUser(null);
          IMMO.toast('Vous êtes déconnecté.', 'success');
          IMMO.navigate('/');
        });
      }
    }

    if (banner) {
      banner.hidden = state.online;
      banner.innerHTML = state.online
        ? ''
        : '<strong>Aperçu sans serveur d\'application.</strong> Aucune annonce n\'est affichée et les comptes sont désactivés.';
    }
  };

  IMMO.bindSearchForm = function (root) {
    const form = IMMO.query('[data-search-form]', root);
    IMMO.components.bindLocationFields(root);
    if (!form) return;

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const params = new URLSearchParams();
      new FormData(form).forEach((value, key) => {
        const text = String(value).trim();
        if (text) params.set(key, text);
      });
      IMMO.navigate(`/recherche${params.toString() ? `?${params.toString()}` : ''}`);
    });

    const reset = IMMO.query('[data-search-reset]', root);
    if (reset) {
      reset.addEventListener('click', () => IMMO.navigate('/recherche'));
    }
  };

  function setupMenu() {
    const toggle = document.getElementById('bascule-menu');
    const nav = document.getElementById('navigation-principale');
    if (!toggle || !nav) return;

    toggle.addEventListener('click', () => {
      const open = nav.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });

    nav.addEventListener('click', (event) => {
      if (event.target.closest('a') && nav.classList.contains('is-open')) {
        nav.classList.remove('is-open');
        toggle.setAttribute('aria-expanded', 'false');
      }
    });
  }

  async function start() {
    setupMenu();
    window.addEventListener('hashchange', render);
    await IMMO.bootstrap();
    render();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})(window.IMMO);
