/* Socle de l'interface : espace de noms, formatage, libellés et notifications. */
window.IMMO = window.IMMO || {};

(function (IMMO) {
  'use strict';

  const ROLE_LABELS = {
    locataire: 'Locataire',
    proprietaire: 'Propriétaire',
    agence: 'Agence immobilière',
    admin: 'Administrateur',
  };

  const TYPE_LABELS = {
    studio: 'Studio',
    appartement: 'Appartement',
    villa: 'Villa',
    maison: 'Maison',
    chambre: 'Chambre seule',
  };

  const LISTING_STATUS_LABELS = {
    pending: 'En attente de vérification',
    published: 'Publiée',
    rejected: 'Refusée',
    removed: 'Supprimée',
  };

  const VISIT_STATUS_LABELS = {
    pending: 'En attente',
    accepted: 'Acceptée',
    declined: 'Refusée',
    cancelled: 'Annulée',
  };

  const ERROR_MESSAGES = {
    invalid_email: 'Adresse e-mail invalide.',
    invalid_password: 'Le mot de passe doit contenir au moins 8 caractères.',
    invalid_admin_password: 'Le mot de passe administrateur doit contenir au moins 12 caractères.',
    invalid_setup_token: 'Jeton de configuration invalide.',
    invalid_name: 'Indiquez votre nom complet (2 caractères minimum).',
    invalid_phone: 'Numéro de téléphone invalide.',
    invalid_company: "Indiquez le nom de l'agence.",
    invalid_role: 'Choisissez un type de compte.',
    invalid_input: 'Les informations envoyées sont incomplètes.',
    invalid_title: 'Le titre doit contenir entre 5 et 120 caractères.',
    invalid_description: 'La description doit contenir entre 20 et 2000 caractères.',
    invalid_commune: 'Choisissez une commune de Conakry.',
    invalid_region: 'Choisissez une région de Guinée.',
    invalid_prefecture: 'Choisissez une préfecture ou une ville de cette région.',
    invalid_quartier: 'Indiquez le quartier (2 caractères minimum).',
    invalid_type: 'Choisissez un type de logement.',
    invalid_price: 'Indiquez un prix mensuel valide en francs guinéens.',
    invalid_bedrooms: 'Nombre de chambres invalide.',
    invalid_bathrooms: 'Nombre de salles de bain invalide.',
    invalid_area: 'Surface invalide.',
    invalid_furnished: 'Précisez si le logement est meublé.',
    invalid_contact_phone: 'Indiquez un numéro de téléphone valide pour cette annonce.',
    invalid_whatsapp: 'Précisez si ce numéro est joignable sur WhatsApp.',
    invalid_date: 'Choisissez une date de visite comprise entre aujourd’hui et six mois.',
    invalid_message: 'Votre message doit contenir entre 5 et 500 caractères.',
    invalid_note: 'La note est trop longue.',
    invalid_status: 'Statut demandé invalide.',
    invalid_photo_type: 'Formats acceptés : JPEG, PNG ou WebP.',
    invalid_size: 'Le fichier est trop volumineux (5 Mo maximum).',
    invalid_plan: 'Ce forfait ne correspond pas à votre type de compte.',
    invalid_provider: 'Moyen de paiement inconnu.',
    invalid_price_filter: 'Le filtre de prix est invalide.',
    invalid_pagination: 'Numéro de page invalide.',
    email_taken: 'Cette adresse e-mail est déjà utilisée.',
    invalid_credentials: 'Adresse e-mail ou mot de passe incorrect.',
    account_suspended: 'Ce compte a été suspendu par un administrateur.',
    login_required: 'Connectez-vous pour continuer.',
    forbidden: "Vous n'avez pas l'autorisation d'effectuer cette action.",
    rate_limited: 'Trop de tentatives. Réessayez dans quelques minutes.',
    not_found: "Ce contenu n'existe pas ou n'est plus disponible.",
    method_not_allowed: 'Action non autorisée.',
    origin_forbidden: 'Requête refusée : origine non reconnue.',
    payload_too_large: 'Les données envoyées sont trop volumineuses.',
    duplicate_request: 'Vous avez déjà une demande en attente pour ce logement.',
    photo_limit_reached: 'Nombre maximal de photos atteint pour cette annonce.',
    upload_pending: "Le fichier n'est pas encore disponible. Réessayez dans un instant.",
    invalid_upload: "Le fichier déposé n'a pas pu être validé.",
    storage_unavailable: 'Le service de stockage est momentanément indisponible.',
    write_conflict: "L'élément a été modifié entre-temps. Rechargez la page.",
    subscription_active: 'Un abonnement est déjà actif sur ce compte.',
    admin_exists: 'Un compte administrateur existe déjà.',
    already_admin: 'Ce compte est déjà administrateur.',
    bootstrap_not_configured: "La création du premier administrateur n'est pas configurée sur ce site.",
    demo_already_seeded: 'Des annonces de démonstration existent déjà.',
    service_unavailable: 'Le service est momentanément indisponible. Réessayez plus tard.',
    network: "Impossible de joindre le serveur d'application.",
  };

  IMMO.escape = function (value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  };

  IMMO.formatGnf = function (amount) {
    const value = Number(amount);
    if (!Number.isFinite(value)) return '—';
    return `${new Intl.NumberFormat('fr-FR').format(value)} GNF`;
  };

  IMMO.formatDate = function (value) {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '—';
    return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  };

  IMMO.formatDateTime = function (value) {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '—';
    return date.toLocaleString('fr-FR', {
      day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
    });
  };

  IMMO.roleLabel = (role) => ROLE_LABELS[role] || 'Compte';
  IMMO.typeLabel = (type) => TYPE_LABELS[type] || type || 'Logement';
  IMMO.listingStatusLabel = (status) => LISTING_STATUS_LABELS[status] || status || 'Inconnu';
  IMMO.visitStatusLabel = (status) => VISIT_STATUS_LABELS[status] || status || 'Inconnu';

  // Ligne courte de localisation : commune de Conakry ou préfecture, puis quartier.
  IMMO.placeLine = (listing) => `${listing.commune || listing.prefecture} · ${listing.quartier}`;

  IMMO.errorMessage = function (error) {
    const code = error && error.code;
    if (code && ERROR_MESSAGES[code]) return ERROR_MESSAGES[code];
    if (code) return `Une erreur est survenue (${code}).`;
    return "Une erreur inattendue s'est produite.";
  };

  IMMO.toast = function (message, tone) {
    const host = document.getElementById('notifications');
    if (!host) return;
    const item = document.createElement('p');
    item.className = 'toast';
    if (tone) item.dataset.tone = tone;
    item.textContent = message;
    host.append(item);
    window.setTimeout(() => item.remove(), 6000);
  };

  IMMO.query = (selector, root) => (root || document).querySelector(selector);
  IMMO.queryAll = (selector, root) => Array.from((root || document).querySelectorAll(selector));

  // Empêche les soumissions multiples et signale l'attente à l'utilisateur.
  IMMO.setBusy = function (form, busy, label) {
    const controls = IMMO.queryAll('button, input[type="submit"]', form);
    controls.forEach((control) => { control.disabled = busy; });
    form.setAttribute('aria-busy', busy ? 'true' : 'false');
    if (label) {
      const submit = IMMO.query('button[type="submit"]', form);
      if (submit) {
        if (!submit.dataset.label) submit.dataset.label = submit.textContent;
        submit.textContent = busy ? label : submit.dataset.label;
      }
    }
  };

  IMMO.today = function () {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${now.getFullYear()}-${month}-${day}`;
  };

  IMMO.dateOffset = function (days) {
    const date = new Date(Date.now() + days * 86400000);
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${date.getFullYear()}-${month}-${day}`;
  };
})(window.IMMO);
