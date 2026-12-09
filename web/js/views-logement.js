/* Fiche d'un logement : galerie, informations et demande de visite. */
window.IMMO = window.IMMO || {};
window.IMMO.views = window.IMMO.views || {};

(function (IMMO) {
  'use strict';

  const escape = IMMO.escape;
  const components = IMMO.components;

  function gallery(listing) {
    const photos = listing.photos || [];
    if (!photos.length) {
      return '<div class="gallery"><div class="gallery-main listing-media-empty">Pas de photo</div></div>';
    }
    const main = `<img id="photo-principale" src="${escape(photos[0])}" alt="${escape(`Photo du logement : ${listing.title}`)}">`;
    const thumbs = photos.length > 1
      ? `<div class="gallery-thumbs">${photos.map((url, index) => `
          <button class="gallery-thumb" type="button" data-photo="${escape(url)}" aria-pressed="${index === 0 ? 'true' : 'false'}"
            aria-label="Afficher la photo ${index + 1}">
            <img src="${escape(url)}" alt="" loading="lazy">
          </button>`).join('')}</div>`
      : '';
    return `<div class="gallery"><div class="gallery-main">${main}</div>${thumbs}</div>`;
  }

  function facts(listing) {
    const entries = [
      ['Type', IMMO.typeLabel(listing.propertyType)],
      ['Région', listing.region],
      ['Préfecture ou ville', listing.prefecture],
      ['Commune', listing.commune],
      ['Quartier', listing.quartier],
      ['Chambres', String(listing.bedrooms ?? 0)],
      ['Salles de bain', String(listing.bathrooms ?? 0)],
      ['Surface', listing.areaM2 ? `${listing.areaM2} m²` : 'Non précisée'],
      ['Meublé', listing.furnished ? 'Oui' : 'Non'],
    ].filter(([, value]) => value !== null && value !== undefined && value !== '');
    return `<ul class="fact-list">${entries.map(([label, value]) => `
      <li><span class="fact-label">${escape(label)}</span><span class="fact-value">${escape(value)}</span></li>`).join('')}</ul>`;
  }

  function visitPanel(listing) {
    const state = IMMO.state;
    if (!state.online) {
      return `
        <div class="panel">
          <h2>Demander une visite</h2>
          <p class="muted">Les demandes de visite nécessitent le serveur d'application, indisponible dans cet aperçu.</p>
        </div>`;
    }

    if (!state.user) {
      return `
        <div class="panel">
          <h2>Demander une visite</h2>
          <p class="muted">Connectez-vous avec un compte locataire pour envoyer une demande au propriétaire.</p>
          <div class="button-row">
            <a class="button" href="#/connexion?suite=${encodeURIComponent(`#/logement/${listing.id}`)}">Se connecter</a>
            <a class="button button-secondary" href="#/inscription">Créer un compte</a>
          </div>
        </div>`;
    }

    if (!IMMO.isTenant()) {
      return `
        <div class="panel">
          <h2>Demander une visite</h2>
          <p class="muted">Seuls les comptes locataire peuvent demander une visite. Vous êtes connecté en tant que ${escape(IMMO.roleLabel(state.user.role).toLowerCase())}.</p>
        </div>`;
    }

    return `
      <div class="panel">
        <h2>Demander une visite</h2>
        <form id="formulaire-visite" class="stack">
          <div class="field">
            <label for="visite-date">Date souhaitée</label>
            <input id="visite-date" name="preferredDate" type="date" required
              min="${escape(IMMO.today())}" max="${escape(IMMO.dateOffset(180))}">
          </div>
          <div class="field">
            <label for="visite-telephone">Téléphone à joindre</label>
            <input id="visite-telephone" name="contactPhone" type="tel" required
              value="${escape(state.user.phone || '')}" placeholder="+224 620 00 00 00">
          </div>
          <div class="field">
            <label for="visite-message">Message</label>
            <textarea id="visite-message" name="message" required minlength="5" maxlength="500"
              placeholder="Précisez vos disponibilités et le nombre de personnes."></textarea>
          </div>
          <p class="field-hint">Vos coordonnées ne sont transmises qu'au propriétaire de ce logement.</p>
          <div id="visite-retour"></div>
          <button class="button button-block" type="submit">Envoyer la demande</button>
        </form>
      </div>`;
  }

  function contactPanel(listing) {
    const phone = String(listing.contactPhone || '').trim();
    if (!phone) return '';
    const callHref = `tel:${phone.replace(/[^\d+]/g, '')}`;
    const whatsapp = listing.whatsapp
      ? `<a class="button button-positive button-block" href="https://wa.me/${escape(phone.replace(/\D/g, ''))}"
           target="_blank" rel="noopener noreferrer">Contacter sur WhatsApp</a>`
      : '';
    return `
      <div class="panel">
        <h2>Contacter</h2>
        <p class="small muted">${escape(phone)}</p>
        <div class="stack">
          <a class="button button-block" href="${escape(callHref)}">Appeler</a>
          ${whatsapp}
        </div>
      </div>`;
  }

  function ownerPanel(listing) {
    const owner = listing.owner;
    const name = owner ? owner.name : 'Propriétaire';
    const role = owner ? IMMO.roleLabel(owner.role) : '';
    const badge = owner && owner.verified ? components.trustBadge() : '';
    return `
      <div class="panel">
        <p class="fact-label">Publié par</p>
        <p class="fact-value">${escape(name)}</p>
        ${role ? `<p class="small muted">${escape(role)}</p>` : ''}
        ${badge ? `<div class="badge-row">${badge}</div>` : ''}
      </div>`;
  }

  function managementPanel(listing) {
    if (!listing.canManage) return '';
    const rejection = listing.rejectionReason
      ? `<p class="form-error">Motif du refus : ${escape(listing.rejectionReason)}</p>`
      : '';
    const editLink = listing.isOwner
      ? `<a class="button button-secondary button-small" href="#/modifier/${escape(listing.id)}">Modifier l'annonce</a>`
      : '';
    return `
      <div class="panel">
        <div class="badge-row">${components.statusBadge(listing.status)}</div>
        <p class="small muted">Cette annonce n'est visible du public que lorsqu'elle est publiée.</p>
        ${rejection}
        ${editLink}
      </div>`;
  }

  IMMO.views.logement = {
    title: 'Logement — IMMO LIBRE',

    async render(ctx) {
      const state = IMMO.state;
      let listing = null;
      let failure = null;

      try {
        listing = state.online ? await IMMO.api.listing(ctx.id) : IMMO.offlineListing(ctx.id);
        if (!listing) failure = { code: 'not_found' };
      } catch (error) {
        failure = error;
      }

      if (failure) {
        return `
          <div class="container">
            <p><a href="#/recherche">← Retour à la recherche</a></p>
            ${components.errorState(IMMO.errorMessage(failure))}
          </div>`;
      }

      const demoNotice = listing.isDemo
        ? '<p class="form-note">Annonce fictive de démonstration : ce logement n\'existe pas. Elle sert uniquement à illustrer le fonctionnement du site.</p>'
        : '';

      return `
        <div class="container">
          <p><a href="#/recherche">← Retour à la recherche</a></p>
          <div class="detail-layout">
            <div class="stack">
              <div>
                ${components.listingBadges(listing, { showStatus: IMMO.isAdmin() })}
                <h1>${escape(listing.title)}</h1>
                <p class="muted">${escape(listing.region)} · ${escape(IMMO.placeLine(listing))}</p>
              </div>
              ${demoNotice}
              ${gallery(listing)}
              <section class="panel">
                <h2>Caractéristiques</h2>
                ${facts(listing)}
              </section>
              <section class="panel">
                <h2>Description</h2>
                <p>${escape(listing.description)}</p>
              </section>
            </div>
            <aside class="detail-aside">
              <div class="panel">
                <p class="price-tag">${escape(IMMO.formatGnf(listing.priceGnf))} <span>par mois</span></p>
                ${listing.verified ? '<p class="small"><span class="badge badge-verified">Vérifiée</span> Annonce contrôlée par l\'équipe IMMO LIBRE.</p>' : '<p class="small muted">Annonce non encore vérifiée.</p>'}
              </div>
              ${contactPanel(listing)}
              ${ownerPanel(listing)}
              ${managementPanel(listing)}
              ${visitPanel(listing)}
            </aside>
          </div>
        </div>`;
    },

    mount(root, ctx) {
      const thumbs = IMMO.queryAll('.gallery-thumb', root);
      const mainImage = IMMO.query('#photo-principale', root);
      thumbs.forEach((thumb) => {
        thumb.addEventListener('click', () => {
          if (!mainImage) return;
          mainImage.src = thumb.dataset.photo;
          thumbs.forEach((item) => item.setAttribute('aria-pressed', item === thumb ? 'true' : 'false'));
        });
      });

      const form = IMMO.query('#formulaire-visite', root);
      if (!form) return;

      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (!IMMO.requireOnline()) return;
        const feedback = IMMO.query('#visite-retour', root);
        const data = new FormData(form);
        IMMO.setBusy(form, true, 'Envoi…');
        try {
          await IMMO.api.requestVisit(ctx.id, {
            preferredDate: String(data.get('preferredDate') || ''),
            contactPhone: String(data.get('contactPhone') || '').trim(),
            message: String(data.get('message') || '').trim(),
          });
          form.replaceWith(components.emptyState(
            'Demande envoyée',
            'Le propriétaire a reçu votre demande. Suivez son réponse dans votre espace personnel.',
            '<a class="button" href="#/espace?onglet=visites">Voir mes demandes</a>',
          ));
          IMMO.toast('Demande de visite envoyée.', 'success');
        } catch (error) {
          if (feedback) {
            feedback.innerHTML = `<p class="form-error">${escape(IMMO.errorMessage(error))}</p>`;
          }
          IMMO.setBusy(form, false);
        }
      });
    },
  };
})(window.IMMO);
