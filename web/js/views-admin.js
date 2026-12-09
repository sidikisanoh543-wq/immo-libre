/* Tableau de bord d'administration : vérification des annonces et gestion des comptes. */
window.IMMO = window.IMMO || {};
window.IMMO.views = window.IMMO.views || {};

(function (IMMO) {
  'use strict';

  const escape = IMMO.escape;
  const components = IMMO.components;

  const TABS = [
    ['vue', "Vue d'ensemble"],
    ['annonces', 'Annonces'],
    ['utilisateurs', 'Utilisateurs'],
  ];

  const STATUS_FILTERS = [
    ['', 'Toutes'],
    ['pending', 'À vérifier'],
    ['published', 'Publiées'],
    ['rejected', 'Refusées'],
  ];

  function tabBar(current) {
    return `
      <div class="tabs" role="tablist">
        ${TABS.map(([id, label]) => `
          <a class="tab" role="tab" href="#/admin?onglet=${escape(id)}" aria-selected="${id === current ? 'true' : 'false'}">${escape(label)}</a>`).join('')}
      </div>`;
  }

  function stat(value, label) {
    return `<div class="stat"><span class="stat-value">${escape(value)}</span><span class="stat-label">${escape(label)}</span></div>`;
  }

  function overviewPanel(overview) {
    const pending = overview.listings.byStatus.pending || 0;
    return `
      <section class="panel">
        <h2>Vue d'ensemble</h2>
        <div class="stat-grid">
          ${stat(overview.users.total, 'comptes')}
          ${stat(overview.listings.total, 'annonces')}
          ${stat(pending, 'annonces à vérifier')}
          ${stat(overview.visits.total, 'demandes de visite')}
          ${stat(overview.subscriptions.total, 'abonnements enregistrés')}
        </div>
        <p class="small muted" style="margin-top: var(--gap);">
          Comptes par rôle : ${escape(Object.entries(overview.users.byRole).map(([role, count]) => `${IMMO.roleLabel(role)} ${count}`).join(' · ') || 'aucun')}
        </p>
        <p class="small muted">
          Annonces de démonstration : ${escape(overview.listings.demo)} — comptes suspendus : ${escape(overview.users.suspended)}
        </p>
        ${overview.listings.demo === 0 ? `
          <form id="formulaire-demo" class="stack" style="margin-top: var(--gap-sm);">
            <p class="small muted">Aucune annonce fictive n'est présente. Vous pouvez ajouter le jeu de démonstration, clairement identifié comme fictif.</p>
            <button class="button button-secondary button-small" type="submit">Ajouter les annonces de démonstration</button>
          </form>` : ''}
      </section>`;
  }

  function listingsPanel(listings, status) {
    const filterLinks = STATUS_FILTERS.map(([value, label]) => {
      const href = value ? `#/admin?onglet=annonces&statut=${encodeURIComponent(value)}` : '#/admin?onglet=annonces';
      const current = (status || '') === value;
      return `<a class="button button-secondary button-small" href="${escape(href)}" ${current ? 'aria-current="true"' : ''}>${escape(label)}</a>`;
    }).join('');

    const rows = listings.map((listing) => {
      const photo = listing.photos && listing.photos[0];
      const owner = listing.owner ? listing.owner.name : '—';
      const canVerify = ['pending', 'rejected'].includes(listing.status);
      const canReject = ['pending', 'published'].includes(listing.status);

      const actions = `
        <div class="stack">
          ${canVerify ? `<button class="button button-positive button-small" type="button" data-verify="${escape(listing.id)}">Vérifier et publier</button>` : ''}
          <button class="button button-secondary button-small" type="button" data-badge-listing="${escape(listing.id)}" data-verified="${listing.badgeVerified ? 'true' : 'false'}">
            ${listing.badgeVerified ? 'Retirer le badge « Vérifié »' : 'Attribuer le badge « Vérifié »'}
          </button>
          ${canReject ? `
            <details>
              <summary class="button button-danger button-small">Refuser</summary>
              <form class="stack" data-reject="${escape(listing.id)}" style="margin-top: 8px;">
                <label class="field-hint" for="motif-${escape(listing.id)}">Motif du refus</label>
                <input id="motif-${escape(listing.id)}" name="reason" type="text" required minlength="5" maxlength="500" placeholder="Ex. photos manquantes">
                <button class="button button-danger button-small" type="submit">Confirmer</button>
              </form>
            </details>` : ''}
        </div>`;

      return `
        <tr>
          <td>
            <div class="item-thumb" style="width: 96px; height: 68px; margin-bottom: 6px;">
              ${photo ? `<img src="${escape(photo)}" alt="" loading="lazy">` : ''}
            </div>
            <a href="#/logement/${escape(listing.id)}"><strong>${escape(listing.title)}</strong></a>
            ${listing.isDemo ? '<div><span class="badge badge-demo">Annonce fictive</span></div>' : ''}
            ${listing.badgeVerified ? `<div>${components.trustBadge()}</div>` : ''}
          </td>
          <td>${escape(owner)}${listing.owner && listing.owner.verified ? ` ${components.trustBadge()}` : ''}<br><span class="small muted">${escape(IMMO.roleLabel(listing.ownerRole))}</span></td>
          <td>${escape(listing.region)}<br><span class="small muted">${escape(IMMO.placeLine(listing))}</span></td>
          <td>${escape(IMMO.formatGnf(listing.priceGnf))}</td>
          <td>
            ${components.statusBadge(listing.status)}
            ${listing.rejectionReason ? `<p class="small muted">${escape(listing.rejectionReason)}</p>` : ''}
          </td>
          <td>${actions}</td>
        </tr>`;
    }).join('');

    return `
      <section class="panel">
        <div class="panel-header">
          <h2>Annonces</h2>
          <div class="button-row">${filterLinks}</div>
        </div>
        ${listings.length ? `
          <div class="table-wrap">
            <table>
              <thead>
                <tr><th>Annonce</th><th>Propriétaire</th><th>Localisation</th><th>Loyer</th><th>Statut</th><th>Actions</th></tr>
              </thead>
              <tbody>${rows}</tbody>
            </table>
          </div>` : components.emptyState('Aucune annonce dans cette catégorie', 'Changez de filtre pour afficher d\'autres annonces.')}
      </section>`;
  }

  function usersPanel(users, currentUserId) {
    const rows = users.map((user) => {
      const self = user.id === currentUserId;
      const actions = [];
      if (self) {
        actions.push('<span class="small muted">Votre compte</span>');
      } else {
        actions.push(`<button class="button button-secondary button-small" type="button" data-toggle-user="${escape(user.id)}" data-active="${user.isActive ? 'true' : 'false'}">
             ${user.isActive ? 'Suspendre' : 'Réactiver'}
           </button>`);
        if (user.role !== 'admin' && user.isActive) {
          actions.push(`<button class="button button-secondary button-small" type="button" data-grant-admin="${escape(user.id)}">
               Nommer administrateur
             </button>`);
        }
      }
      actions.push(`<button class="button button-secondary button-small" type="button" data-badge-user="${escape(user.id)}" data-verified="${user.badgeVerified ? 'true' : 'false'}">
           ${user.badgeVerified ? 'Retirer le badge « Vérifié »' : 'Attribuer le badge « Vérifié »'}
         </button>`);
      return `
        <tr>
          <td><strong>${escape(user.fullName)}</strong>${user.companyName ? `<br><span class="small muted">${escape(user.companyName)}</span>` : ''}</td>
          <td>${escape(user.email)}</td>
          <td>${escape(IMMO.roleLabel(user.role))}</td>
          <td>
            ${user.isActive ? '<span class="badge badge-verified">Actif</span>' : '<span class="badge badge-status" data-status="rejected">Suspendu</span>'}
            ${user.badgeVerified ? ` ${components.trustBadge()}` : ''}
          </td>
          <td><div class="button-row">${actions.join('')}</div></td>
        </tr>`;
    }).join('');

    return `
      <section class="panel">
        <h2>Utilisateurs</h2>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Nom</th><th>E-mail</th><th>Rôle</th><th>Statut</th><th>Action</th></tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </section>`;
  }

  IMMO.views.admin = {
    title: 'Administration — IMMO LIBRE',
    requires: 'admin',

    async render(ctx) {
      const requested = ctx.params.get('onglet');
      const tab = TABS.some(([id]) => id === requested) ? requested : 'vue';
      const status = ctx.params.get('statut') || '';

      let panel = '';
      if (tab === 'vue') {
        panel = overviewPanel(await IMMO.api.adminOverview());
      } else if (tab === 'annonces') {
        panel = listingsPanel(await IMMO.api.adminListings(status), status);
      } else {
        panel = usersPanel(await IMMO.api.adminUsers(), IMMO.state.user.id);
      }

      return `
        <div class="container">
          <div class="panel-header">
            <h1>Administration</h1>
            <a class="button button-positive" href="#/publier">Publier une annonce</a>
          </div>
          <p class="muted">Vérifiez les annonces avant publication et gérez les comptes.</p>
          ${tabBar(tab)}
          ${panel}
        </div>`;
    },

    mount(root) {
      IMMO.queryAll('[data-verify]', root).forEach((button) => {
        button.addEventListener('click', async () => {
          button.disabled = true;
          try {
            await IMMO.api.adminVerify(button.dataset.verify);
            IMMO.toast('Annonce vérifiée et publiée.', 'success');
            IMMO.refresh();
          } catch (error) {
            IMMO.toast(IMMO.errorMessage(error), 'error');
            button.disabled = false;
          }
        });
      });

      IMMO.queryAll('[data-reject]', root).forEach((form) => {
        form.addEventListener('submit', async (event) => {
          event.preventDefault();
          const reason = String(new FormData(form).get('reason') || '').trim();
          IMMO.setBusy(form, true);
          try {
            await IMMO.api.adminReject(form.dataset.reject, reason);
            IMMO.toast('Annonce refusée.', 'success');
            IMMO.refresh();
          } catch (error) {
            IMMO.toast(IMMO.errorMessage(error), 'error');
            IMMO.setBusy(form, false);
          }
        });
      });

      IMMO.queryAll('[data-badge-listing]', root).forEach((button) => {
        button.addEventListener('click', async () => {
          const verified = button.dataset.verified !== 'true';
          button.disabled = true;
          try {
            await IMMO.api.adminSetListingBadge(button.dataset.badgeListing, verified);
            IMMO.toast(verified ? 'Badge « Vérifié » attribué à l\'annonce.' : 'Badge « Vérifié » retiré de l\'annonce.', 'success');
            IMMO.refresh();
          } catch (error) {
            IMMO.toast(IMMO.errorMessage(error), 'error');
            button.disabled = false;
          }
        });
      });

      IMMO.queryAll('[data-badge-user]', root).forEach((button) => {
        button.addEventListener('click', async () => {
          const verified = button.dataset.verified !== 'true';
          button.disabled = true;
          try {
            await IMMO.api.adminSetUserBadge(button.dataset.badgeUser, verified);
            IMMO.toast(verified ? 'Badge « Vérifié » attribué au compte.' : 'Badge « Vérifié » retiré du compte.', 'success');
            IMMO.refresh();
          } catch (error) {
            IMMO.toast(IMMO.errorMessage(error), 'error');
            button.disabled = false;
          }
        });
      });

      IMMO.queryAll('[data-toggle-user]', root).forEach((button) => {
        button.addEventListener('click', async () => {
          const active = button.dataset.active === 'true';
          button.disabled = true;
          try {
            await IMMO.api.adminSetUserActive(button.dataset.toggleUser, !active);
            IMMO.toast(active ? 'Compte suspendu.' : 'Compte réactivé.', 'success');
            IMMO.refresh();
          } catch (error) {
            IMMO.toast(IMMO.errorMessage(error), 'error');
            button.disabled = false;
          }
        });
      });

      IMMO.queryAll('[data-grant-admin]', root).forEach((button) => {
        button.addEventListener('click', async () => {
          if (!window.confirm("Ce compte pourra vérifier les annonces et gérer tous les comptes. Confirmer ?")) return;
          button.disabled = true;
          try {
            await IMMO.api.adminGrantAdmin(button.dataset.grantAdmin);
            IMMO.toast('Compte nommé administrateur.', 'success');
            IMMO.refresh();
          } catch (error) {
            IMMO.toast(IMMO.errorMessage(error), 'error');
            button.disabled = false;
          }
        });
      });

      const demoForm = IMMO.query('#formulaire-demo', root);
      if (demoForm) {
        demoForm.addEventListener('submit', async (event) => {
          event.preventDefault();
          IMMO.setBusy(demoForm, true, 'Ajout…');
          try {
            const result = await IMMO.api.adminSeedDemo();
            IMMO.toast(`${result.created} annonces fictives ajoutées.`, 'success');
            IMMO.refresh();
          } catch (error) {
            IMMO.toast(IMMO.errorMessage(error), 'error');
            IMMO.setBusy(demoForm, false);
          }
        });
      }
    },
  };
})(window.IMMO);
