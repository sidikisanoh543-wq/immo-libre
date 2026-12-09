/* Espace personnel : profil, annonces publiées, demandes de visite et abonnement. */
window.IMMO = window.IMMO || {};
window.IMMO.views = window.IMMO.views || {};

(function (IMMO) {
  'use strict';

  const escape = IMMO.escape;
  const components = IMMO.components;

  function tabsFor(user) {
    if (user.role === 'proprietaire' || user.role === 'agence') {
      return [
        ['annonces', 'Mes annonces'],
        ['recues', 'Demandes reçues'],
        ['abonnement', 'Abonnement'],
        ['profil', 'Mon profil'],
      ];
    }
    if (user.role === 'admin') {
      return [
        ['annonces', 'Mes annonces'],
        ['recues', 'Demandes reçues'],
        ['profil', 'Mon profil'],
      ];
    }
    if (user.role === 'locataire') {
      return [
        ['visites', 'Mes demandes de visite'],
        ['profil', 'Mon profil'],
      ];
    }
    return [['profil', 'Mon profil']];
  }

  function tabBar(tabs, current) {
    return `
      <div class="tabs" role="tablist">
        ${tabs.map(([id, label]) => `
          <a class="tab" role="tab" href="#/espace?onglet=${escape(id)}" aria-selected="${id === current ? 'true' : 'false'}">${escape(label)}</a>`).join('')}
      </div>`;
  }

  function profilePanel(user) {
    const company = user.role === 'agence'
      ? `<div class="field">
           <label for="profil-agence">Nom de l'agence</label>
           <input id="profil-agence" name="companyName" type="text" required maxlength="120" value="${escape(user.companyName || '')}">
         </div>`
      : '';

    return `
      <section class="panel">
        <h2>Mon profil</h2>
        <p class="muted">Compte ${escape(IMMO.roleLabel(user.role).toLowerCase())} — ${escape(user.email)}</p>
        <form id="formulaire-profil" class="stack">
          <div class="form-grid">
            <div class="field">
              <label for="profil-nom">Nom complet</label>
              <input id="profil-nom" name="fullName" type="text" required minlength="2" maxlength="120" value="${escape(user.fullName)}">
            </div>
            <div class="field">
              <label for="profil-telephone">Téléphone</label>
              <input id="profil-telephone" name="phone" type="tel" placeholder="+224 620 00 00 00" value="${escape(user.phone || '')}">
            </div>
            ${company}
          </div>
          <div id="profil-retour"></div>
          <button class="button" type="submit">Enregistrer</button>
        </form>
      </section>`;
  }

  function myListingsPanel(listings) {
    if (!listings.length) {
      return components.emptyState(
        "Vous n'avez pas encore d'annonce",
        IMMO.isAdmin()
          ? 'Publiez votre premier logement : il apparaîtra immédiatement sur le site.'
          : 'Publiez votre premier logement : il sera vérifié avant d\'apparaître publiquement.',
        '<a class="button" href="#/publier">Publier une annonce</a>',
      );
    }

    const items = listings.map((listing) => {
      const photo = listing.photos && listing.photos[0];
      const rejection = listing.rejectionReason
        ? `<p class="small form-error">Motif du refus : ${escape(listing.rejectionReason)}</p>`
        : '';
      return `
        <li class="item">
          <div class="item-thumb">${photo ? `<img src="${escape(photo)}" alt="" loading="lazy">` : ''}</div>
          <div>
            <div class="badge-row">
              ${components.statusBadge(listing.status)}
              ${listing.isDemo ? '<span class="badge badge-demo">Annonce fictive</span>' : ''}
            </div>
            <h3><a href="#/logement/${escape(listing.id)}">${escape(listing.title)}</a></h3>
            <p class="small muted">${escape(listing.region)} · ${escape(IMMO.placeLine(listing))} — ${escape(IMMO.formatGnf(listing.priceGnf))} par mois</p>
            ${rejection}
          </div>
          <div class="item-actions">
            <a class="button button-secondary button-small" href="#/modifier/${escape(listing.id)}">Modifier</a>
            <button class="button button-danger button-small" type="button" data-remove-listing="${escape(listing.id)}">Supprimer</button>
          </div>
        </li>`;
    }).join('');

    return `
      <section class="panel">
        <div class="panel-header">
          <h2>Mes annonces</h2>
          <a class="button" href="#/publier">Publier une annonce</a>
        </div>
        <ul class="item-list">${items}</ul>
      </section>`;
  }

  function receivedVisitsPanel(visits) {
    if (!visits.length) {
      return components.emptyState('Aucune demande reçue', 'Les demandes de visite de vos logements apparaîtront ici.');
    }

    const items = visits.map((visit) => {
      const pending = visit.status === 'pending';
      const actions = pending
        ? `<form class="stack" data-visit-form="${escape(visit.id)}">
             <div class="field">
               <label for="note-${escape(visit.id)}">Note pour le locataire (facultatif)</label>
               <input id="note-${escape(visit.id)}" name="ownerNote" type="text" maxlength="500" placeholder="Ex. Rendez-vous à 10 h devant l'immeuble">
             </div>
             <div class="button-row">
               <button class="button button-positive button-small" type="submit" data-status="accepted">Accepter</button>
               <button class="button button-danger button-small" type="submit" data-status="declined">Refuser</button>
             </div>
           </form>`
        : `<p class="small muted">${escape(visit.ownerNote || 'Aucune note transmise.')}</p>`;

      return `
        <li class="item item--text">
          <div>
            <div class="badge-row"><span class="badge badge-status" data-status="${escape(visit.status)}">${escape(IMMO.visitStatusLabel(visit.status))}</span></div>
            <h3>${escape(visit.listing ? visit.listing.title : 'Annonce supprimée')}</h3>
            <p class="small muted">${escape(visit.tenant.name)} — ${escape(visit.tenant.phone)}</p>
            <p class="small">Visite souhaitée le ${escape(IMMO.formatDate(visit.preferredDate))}</p>
            <p class="small">« ${escape(visit.message)} »</p>
          </div>
          <div>${actions}</div>
        </li>`;
    }).join('');

    return `
      <section class="panel">
        <h2>Demandes reçues</h2>
        <ul class="item-list">${items}</ul>
      </section>`;
  }

  function myVisitsPanel(visits) {
    if (!visits.length) {
      return components.emptyState(
        'Aucune demande de visite',
        'Parcourez les logements et demandez une visite directement depuis une annonce.',
        '<a class="button" href="#/recherche">Rechercher un logement</a>',
      );
    }

    const items = visits.map((visit) => {
      const cancel = visit.status === 'pending'
        ? `<button class="button button-danger button-small" type="button" data-cancel-visit="${escape(visit.id)}">Annuler</button>`
        : '';
      return `
        <li class="item item--text">
          <div>
            <div class="badge-row"><span class="badge badge-status" data-status="${escape(visit.status)}">${escape(IMMO.visitStatusLabel(visit.status))}</span></div>
            <h3>${visit.listing ? `<a href="#/logement/${escape(visit.listing.id)}">${escape(visit.listing.title)}</a>` : 'Annonce supprimée'}</h3>
            <p class="small muted">Visite souhaitée le ${escape(IMMO.formatDate(visit.preferredDate))}</p>
            <p class="small">« ${escape(visit.message)} »</p>
            ${visit.ownerNote ? `<p class="small form-note">Réponse du propriétaire : ${escape(visit.ownerNote)}</p>` : ''}
          </div>
          <div class="item-actions">${cancel}</div>
        </li>`;
    }).join('');

    return `
      <section class="panel">
        <h2>Mes demandes de visite</h2>
        <ul class="item-list">${items}</ul>
      </section>`;
  }

  function subscriptionPanel(state) {
    const current = state.subscription;
    const currentLine = current
      ? `<p>Formule retenue : <strong>${escape(planName(state.plans, current.planId))}</strong> — statut : ${escape(subscriptionStatusLabel(current.status))}${current.provider ? ` — moyen envisagé : ${escape(providerName(state.providers, current.provider))}` : ''}.</p>`
      : '<p class="muted">Aucune formule retenue pour le moment.</p>';

    const plans = state.plans.map((plan, index) => `
      <label class="checkbox-field">
        <input type="radio" name="planId" value="${escape(plan.id)}" ${index === 0 ? 'checked' : ''}>
        <span><strong>${escape(plan.name)}</strong> — ${plan.priceGnf === 0 ? 'Gratuit' : `${escape(IMMO.formatGnf(plan.priceGnf))} par mois`}${plan.note ? ` (${escape(plan.note)})` : ''}<br>
        <span class="field-hint">${escape(plan.summary)}</span></span>
      </label>`).join('');

    const providers = state.providers.map((provider) => `
      <option value="${escape(provider.id)}">${escape(provider.name)}</option>`).join('');

    return `
      <section class="panel">
        <h2>Abonnement</h2>
        ${currentLine}
        <form id="formulaire-abonnement" class="stack">
          <fieldset class="field">
            <legend>Choisir une formule</legend>
            <div class="stack">${plans}</div>
          </fieldset>
          <div class="field">
            <label for="abonnement-moyen">Moyen de paiement envisagé</label>
            <select id="abonnement-moyen" name="provider">
              <option value="">Je choisirai plus tard</option>
              ${providers}
            </select>
          </div>
          <p class="form-note">
            Aucun paiement n'est traité ni simulé : le choix est enregistré comme intention, en attente de l'intégration
            d'Orange Money et des cartes bancaires.
          </p>
          <div id="abonnement-retour"></div>
          <button class="button" type="submit">Enregistrer mon choix</button>
        </form>
      </section>`;
  }

  function planName(plans, id) {
    const plan = (plans || []).find((item) => item.id === id);
    return plan ? plan.name : id;
  }

  function providerName(providers, id) {
    const provider = (providers || []).find((item) => item.id === id);
    return provider ? provider.name : id;
  }

  function subscriptionStatusLabel(status) {
    const labels = {
      pending_payment: 'en attente de paiement',
      active: 'actif',
      expired: 'expiré',
      cancelled: 'annulé',
    };
    return labels[status] || status;
  }

  IMMO.views.espace = {
    title: 'Mon espace — IMMO LIBRE',
    requires: 'auth',

    async render(ctx) {
      const state = IMMO.state;
      if (!state.online) {
        return `
          <div class="container">
            <div class="panel">
              <h1>Espace personnel indisponible</h1>
              <p class="muted">L'aperçu statique ne dispose pas du serveur d'application.</p>
              <p><a class="button" href="#/recherche">Parcourir les annonces</a></p>
            </div>
          </div>`;
      }

      const user = state.user;
      const tabs = tabsFor(user);
      const requested = ctx.params.get('onglet');
      const tab = tabs.some(([id]) => id === requested) ? requested : tabs[0][0];

      let panel = '';
      if (tab === 'profil') {
        panel = profilePanel(user);
      } else if (tab === 'annonces') {
        panel = myListingsPanel(await IMMO.api.myListings());
      } else if (tab === 'recues') {
        panel = receivedVisitsPanel(await IMMO.api.receivedVisits());
      } else if (tab === 'visites') {
        panel = myVisitsPanel(await IMMO.api.myVisits());
      } else if (tab === 'abonnement') {
        panel = subscriptionPanel(await IMMO.api.subscription());
      }

      return `
        <div class="container">
          <h1>Bonjour, ${escape(user.fullName)}</h1>
          ${tabBar(tabs, tab)}
          ${panel}
        </div>`;
    },

    mount(root) {
      const profileForm = IMMO.query('#formulaire-profil', root);
      if (profileForm) {
        profileForm.addEventListener('submit', async (event) => {
          event.preventDefault();
          const data = new FormData(profileForm);
          const feedback = IMMO.query('#profil-retour', root);
          IMMO.setBusy(profileForm, true, 'Enregistrement…');
          try {
            const result = await IMMO.api.updateProfile({
              fullName: String(data.get('fullName') || '').trim(),
              phone: String(data.get('phone') || '').trim() || null,
              companyName: String(data.get('companyName') || '').trim() || null,
            });
            IMMO.setUser(result.user);
            IMMO.toast('Profil mis à jour.', 'success');
            IMMO.refresh();
          } catch (error) {
            feedback.innerHTML = `<p class="form-error">${escape(IMMO.errorMessage(error))}</p>`;
            IMMO.setBusy(profileForm, false);
          }
        });
      }

      IMMO.queryAll('[data-remove-listing]', root).forEach((button) => {
        button.addEventListener('click', async () => {
          if (!window.confirm("Supprimer cette annonce ? Elle disparaîtra du site.")) return;
          button.disabled = true;
          try {
            await IMMO.api.removeListing(button.dataset.removeListing);
            IMMO.toast('Annonce supprimée.', 'success');
            IMMO.refresh();
          } catch (error) {
            IMMO.toast(IMMO.errorMessage(error), 'error');
            button.disabled = false;
          }
        });
      });

      IMMO.queryAll('[data-visit-form]', root).forEach((form) => {
        form.addEventListener('submit', async (event) => {
          event.preventDefault();
          const status = event.submitter ? event.submitter.dataset.status : null;
          if (!status) return;
          const note = String(new FormData(form).get('ownerNote') || '').trim();
          IMMO.setBusy(form, true);
          try {
            await IMMO.api.updateVisit(form.dataset.visitForm, { status, ownerNote: note || null });
            IMMO.toast(status === 'accepted' ? 'Demande acceptée.' : 'Demande refusée.', 'success');
            IMMO.refresh();
          } catch (error) {
            IMMO.toast(IMMO.errorMessage(error), 'error');
            IMMO.setBusy(form, false);
          }
        });
      });

      IMMO.queryAll('[data-cancel-visit]', root).forEach((button) => {
        button.addEventListener('click', async () => {
          button.disabled = true;
          try {
            await IMMO.api.updateVisit(button.dataset.cancelVisit, { status: 'cancelled' });
            IMMO.toast('Demande annulée.', 'success');
            IMMO.refresh();
          } catch (error) {
            IMMO.toast(IMMO.errorMessage(error), 'error');
            button.disabled = false;
          }
        });
      });

      const subscriptionForm = IMMO.query('#formulaire-abonnement', root);
      if (subscriptionForm) {
        subscriptionForm.addEventListener('submit', async (event) => {
          event.preventDefault();
          const data = new FormData(subscriptionForm);
          const feedback = IMMO.query('#abonnement-retour', root);
          IMMO.setBusy(subscriptionForm, true, 'Enregistrement…');
          try {
            const result = await IMMO.api.choosePlan({
              planId: String(data.get('planId') || ''),
              provider: String(data.get('provider') || '') || null,
            });
            feedback.innerHTML = `<p class="form-success">Choix enregistré. Aucun paiement n'a été effectué.</p>`;
            IMMO.setBusy(subscriptionForm, false);
            if (result.subscription) IMMO.toast('Formule enregistrée.', 'success');
          } catch (error) {
            feedback.innerHTML = `<p class="form-error">${escape(IMMO.errorMessage(error))}</p>`;
            IMMO.setBusy(subscriptionForm, false);
          }
        });
      }
    },
  };
})(window.IMMO);
