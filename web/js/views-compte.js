/* Connexion et création de compte. */
window.IMMO = window.IMMO || {};
window.IMMO.views = window.IMMO.views || {};

(function (IMMO) {
  'use strict';

  const escape = IMMO.escape;
  const components = IMMO.components;

  function offlineNotice() {
    return `
      <div class="container">
        <div class="panel">
          <h1>Comptes indisponibles dans cet aperçu</h1>
          <p class="muted">L'aperçu statique ne dispose pas du serveur d'application : la création de compte et la connexion y sont désactivées.</p>
          <p><a class="button" href="#/recherche">Parcourir les annonces</a></p>
        </div>
      </div>`;
  }

  IMMO.views.connexion = {
    title: 'Connexion — IMMO LIBRE',

    async render(ctx) {
      if (!IMMO.state.online) return offlineNotice();
      const suite = ctx.params.get('suite') || '#/espace';
      return `
        <div class="container">
          <div class="panel" style="max-width: 520px; margin: 0 auto;">
            <h1>Connexion</h1>
            <form id="formulaire-connexion" class="stack" novalidate>
              <div class="field">
                <label for="connexion-email">Adresse e-mail</label>
                <input id="connexion-email" name="email" type="email" autocomplete="email" required>
              </div>
              <div class="field">
                <label for="connexion-mot-de-passe">Mot de passe</label>
                <input id="connexion-mot-de-passe" name="password" type="password" autocomplete="current-password" required>
              </div>
              <div id="connexion-retour"></div>
              <button class="button button-block" type="submit">Se connecter</button>
            </form>
            <p class="small muted" style="margin-top: var(--gap-sm);">
              Pas encore de compte ? <a href="#/inscription">Créer un compte</a>
            </p>
            <input type="hidden" id="connexion-suite" value="${escape(suite)}">
          </div>
        </div>`;
    },

    mount(root) {
      const form = IMMO.query('#formulaire-connexion', root);
      if (!form) return;

      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (!IMMO.requireOnline()) return;
        const feedback = IMMO.query('#connexion-retour', root);
        const data = new FormData(form);
        IMMO.setBusy(form, true, 'Connexion…');
        try {
          const result = await IMMO.api.login({
            email: String(data.get('email') || '').trim(),
            password: String(data.get('password') || ''),
          });
          IMMO.setUser(result.user);
          IMMO.toast(`Bienvenue, ${result.user.fullName}.`, 'success');
          const suite = IMMO.query('#connexion-suite', root).value || '#/espace';
          IMMO.navigate(suite.replace(/^#/, ''));
        } catch (error) {
          feedback.innerHTML = `<p class="form-error">${escape(IMMO.errorMessage(error))}</p>`;
          IMMO.setBusy(form, false);
        }
      });
    },
  };

  IMMO.views.inscription = {
    title: 'Créer un compte — IMMO LIBRE',

    async render() {
      if (!IMMO.state.online) return offlineNotice();
      const roles = [
        ['locataire', 'Locataire', "Je cherche un logement à louer. L'accès est gratuit."],
        ['proprietaire', 'Propriétaire', 'Je propose un ou plusieurs logements.'],
        ['agence', 'Agence immobilière', 'Je gère plusieurs logements et des clients.'],
      ];

      return `
        <div class="container">
          <div class="panel" style="max-width: 640px; margin: 0 auto;">
            <h1>Créer un compte</h1>
            <form id="formulaire-inscription" class="stack" novalidate>
              <fieldset class="field">
                <legend>Type de compte</legend>
                <div class="stack">
                  ${roles.map(([value, label, help], index) => `
                    <label class="checkbox-field">
                      <input type="radio" name="role" value="${escape(value)}" ${index === 0 ? 'checked' : ''}>
                      <span><strong>${escape(label)}</strong><br><span class="field-hint">${escape(help)}</span></span>
                    </label>`).join('')}
                </div>
              </fieldset>

              <div class="form-grid">
                <div class="field">
                  <label for="inscription-nom">Nom complet</label>
                  <input id="inscription-nom" name="fullName" type="text" autocomplete="name" required minlength="2" maxlength="120">
                </div>
                <div class="field">
                  <label for="inscription-email">Adresse e-mail</label>
                  <input id="inscription-email" name="email" type="email" autocomplete="email" required>
                </div>
                <div class="field">
                  <label for="inscription-telephone">Téléphone <span class="field-hint" data-phone-hint>(facultatif)</span></label>
                  <input id="inscription-telephone" name="phone" type="tel" autocomplete="tel" placeholder="+224 620 00 00 00">
                </div>
                <div class="field" data-company-field hidden>
                  <label for="inscription-agence">Nom de l'agence</label>
                  <input id="inscription-agence" name="companyName" type="text" maxlength="120">
                </div>
              </div>

              <div class="field">
                <label for="inscription-mot-de-passe">Mot de passe</label>
                <input id="inscription-mot-de-passe" name="password" type="password" autocomplete="new-password" required minlength="8">
                <span class="field-hint">Au moins 8 caractères.</span>
              </div>

              <p class="form-note">
                Vos informations servent uniquement à la mise en relation avec les propriétaires ou les locataire·rices.
                Elles ne sont pas revendues. Vous pouvez modifier votre profil à tout moment depuis votre espace.
              </p>

              <div id="inscription-retour"></div>
              <button class="button button-block" type="submit">Créer mon compte</button>
            </form>
            <p class="small muted" style="margin-top: var(--gap-sm);">
              Vous avez déjà un compte ? <a href="#/connexion">Se connecter</a>
            </p>
          </div>
        </div>`;
    },

    mount(root) {
      const form = IMMO.query('#formulaire-inscription', root);
      if (!form) return;

      const companyField = IMMO.query('[data-company-field]', root);
      const companyInput = IMMO.query('#inscription-agence', root);
      const phoneInput = IMMO.query('#inscription-telephone', root);
      const phoneHint = IMMO.query('[data-phone-hint]', root);

      const syncRole = () => {
        const role = (new FormData(form).get('role') || 'locataire').toString();
        const isAgency = role === 'agence';
        const needsPhone = role !== 'locataire';
        companyField.hidden = !isAgency;
        companyInput.required = isAgency;
        phoneInput.required = needsPhone;
        if (phoneHint) phoneHint.textContent = needsPhone ? '(obligatoire)' : '(facultatif)';
      };

      IMMO.queryAll('input[name="role"]', form).forEach((radio) => {
        radio.addEventListener('change', syncRole);
      });
      syncRole();

      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (!IMMO.requireOnline()) return;
        const feedback = IMMO.query('#inscription-retour', root);
        const data = new FormData(form);
        IMMO.setBusy(form, true, 'Création…');
        try {
          const result = await IMMO.api.register({
            role: String(data.get('role') || 'locataire'),
            fullName: String(data.get('fullName') || '').trim(),
            email: String(data.get('email') || '').trim(),
            phone: String(data.get('phone') || '').trim() || null,
            companyName: String(data.get('companyName') || '').trim() || null,
            password: String(data.get('password') || ''),
          });
          IMMO.setUser(result.user);
          IMMO.toast('Compte créé. Bienvenue !', 'success');
          IMMO.navigate('/espace');
        } catch (error) {
          feedback.innerHTML = `<p class="form-error">${escape(IMMO.errorMessage(error))}</p>`;
          IMMO.setBusy(form, false);
        }
      });
    },
  };

  // Page volontairement absente de la navigation : elle n'est atteignable qu'en connaissant son adresse.
  IMMO.views.creationAdmin = {
    title: "Créer le compte administrateur — IMMO LIBRE",

    async render() {
      if (!IMMO.state.online) return offlineNotice();
      return `
        <div class="container">
          <div class="panel" style="max-width: 520px; margin: 0 auto;">
            <h1>Créer le compte administrateur</h1>
            <p class="muted">
              Cette opération n'est possible qu'une seule fois, tant qu'aucun administrateur n'existe.
              Elle exige le jeton de configuration du site, que vous seul connaissez.
            </p>
            <form id="formulaire-creation-admin" class="stack" novalidate>
              <div class="field">
                <label for="admin-nom">Nom complet</label>
                <input id="admin-nom" name="fullName" type="text" autocomplete="name" required minlength="2" maxlength="120">
              </div>
              <div class="field">
                <label for="admin-email">Adresse e-mail</label>
                <input id="admin-email" name="email" type="email" autocomplete="email" required>
              </div>
              <div class="field">
                <label for="admin-mot-de-passe">Mot de passe</label>
                <input id="admin-mot-de-passe" name="password" type="password" autocomplete="new-password" required minlength="12">
                <span class="field-hint">Au moins 12 caractères.</span>
              </div>
              <div class="field">
                <label for="admin-confirmation">Confirmer le mot de passe</label>
                <input id="admin-confirmation" name="confirmation" type="password" autocomplete="new-password" required minlength="12">
              </div>
              <div class="field">
                <label for="admin-jeton">Jeton de configuration</label>
                <input id="admin-jeton" name="setupToken" type="password" autocomplete="off" required minlength="16">
                <span class="field-hint">Jeton défini pour le site. Il n'est pas conservé dans le navigateur.</span>
              </div>
              <div id="creation-admin-retour"></div>
              <button class="button button-block" type="submit">Créer mon compte administrateur</button>
            </form>
          </div>
        </div>`;
    },

    mount(root) {
      const form = IMMO.query('#formulaire-creation-admin', root);
      if (!form) return;

      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (!IMMO.requireOnline()) return;
        const feedback = IMMO.query('#creation-admin-retour', root);
        const data = new FormData(form);
        const password = String(data.get('password') || '');
        if (password !== String(data.get('confirmation') || '')) {
          feedback.innerHTML = '<p class="form-error">Les deux mots de passe ne correspondent pas.</p>';
          return;
        }

        IMMO.setBusy(form, true, 'Création…');
        try {
          const result = await IMMO.api.adminBootstrap({
            fullName: String(data.get('fullName') || '').trim(),
            email: String(data.get('email') || '').trim(),
            password,
          }, String(data.get('setupToken') || ''));
          IMMO.setUser(result.user);
          IMMO.toast('Compte administrateur créé.', 'success');
          IMMO.navigate('/admin');
        } catch (error) {
          feedback.innerHTML = `<p class="form-error">${escape(IMMO.errorMessage(error))}</p>`;
          IMMO.setBusy(form, false);
        }
      });
    },
  };
})(window.IMMO);
