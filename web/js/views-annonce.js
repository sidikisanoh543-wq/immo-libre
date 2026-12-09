/* Publication et modification d'une annonce, avec gestion des photos. */
window.IMMO = window.IMMO || {};
window.IMMO.views = window.IMMO.views || {};

(function (IMMO) {
  'use strict';

  const escape = IMMO.escape;
  const components = IMMO.components;

  function listingForm(listing) {
    const reference = IMMO.state.reference || { propertyTypes: [] };
    const value = (key, fallback) => (listing && listing[key] !== null && listing[key] !== undefined ? listing[key] : fallback);

    const typeOptions = reference.propertyTypes.map((type) => {
      const selected = value('propertyType', '') === type.id ? ' selected' : '';
      return `<option value="${escape(type.id)}"${selected}>${escape(type.label)}</option>`;
    }).join('');

    return `
      <form id="formulaire-annonce" class="stack">
        <div class="field">
          <label for="annonce-titre">Titre de l'annonce</label>
          <input id="annonce-titre" name="title" type="text" required minlength="5" maxlength="120"
            value="${escape(value('title', ''))}" placeholder="Ex. Appartement 3 pièces lumineux à Kipé">
        </div>

        <div class="field">
          <label for="annonce-description">Description</label>
          <textarea id="annonce-description" name="description" required minlength="20" maxlength="2000"
            placeholder="Décrivez le logement, l'étage, les équipements, la proximité des transports…">${escape(value('description', ''))}</textarea>
        </div>

        <div class="form-grid">
          ${components.locationFields({
            prefix: 'annonce',
            values: {
              region: value('region', ''),
              prefecture: value('prefecture', ''),
              commune: value('commune', ''),
            },
            placeholders: {
              region: 'Choisissez une région',
              prefecture: 'Choisissez une préfecture ou une ville',
              commune: 'Choisissez une commune',
            },
            required: true,
          })}
          <div class="field">
            <label for="annonce-quartier">Quartier</label>
            <input id="annonce-quartier" name="quartier" type="text" required minlength="2" maxlength="80"
              value="${escape(value('quartier', ''))}" placeholder="Ex. Kipé">
          </div>
          <div class="field">
            <label for="annonce-type">Type de logement</label>
            <select id="annonce-type" name="propertyType" required>${typeOptions}</select>
          </div>
          <div class="field">
            <label for="annonce-prix">Loyer mensuel (GNF)</label>
            <input id="annonce-prix" name="priceGnf" type="number" required min="1" max="500000000" step="1"
              value="${escape(value('priceGnf', ''))}" placeholder="Ex. 1500000">
          </div>
          <div class="field">
            <label for="annonce-chambres">Chambres</label>
            <input id="annonce-chambres" name="bedrooms" type="number" required min="0" max="30" value="${escape(value('bedrooms', 1))}">
          </div>
          <div class="field">
            <label for="annonce-sdb">Salles de bain</label>
            <input id="annonce-sdb" name="bathrooms" type="number" required min="0" max="30" value="${escape(value('bathrooms', 1))}">
          </div>
          <div class="field">
            <label for="annonce-surface">Surface (m²)</label>
            <input id="annonce-surface" name="areaM2" type="number" min="1" max="20000" value="${escape(value('areaM2', ''))}" placeholder="Facultatif">
          </div>
        </div>

        <div class="field">
          <label for="annonce-telephone">Numéro de téléphone</label>
          <input id="annonce-telephone" name="contactPhone" type="tel" required
            value="${escape(value('contactPhone', ''))}" placeholder="+224 620 00 00 00">
          <span class="field-hint">Ce numéro sera affiché sur l'annonce pour que les candidats puissent vous appeler.</span>
        </div>

        <label class="checkbox-field">
          <input type="checkbox" name="whatsapp" ${value('whatsapp', true) ? 'checked' : ''}>
          <span>Disponible sur WhatsApp</span>
        </label>

        <label class="checkbox-field">
          <input type="checkbox" name="furnished" ${value('furnished', false) ? 'checked' : ''}>
          <span>Logement meublé</span>
        </label>

        <div id="annonce-retour"></div>
        <div class="button-row">
          <button class="button" type="submit">${listing ? 'Enregistrer les modifications' : "Publier l'annonce"}</button>
          <a class="button button-secondary" href="#/espace?onglet=annonces">Annuler</a>
        </div>
      </form>`;
  }

  function readPayload(form) {
    const data = new FormData(form);
    const area = String(data.get('areaM2') || '').trim();
    return {
      title: String(data.get('title') || '').trim(),
      description: String(data.get('description') || '').trim(),
      region: String(data.get('region') || ''),
      prefecture: String(data.get('prefecture') || ''),
      commune: String(data.get('commune') || ''),
      quartier: String(data.get('quartier') || '').trim(),
      propertyType: String(data.get('propertyType') || ''),
      priceGnf: Number(data.get('priceGnf')),
      bedrooms: Number(data.get('bedrooms')),
      bathrooms: Number(data.get('bathrooms')),
      areaM2: area === '' ? null : Number(area),
      furnished: data.get('furnished') !== null,
      contactPhone: String(data.get('contactPhone') || '').trim(),
      whatsapp: data.get('whatsapp') !== null,
    };
  }

  function photosPanel(listing) {
    const entries = listing.photoEntries || [];
    const limits = (IMMO.state.reference && IMMO.state.reference.limits) || {};
    const maxPhotos = limits.maxPhotos || 8;
    const maxMb = Math.round((limits.maxPhotoBytes || 5 * 1024 * 1024) / (1024 * 1024));
    const accept = (limits.photoTypes || ['image/jpeg', 'image/png', 'image/webp']).join(',');

    const grid = entries.length
      ? `<div class="photo-grid">${entries.map((entry) => `
          <figure class="photo-item">
            <img src="${escape(entry.url)}" alt="" loading="lazy">
            <button class="button button-danger button-small" type="button" data-remove-photo="${escape(entry.id)}" aria-label="Supprimer cette photo">Supprimer</button>
          </figure>`).join('')}</div>`
      : '<p class="muted">Aucune photo pour le moment.</p>';

    const upload = entries.length >= maxPhotos
      ? `<p class="form-note">Vous avez atteint la limite de ${maxPhotos} photos.</p>`
      : `<form id="formulaire-photo" class="stack">
           <div class="field">
             <label for="annonce-photo">Ajouter une photo</label>
             <input id="annonce-photo" name="photo" type="file" accept="${escape(accept)}" required>
             <span class="field-hint">JPEG, PNG ou WebP — ${maxMb} Mo maximum par photo. La photo est automatiquement allégée pour un affichage rapide sur mobile.</span>
           </div>
           <div id="photo-retour"></div>
           <button class="button button-secondary" type="submit">Envoyer la photo</button>
         </form>`;

    return `
      <section class="panel">
        <h2>Photos (${entries.length}/${maxPhotos})</h2>
        ${grid}
        ${upload}
      </section>`;
  }

  function ownerGuard() {
    return `
      <div class="container">
        <div class="panel">
          <h1>Publication réservée</h1>
          <p class="muted">Seuls les comptes propriétaire, agence et administration peuvent publier des annonces.</p>
          <p><a class="button" href="#/inscription">Créer un compte propriétaire</a></p>
        </div>
      </div>`;
  }

  IMMO.views.publier = {
    title: 'Publier une annonce — IMMO LIBRE',
    requires: 'owner',

    async render() {
      if (!IMMO.state.online) return ownerGuard();
      const direct = IMMO.isAdmin();
      const intro = direct
        ? "Votre annonce sera publiée immédiatement, sans étape de vérification. Vous pourrez ajouter des photos juste après."
        : "Votre annonce sera examinée par un administrateur avant d'être publiée. Vous pourrez ajouter des photos juste après.";
      return `
        <div class="container">
          <h1>Publier une annonce</h1>
          <p class="muted">${intro}</p>
          <section class="panel">
            ${listingForm(null)}
          </section>
        </div>`;
    },

    mount(root) {
      components.bindLocationFields(root);
      const form = IMMO.query('#formulaire-annonce', root);
      if (!form) return;

      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        const feedback = IMMO.query('#annonce-retour', root);
        IMMO.setBusy(form, true, 'Publication…');
        try {
          const created = await IMMO.api.createListing(readPayload(form));
          IMMO.toast(IMMO.isAdmin() ? 'Annonce publiée. Ajoutez vos photos.' : 'Annonce enregistrée. Ajoutez vos photos.', 'success');
          IMMO.navigate(`/modifier/${created.id}`);
        } catch (error) {
          feedback.innerHTML = `<p class="form-error">${escape(IMMO.errorMessage(error))}</p>`;
          IMMO.setBusy(form, false);
        }
      });
    },
  };

  IMMO.views.modifier = {
    title: "Modifier l'annonce — IMMO LIBRE",
    requires: 'owner',

    async render(ctx) {
      if (!IMMO.state.online) return ownerGuard();

      let listing = null;
      let failure = null;
      try {
        listing = await IMMO.api.listing(ctx.id);
      } catch (error) {
        failure = error;
      }

      if (failure) {
        return `
          <div class="container">
            <p><a href="#/espace?onglet=annonces">← Retour à mes annonces</a></p>
            ${components.errorState(IMMO.errorMessage(failure))}
          </div>`;
      }

      if (!listing.isOwner) {
        return `
          <div class="container">
            <div class="panel">
              <h1>Modification non autorisée</h1>
              <p class="muted">Vous ne pouvez modifier que vos propres annonces.</p>
              <p><a class="button" href="#/espace?onglet=annonces">Mes annonces</a></p>
            </div>
          </div>`;
      }

      const statusNote = listing.status === 'published'
        ? (IMMO.isAdmin()
          ? '<p class="form-note">Cette annonce est publiée et le reste après modification.</p>'
          : '<p class="form-note">Cette annonce est publiée. Toute modification la renverra en vérification avant republication.</p>')
        : '';
      const rejection = listing.rejectionReason
        ? `<p class="form-error">Motif du refus : ${escape(listing.rejectionReason)}</p>`
        : '';

      return `
        <div class="container">
          <p><a href="#/espace?onglet=annonces">← Retour à mes annonces</a></p>
          <h1>Modifier l'annonce</h1>
          <div class="badge-row" style="margin-bottom: var(--gap-sm);">${components.statusBadge(listing.status)}</div>
          ${rejection}
          ${statusNote}
          <section class="panel">
            ${listingForm(listing)}
          </section>
          ${photosPanel(listing)}
          <section class="panel">
            <h2>Supprimer l'annonce</h2>
            <p class="muted">L'annonce disparaîtra du site. Cette action est définitive.</p>
            <button class="button button-danger" type="button" data-remove-listing="${escape(listing.id)}">Supprimer cette annonce</button>
          </section>
        </div>`;
    },

    mount(root, ctx) {
      components.bindLocationFields(root);
      const form = IMMO.query('#formulaire-annonce', root);
      if (form) {
        form.addEventListener('submit', async (event) => {
          event.preventDefault();
          const feedback = IMMO.query('#annonce-retour', root);
          IMMO.setBusy(form, true, 'Enregistrement…');
          try {
            await IMMO.api.updateListing(ctx.id, readPayload(form));
            IMMO.toast(IMMO.isAdmin() ? 'Annonce mise à jour.' : 'Annonce mise à jour et renvoyée en vérification.', 'success');
            IMMO.navigate('/espace?onglet=annonces');
          } catch (error) {
            feedback.innerHTML = `<p class="form-error">${escape(IMMO.errorMessage(error))}</p>`;
            IMMO.setBusy(form, false);
          }
        });
      }

      const photoForm = IMMO.query('#formulaire-photo', root);
      if (photoForm) {
        photoForm.addEventListener('submit', async (event) => {
          event.preventDefault();
          const input = IMMO.query('#annonce-photo', root);
          const selected = input && input.files ? input.files[0] : null;
          if (!selected) return;

          const limits = (IMMO.state.reference && IMMO.state.reference.limits) || {};
          const allowed = limits.photoTypes || ['image/jpeg', 'image/png', 'image/webp'];
          const maxBytes = limits.maxPhotoBytes || 5 * 1024 * 1024;
          const feedback = IMMO.query('#photo-retour', root);

          if (!allowed.includes(selected.type)) {
            feedback.innerHTML = '<p class="form-error">Formats acceptés : JPEG, PNG ou WebP.</p>';
            return;
          }

          IMMO.setBusy(photoForm, true, 'Envoi…');
          let file = selected;
          try {
            file = await IMMO.compressPhoto(selected);
          } catch {
            // La compression est un confort : le fichier d'origine est envoyé tel quel.
          }

          if (file.size > maxBytes) {
            feedback.innerHTML = `<p class="form-error">Le fichier dépasse ${Math.round(maxBytes / (1024 * 1024))} Mo.</p>`;
            IMMO.setBusy(photoForm, false);
            return;
          }

          try {
            await IMMO.api.uploadPhoto(ctx.id, file);
            IMMO.toast('Photo ajoutée.', 'success');
            IMMO.refresh();
          } catch (error) {
            feedback.innerHTML = `<p class="form-error">${escape(IMMO.errorMessage(error))}</p>`;
            IMMO.setBusy(photoForm, false);
          }
        });
      }

      IMMO.queryAll('[data-remove-photo]', root).forEach((button) => {
        button.addEventListener('click', async () => {
          button.disabled = true;
          try {
            await IMMO.api.removePhoto(button.dataset.removePhoto);
            IMMO.toast('Photo supprimée.', 'success');
            IMMO.refresh();
          } catch (error) {
            IMMO.toast(IMMO.errorMessage(error), 'error');
            button.disabled = false;
          }
        });
      });

      const removeButton = IMMO.query('[data-remove-listing]', root);
      if (removeButton) {
        removeButton.addEventListener('click', async () => {
          if (!window.confirm('Supprimer définitivement cette annonce ?')) return;
          removeButton.disabled = true;
          try {
            await IMMO.api.removeListing(removeButton.dataset.removeListing);
            IMMO.toast('Annonce supprimée.', 'success');
            IMMO.navigate('/espace?onglet=annonces');
          } catch (error) {
            IMMO.toast(IMMO.errorMessage(error), 'error');
            removeButton.disabled = false;
          }
        });
      }
    },
  };
})(window.IMMO);
