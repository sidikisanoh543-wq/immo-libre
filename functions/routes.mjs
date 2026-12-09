// Routes métier IMMO LIBRE. L'identité applicative vient exclusivement de la session vérifiée en base :
// aucun propriétaire, rôle ou chemin d'objet fourni par le navigateur n'est utilisé pour l'autorisation.
import { AppError, applicationPath, errorJson, json, nowIso, readJson, requireTrustedOrigin, rows } from './http.mjs';
import {
  ADMIN_PASSWORD_MIN_CHARS, boundedInteger, canonicalEmail, isUuid, listingInput, optionalText, phoneNumber,
  publicRole, requiredText, validatePassword, visitDate, visitStatus,
} from './validate.mjs';
import { hashPassword, secretsMatch, verifyPassword, verifyPasswordAgainstDummy } from './passwords.mjs';
import {
  SESSION_TTL_MS, clearSessionCookie, cookieConfig, createSession, revokeSession, sessionCookie, validateSession,
} from './sessions.mjs';
import { consume } from './limiter.mjs';
import { PAYMENT_PROVIDERS, PLANS, isPaymentProvider, planById, plansForRole } from './plans.mjs';
import {
  ADMIN_FETCH_LIMIT, ALLOWED_PHOTO_TYPES, COMMUNES, CONAKRY_CITY, MAX_PHOTOS_PER_LISTING, MAX_PHOTO_BYTES,
  PROPERTY_TYPES, QUARTIERS, REGIONS, SEARCH_FETCH_LIMIT, SIGNED_URL_SECONDS, fold,
} from './reference.mjs';
import { insertDemoListings } from './demo-data.mjs';
import { verifyUploadedObject } from './storage-validation.mjs';
import { getPaymentProvider } from './payments.mjs';

const SESSION_TTL_SECONDS = Math.floor(SESSION_TTL_MS / 1000);
const OWNER_ROLES = ['proprietaire', 'agence'];
// L'administration peut publier et gérer ses propres logements, sans abonnement.
const PUBLISHER_ROLES = ['proprietaire', 'agence', 'admin'];

const USER_COLUMNS = 'id,email,full_name,phone,role,company_name,is_active,badge_verified,created_at';
const LISTING_COLUMNS = 'id,owner_id,owner_role,title,description,region,prefecture,commune,quartier,property_type,price_gnf,bedrooms,bathrooms,area_m2,furnished,contact_phone,whatsapp,status,is_demo,badge_verified,verified_at,rejection_reason,created_at,updated_at';
const PHOTO_COLUMNS = 'id,listing_id,owner_id,object_path,kind,status,content_type,size_bytes,sort_order,created_at';
const VISIT_COLUMNS = 'id,listing_id,tenant_id,owner_id,preferred_date,message,contact_phone,status,owner_note,created_at,updated_at';
const SUBSCRIPTION_COLUMNS = 'id,user_id,plan_id,status,provider,provider_reference,current_period_start,current_period_end,created_at,updated_at';

const KNOWN_SHAPES = [
  /^\/api\/(health|reference|plans|register|login|logout|me|session|listings|subscription)$/,
  /^\/api\/(my\/listings|visits\/mine|visits\/received)$/,
  /^\/api\/admin\/(overview|listings|users|bootstrap|demo-listings)$/,
  /^\/api\/listings\/[0-9a-f-]{36}(\/photos|\/visits)?$/,
  /^\/api\/photos\/[0-9a-f-]{36}(\/complete)?$/,
  /^\/api\/visits\/[0-9a-f-]{36}$/,
  /^\/api\/admin\/listings\/[0-9a-f-]{36}\/(verify|reject|badge)$/,
  /^\/api\/admin\/users\/[0-9a-f-]{36}(\/grant-admin|\/badge)?$/,
];

class SessionRequired extends Error {
  constructor(state) {
    super('login_required');
    this.state = state;
  }
}

const retryAfter = (result) => ({ 'retry-after': String(Math.max(1, Math.ceil(result.retryAfterMs / 1000))) });

function profileView(row) {
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    phone: row.phone ?? null,
    role: row.role,
    companyName: row.company_name ?? null,
    isActive: row.is_active === true,
    badgeVerified: row.badge_verified === true,
    createdAt: row.created_at,
  };
}

function listingView(row, photos, photoCount) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    region: row.region,
    prefecture: row.prefecture,
    commune: row.commune ?? null,
    quartier: row.quartier,
    propertyType: row.property_type,
    priceGnf: Number(row.price_gnf),
    bedrooms: row.bedrooms,
    bathrooms: row.bathrooms,
    areaM2: row.area_m2 ?? null,
    furnished: row.furnished === true,
    contactPhone: row.contact_phone,
    whatsapp: row.whatsapp === true,
    status: row.status,
    isDemo: row.is_demo === true,
    badgeVerified: row.badge_verified === true,
    verified: row.status === 'published' && row.verified_at != null,
    ownerRole: row.owner_role,
    photos,
    photoCount,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function visitView(row) {
  return {
    id: row.id,
    listingId: row.listing_id,
    preferredDate: row.preferred_date,
    message: row.message,
    contactPhone: row.contact_phone,
    status: row.status,
    ownerNote: row.owner_note ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function subscriptionView(row) {
  return {
    id: row.id,
    planId: row.plan_id,
    status: row.status,
    provider: row.provider ?? null,
    currentPeriodStart: row.current_period_start ?? null,
    currentPeriodEnd: row.current_period_end ?? null,
    updatedAt: row.updated_at,
  };
}

async function loadUser(db, userId) {
  const found = rows(await db.from('users').select(USER_COLUMNS).eq('id', userId).limit(1));
  if (found.length !== 1 || found[0].is_active !== true) throw new SessionRequired('invalid');
  return found[0];
}

async function optionalSession(db, request, config) {
  const result = await validateSession(db, request, config);
  if (result.state !== 'valid') return null;
  try {
    return await loadUser(db, result.session.userId);
  } catch {
    return null;
  }
}

async function requireSession(db, request, config) {
  const result = await validateSession(db, request, config);
  if (result.state !== 'valid') throw new SessionRequired(result.state);
  return loadUser(db, result.session.userId);
}

function requireRole(user, roles) {
  if (!roles.includes(user.role)) throw new AppError('forbidden', 403);
}

async function fetchListing(db, id) {
  const found = rows(await db.from('listings').select(LISTING_COLUMNS).eq('id', id).limit(1));
  if (found.length !== 1) throw new AppError('not_found', 404);
  return found[0];
}

async function readyPhotos(db, listingId) {
  return rows(await db.from('listing_photos').select(PHOTO_COLUMNS)
    .eq('listing_id', listingId).eq('status', 'ready')
    .order('sort_order', { ascending: true }).limit(MAX_PHOTOS_PER_LISTING));
}

// Les photos de démonstration sont des fichiers statiques du site ; les photos déposées sont signées pour une durée limitée.
async function photoUrls(storage, photos, limit) {
  const urls = [];
  for (const photo of photos.slice(0, limit)) {
    if (photo.kind === 'demo') {
      urls.push(`/assets/${photo.object_path}`);
      continue;
    }
    try {
      const signed = await storage.createSignedUrl(photo.object_path, SIGNED_URL_SECONDS);
      urls.push(signed.signedUrl);
    } catch {
      // Une photo indisponible ne doit pas faire échouer la lecture de l'annonce.
    }
  }
  return urls;
}

// Identifiants des photos, réservés au propriétaire et à l'administration qui peuvent les supprimer.
async function photoEntries(storage, photos) {
  const entries = [];
  for (const photo of photos) {
    if (photo.kind === 'demo') {
      entries.push({ id: photo.id, url: `/assets/${photo.object_path}` });
      continue;
    }
    try {
      const signed = await storage.createSignedUrl(photo.object_path, SIGNED_URL_SECONDS);
      entries.push({ id: photo.id, url: signed.signedUrl });
    } catch {
      // Photo indisponible : elle n'est pas proposée à la suppression.
    }
  }
  return entries;
}

async function ownerView(db, ownerId) {
  const found = rows(await db.from('users').select('id,full_name,company_name,role,email,badge_verified').eq('id', ownerId).limit(1));
  if (found.length !== 1) return null;
  const owner = found[0];
  return {
    id: owner.id,
    name: owner.company_name || owner.full_name,
    role: owner.role,
    email: owner.email,
    verified: owner.badge_verified === true,
  };
}

async function listingSummary(db, listingId) {
  const found = rows(await db.from('listings')
    .select('id,title,region,prefecture,commune,quartier,price_gnf,status,is_demo').eq('id', listingId).limit(1));
  if (found.length !== 1) return null;
  const row = found[0];
  return {
    id: row.id,
    title: row.title,
    region: row.region,
    prefecture: row.prefecture,
    commune: row.commune ?? null,
    quartier: row.quartier,
    priceGnf: Number(row.price_gnf),
    status: row.status,
    isDemo: row.is_demo === true,
  };
}

// ---------------------------------------------------------------- authentification

async function register(db, request, config) {
  const body = await readJson(request);
  const email = canonicalEmail(body?.email);
  const role = publicRole(body?.role);
  const fullName = requiredText(body?.fullName, { field: 'name', min: 2, max: 120 });
  const phone = phoneNumber(body?.phone, { field: 'phone', required: role !== 'locataire' });
  const companyName = role === 'agence'
    ? requiredText(body?.companyName, { field: 'company', min: 2, max: 120 })
    : optionalText(body?.companyName, { field: 'company', max: 120 });
  const password = validatePassword(body?.password);

  const limit = await consume(db, 'register', email);
  if (!limit.allowed) return errorJson('rate_limited', 429, retryAfter(limit));

  const existing = rows(await db.from('users').select('id').eq('email', email).limit(1));
  if (existing.length > 0) return errorJson('email_taken', 409);

  const derived = await hashPassword(password);
  const id = crypto.randomUUID();
  const created = rows(await db.from('users').insertIfAbsent({
    id,
    email,
    password_salt: derived.salt,
    password_hash: derived.hash,
    password_iterations: derived.iterations,
    full_name: fullName,
    phone,
    role,
    company_name: companyName,
    is_active: true,
    created_at: nowIso(),
  }, { onConflict: 'email' }).select('id'));

  if (created.length !== 1) {
    const winner = rows(await db.from('users').select('id').eq('email', email).limit(1));
    if (winner.length === 1) return errorJson('email_taken', 409);
    return errorJson('registration_unconfirmed', 503);
  }

  const { token } = await createSession(db, id);
  return json({ user: { id, email, fullName, phone, role, companyName } }, 201, {
    'set-cookie': sessionCookie(config, token, SESSION_TTL_SECONDS),
  });
}

async function login(db, request, config) {
  const body = await readJson(request);
  const email = canonicalEmail(body?.email);
  // Le quota est consommé même pour un compte inexistant, afin de ne pas révéler son existence.
  const limit = await consume(db, 'login', email);
  if (!limit.allowed) return errorJson('rate_limited', 429, retryAfter(limit));

  const password = typeof body?.password === 'string' && body.password.length <= 256 ? body.password : '';
  const found = rows(await db.from('users')
    .select('id,email,full_name,phone,role,company_name,is_active,password_salt,password_hash,password_iterations')
    .eq('email', email).limit(1));

  if (found.length !== 1) {
    await verifyPasswordAgainstDummy(password);
    return errorJson('invalid_credentials', 401);
  }

  const user = found[0];
  const ok = await verifyPassword(password, {
    salt: user.password_salt, hash: user.password_hash, iterations: user.password_iterations,
  });
  if (!ok) return errorJson('invalid_credentials', 401);
  if (user.is_active !== true) return errorJson('account_suspended', 403);

  const { token } = await createSession(db, user.id);
  return json({ user: profileView(user) }, 200, {
    'set-cookie': sessionCookie(config, token, SESSION_TTL_SECONDS),
  });
}

async function logout(db, request, config) {
  const result = await validateSession(db, request, config);
  if (result.state === 'valid' && result.session) {
    try {
      await revokeSession(db, result.session.digest);
    } catch {
      return errorJson('logout_unconfirmed', 503);
    }
  }
  return json({ ok: true }, 200, { 'set-cookie': clearSessionCookie(config) });
}

async function updateProfile(db, user, request) {
  const body = await readJson(request);
  const fullName = requiredText(body?.fullName, { field: 'name', min: 2, max: 120 });
  const phone = phoneNumber(body?.phone, { field: 'phone', required: false });
  const companyName = user.role === 'agence'
    ? requiredText(body?.companyName, { field: 'company', min: 2, max: 120 })
    : optionalText(body?.companyName, { field: 'company', max: 120 });
  const updated = rows(await db.from('users').update({ full_name: fullName, phone, company_name: companyName })
    .eq('id', user.id).select(USER_COLUMNS));
  if (updated.length !== 1) throw new AppError('write_conflict', 409);
  return profileView(updated[0]);
}

// ---------------------------------------------------------------- annonces

function parseAmount(raw) {
  if (raw === null || raw === '') return null;
  if (!/^\d{1,12}$/.test(raw)) throw new AppError('invalid_price_filter', 400);
  return Number(raw);
}

function parseBounded(raw, fallback, min, max) {
  if (raw === null || raw === '') return fallback;
  if (!/^\d{1,6}$/.test(raw)) throw new AppError('invalid_pagination', 400);
  const value = Number(raw);
  if (value < min || value > max) throw new AppError('invalid_pagination', 400);
  return value;
}

async function searchListings(db, storage, query) {
  const region = fold(query.get('region'));
  const prefecture = fold(query.get('prefecture'));
  const commune = fold(query.get('commune'));
  const quartier = fold(query.get('quartier'));
  const type = query.get('type');
  const keyword = fold(query.get('q'));
  const minPrice = parseAmount(query.get('minPrice'));
  const maxPrice = parseAmount(query.get('maxPrice'));
  const page = parseBounded(query.get('page'), 1, 1, 1000);
  const pageSize = parseBounded(query.get('pageSize'), 12, 1, 24);

  // Le filtrage fin est appliqué en mémoire : seules les méthodes de requête documentées sont utilisées.
  const published = rows(await db.from('listings').select(LISTING_COLUMNS)
    .eq('status', 'published').order('created_at', { ascending: false }).limit(SEARCH_FETCH_LIMIT));

  const filtered = published.filter((row) => {
    if (region && fold(row.region) !== region) return false;
    if (prefecture && fold(row.prefecture) !== prefecture) return false;
    if (commune && fold(row.commune) !== commune) return false;
    if (quartier && !fold(row.quartier).includes(quartier)) return false;
    if (type && row.property_type !== type) return false;
    if (minPrice !== null && Number(row.price_gnf) < minPrice) return false;
    if (maxPrice !== null && Number(row.price_gnf) > maxPrice) return false;
    if (keyword) {
      const text = `${row.title} ${row.description} ${row.region} ${row.prefecture} ${row.commune ?? ''} ${row.quartier}`;
      if (!fold(text).includes(keyword)) return false;
    }
    return true;
  });

  const start = (page - 1) * pageSize;
  const slice = filtered.slice(start, start + pageSize);
  const items = await Promise.all(slice.map(async (row) => {
    const photos = await readyPhotos(db, row.id);
    return listingView(row, await photoUrls(storage, photos, 1), photos.length);
  }));

  return { items, total: filtered.length, page, pageSize };
}

async function listingDetail(db, storage, id, viewer) {
  const row = await fetchListing(db, id);
  const isOwner = viewer != null && row.owner_id === viewer.id;
  const isAdmin = viewer?.role === 'admin';
  if (row.status === 'removed') throw new AppError('not_found', 404);
  if (row.status !== 'published' && !isOwner && !isAdmin) throw new AppError('not_found', 404);

  const photos = await readyPhotos(db, row.id);
  const listing = listingView(row, await photoUrls(storage, photos, MAX_PHOTOS_PER_LISTING), photos.length);
  const owner = await ownerView(db, row.owner_id);
  listing.owner = owner ? { name: owner.name, role: owner.role, verified: owner.verified } : null;
  if (isOwner || isAdmin) {
    listing.rejectionReason = row.rejection_reason ?? null;
    listing.photoEntries = await photoEntries(storage, photos);
    listing.canManage = true;
    listing.isOwner = isOwner;
  }
  return listing;
}

async function createListing(db, user, request) {
  requireRole(user, PUBLISHER_ROLES);
  const input = listingInput(await readJson(request));
  const now = nowIso();
  const id = crypto.randomUUID();
  // L'administration publie directement ses propres annonces, sans file de vérification.
  const direct = user.role === 'admin';
  const inserted = rows(await db.from('listings').insertIfAbsent({
    id,
    owner_id: user.id,
    owner_role: user.role,
    ...input,
    status: direct ? 'published' : 'pending',
    verified_at: direct ? now : null,
    verified_by: direct ? user.id : null,
    is_demo: false,
    created_at: now,
    updated_at: now,
  }, { onConflict: 'id' }).select('id'));
  if (inserted.length !== 1) throw new AppError('listing_unconfirmed', 503);
  return listingView(await fetchListing(db, id), [], 0);
}

async function updateListing(db, storage, user, id, request) {
  const existing = await fetchListing(db, id);
  if (existing.owner_id !== user.id) throw new AppError('forbidden', 403);
  if (existing.status === 'removed') throw new AppError('not_found', 404);
  const input = listingInput(await readJson(request));
  const now = nowIso();
  const direct = user.role === 'admin';

  // Toute modification de contenu replace l'annonce en attente de vérification,
  // sauf pour l'administration dont les annonces restent publiées.
  const updated = rows(await db.from('listings').update({
    ...input,
    status: direct ? 'published' : 'pending',
    verified_at: direct ? now : null,
    verified_by: direct ? user.id : null,
    rejection_reason: null,
    updated_at: now,
  }).eq('id', id).eq('owner_id', user.id).select('id'));
  if (updated.length !== 1) throw new AppError('write_conflict', 409);

  const photos = await readyPhotos(db, id);
  return listingView(await fetchListing(db, id), await photoUrls(storage, photos, 1), photos.length);
}

async function removeListing(db, user, id) {
  const existing = await fetchListing(db, id);
  if (existing.owner_id !== user.id) throw new AppError('forbidden', 403);
  if (existing.status === 'removed') return { ok: true };
  // Suppression logique : l'annonce disparaît de toutes les vues, la ligne est conservée.
  const updated = rows(await db.from('listings').update({ status: 'removed', updated_at: nowIso() })
    .eq('id', id).eq('owner_id', user.id).select('id'));
  if (updated.length !== 1) throw new AppError('write_conflict', 409);
  return { ok: true };
}

async function myListings(db, storage, user) {
  requireRole(user, PUBLISHER_ROLES);
  const list = rows(await db.from('listings').select(LISTING_COLUMNS)
    .eq('owner_id', user.id).order('created_at', { ascending: false }).limit(100));
  const visible = list.filter((row) => row.status !== 'removed');
  return Promise.all(visible.map(async (row) => {
    const photos = await readyPhotos(db, row.id);
    return {
      ...listingView(row, await photoUrls(storage, photos, 1), photos.length),
      rejectionReason: row.rejection_reason ?? null,
    };
  }));
}

// ---------------------------------------------------------------- photos

async function createPhotoIntent(db, storage, user, listingId, request) {
  const body = await readJson(request);
  const contentType = body?.contentType;
  if (typeof contentType !== 'string' || !ALLOWED_PHOTO_TYPES.includes(contentType)) {
    throw new AppError('invalid_photo_type', 400);
  }
  const size = boundedInteger(body?.size, { field: 'size', min: 1, max: MAX_PHOTO_BYTES });

  const listing = await fetchListing(db, listingId);
  if (listing.owner_id !== user.id) throw new AppError('forbidden', 403);
  if (listing.status === 'removed') throw new AppError('not_found', 404);

  const existing = rows(await db.from('listing_photos').select('id,status')
    .eq('listing_id', listingId).limit(100));
  const active = existing.filter((photo) => photo.status !== 'removed').length;
  if (active >= MAX_PHOTOS_PER_LISTING) throw new AppError('photo_limit_reached', 409);

  const id = crypto.randomUUID();
  const objectPath = `listings/${listingId}/${id}`;
  const inserted = rows(await db.from('listing_photos').insertIfAbsent({
    id,
    listing_id: listingId,
    owner_id: user.id,
    object_path: objectPath,
    kind: 'storage',
    status: 'pending',
    content_type: contentType,
    size_bytes: size,
    sort_order: active,
    created_at: nowIso(),
  }, { onConflict: 'id' }).select('id'));
  if (inserted.length !== 1) throw new AppError('photo_unconfirmed', 503);

  let signed;
  try {
    signed = await storage.createSignedUploadUrl(objectPath, { upsert: false });
  } catch {
    throw new AppError('storage_unavailable', 503);
  }
  return { id, signedUrl: signed.signedUrl };
}

async function completePhoto(db, storage, user, photoId) {
  const found = rows(await db.from('listing_photos').select(PHOTO_COLUMNS)
    .eq('id', photoId).eq('owner_id', user.id).limit(1));
  if (found.length !== 1) throw new AppError('not_found', 404);
  const photo = found[0];
  if (photo.status === 'ready') return { id: photo.id, status: 'ready' };
  if (photo.status !== 'pending') throw new AppError('not_found', 404);

  // La déclaration du navigateur ne fait pas foi : l'objet réellement déposé est relu et vérifié.
  let object;
  try {
    object = await storage.download(photo.object_path);
  } catch (error) {
    if (error?.code === 'storage_object_not_found') throw new AppError('upload_pending', 409);
    throw new AppError('storage_unavailable', 503);
  }
  try {
    await verifyUploadedObject(object, {
      maxBytes: MAX_PHOTO_BYTES,
      expectedBytes: photo.size_bytes,
      allowedContentTypes: ALLOWED_PHOTO_TYPES,
    });
  } catch {
    throw new AppError('invalid_upload', 422);
  }

  const updated = rows(await db.from('listing_photos').update({ status: 'ready' })
    .eq('id', photo.id).eq('owner_id', user.id).eq('status', 'pending').select('id'));
  if (updated.length !== 1) throw new AppError('write_conflict', 409);
  return { id: photo.id, status: 'ready' };
}

async function removePhoto(db, storage, user, photoId) {
  const found = rows(await db.from('listing_photos').select(PHOTO_COLUMNS)
    .eq('id', photoId).eq('owner_id', user.id).limit(1));
  if (found.length !== 1) throw new AppError('not_found', 404);
  const photo = found[0];
  if (photo.status === 'removed') return { ok: true };

  if (photo.kind === 'storage' && photo.status === 'ready') {
    try {
      await storage.remove([photo.object_path]);
    } catch {
      throw new AppError('storage_unavailable', 503);
    }
  }
  const updated = rows(await db.from('listing_photos').update({ status: 'removed' })
    .eq('id', photo.id).eq('owner_id', user.id).select('id'));
  if (updated.length !== 1) throw new AppError('write_conflict', 409);
  return { ok: true };
}

// ---------------------------------------------------------------- demandes de visite

async function createVisit(db, user, listingId, request) {
  requireRole(user, ['locataire']);
  const body = await readJson(request);
  const preferredDate = visitDate(body?.preferredDate);
  const message = requiredText(body?.message, { field: 'message', min: 5, max: 500 });
  const contactPhone = phoneNumber(body?.contactPhone, { field: 'phone', required: true });

  const listing = await fetchListing(db, listingId);
  if (listing.status !== 'published') throw new AppError('not_found', 404);
  if (listing.owner_id === user.id) throw new AppError('forbidden', 403);

  const limit = await consume(db, 'visit', user.id);
  if (!limit.allowed) return errorJson('rate_limited', 429, retryAfter(limit));

  const pending = rows(await db.from('visit_requests').select('id')
    .eq('listing_id', listingId).eq('tenant_id', user.id).eq('status', 'pending').limit(1));
  if (pending.length > 0) throw new AppError('duplicate_request', 409);

  const id = crypto.randomUUID();
  const now = nowIso();
  const inserted = rows(await db.from('visit_requests').insertIfAbsent({
    id,
    listing_id: listingId,
    tenant_id: user.id,
    owner_id: listing.owner_id,
    preferred_date: preferredDate,
    message,
    contact_phone: contactPhone,
    status: 'pending',
    created_at: now,
    updated_at: now,
  }, { onConflict: 'id' }).select('id'));
  if (inserted.length !== 1) throw new AppError('visit_unconfirmed', 503);
  return { id, status: 'pending' };
}

async function myVisits(db, user) {
  const list = rows(await db.from('visit_requests').select(VISIT_COLUMNS)
    .eq('tenant_id', user.id).order('created_at', { ascending: false }).limit(100));
  return Promise.all(list.map(async (visit) => ({
    ...visitView(visit),
    listing: await listingSummary(db, visit.listing_id),
  })));
}

async function receivedVisits(db, user) {
  requireRole(user, PUBLISHER_ROLES);
  const list = rows(await db.from('visit_requests').select(VISIT_COLUMNS)
    .eq('owner_id', user.id).order('created_at', { ascending: false }).limit(100));
  return Promise.all(list.map(async (visit) => {
    const tenant = rows(await db.from('users').select('id,full_name,company_name')
      .eq('id', visit.tenant_id).limit(1));
    const profile = tenant[0];
    return {
      ...visitView(visit),
      listing: await listingSummary(db, visit.listing_id),
      tenant: profile
        ? { name: profile.company_name || profile.full_name, phone: visit.contact_phone }
        : { name: 'Locataire', phone: visit.contact_phone },
    };
  }));
}

async function updateVisit(db, user, id, request) {
  const body = await readJson(request);
  const found = rows(await db.from('visit_requests').select(VISIT_COLUMNS).eq('id', id).limit(1));
  if (found.length !== 1) throw new AppError('not_found', 404);
  const visit = found[0];
  const now = nowIso();

  if (visit.owner_id === user.id) {
    const status = visitStatus(body?.status, ['accepted', 'declined']);
    const note = optionalText(body?.ownerNote, { field: 'note', max: 500 });
    const updated = rows(await db.from('visit_requests')
      .update({ status, owner_note: note, updated_at: now })
      .eq('id', id).eq('owner_id', user.id).eq('status', 'pending').select('id'));
    if (updated.length !== 1) throw new AppError('write_conflict', 409);
    return { id, status };
  }

  if (visit.tenant_id === user.id) {
    if (body?.status !== 'cancelled') throw new AppError('forbidden', 403);
    const updated = rows(await db.from('visit_requests')
      .update({ status: 'cancelled', updated_at: now })
      .eq('id', id).eq('tenant_id', user.id).eq('status', 'pending').select('id'));
    if (updated.length !== 1) throw new AppError('write_conflict', 409);
    return { id, status: 'cancelled' };
  }

  throw new AppError('forbidden', 403);
}

// ---------------------------------------------------------------- abonnements

async function currentSubscription(db, user) {
  const found = rows(await db.from('subscriptions').select(SUBSCRIPTION_COLUMNS).eq('user_id', user.id).limit(1));
  return found[0] ?? null;
}

async function subscriptionState(db, user) {
  const current = await currentSubscription(db, user);
  return {
    subscription: current ? subscriptionView(current) : null,
    plans: plansForRole(user.role),
    providers: PAYMENT_PROVIDERS,
    paymentEnabled: PAYMENT_PROVIDERS.some((provider) => getPaymentProvider(provider.id) !== null),
  };
}

async function chooseSubscription(db, user, request) {
  requireRole(user, OWNER_ROLES);
  const body = await readJson(request);
  const plan = planById(body?.planId);
  if (!plan || plan.audience !== user.role) throw new AppError('invalid_plan', 400);
  const provider = body?.provider ?? null;
  if (provider !== null && !isPaymentProvider(provider)) throw new AppError('invalid_provider', 400);

  const current = await currentSubscription(db, user);
  if (current && current.status === 'active') throw new AppError('subscription_active', 409);

  const now = nowIso();
  if (!current) {
    const inserted = rows(await db.from('subscriptions').insertIfAbsent({
      id: crypto.randomUUID(),
      user_id: user.id,
      plan_id: plan.id,
      status: 'pending_payment',
      provider,
      created_at: now,
      updated_at: now,
    }, { onConflict: 'user_id' }).select('id'));
    if (inserted.length !== 1) {
      const winner = await currentSubscription(db, user);
      if (!winner) throw new AppError('subscription_unconfirmed', 503);
      throw new AppError('write_conflict', 409);
    }
  } else {
    const updated = rows(await db.from('subscriptions').update({
      plan_id: plan.id,
      status: 'pending_payment',
      provider,
      provider_reference: null,
      updated_at: now,
    }).eq('id', current.id).eq('user_id', user.id).select('id'));
    if (updated.length !== 1) throw new AppError('write_conflict', 409);
  }

  // Aucun fournisseur de paiement n'étant intégré, aucun paiement n'est déclenché ni simulé.
  const refreshed = await currentSubscription(db, user);
  return {
    subscription: refreshed ? subscriptionView(refreshed) : null,
    payment: { processed: false, providerAvailable: provider !== null && getPaymentProvider(provider) !== null },
  };
}

// ---------------------------------------------------------------- administration

async function adminOverview(db) {
  const [users, listings, visits, subscriptions] = await Promise.all([
    db.from('users').select('id,role,is_active').limit(ADMIN_FETCH_LIMIT),
    db.from('listings').select('id,status,is_demo').limit(ADMIN_FETCH_LIMIT),
    db.from('visit_requests').select('id,status').limit(ADMIN_FETCH_LIMIT),
    db.from('subscriptions').select('id,plan_id,status').limit(ADMIN_FETCH_LIMIT),
  ]);

  const count = (list, key) => list.reduce((acc, row) => {
    const value = row[key] ?? 'inconnu';
    acc[value] = (acc[value] ?? 0) + 1;
    return acc;
  }, {});

  const userRows = rows(users);
  return {
    users: { total: userRows.length, byRole: count(userRows, 'role'), suspended: userRows.filter((row) => row.is_active !== true).length },
    listings: { total: rows(listings).length, byStatus: count(rows(listings), 'status'), demo: rows(listings).filter((row) => row.is_demo === true).length },
    visits: { total: rows(visits).length, byStatus: count(rows(visits), 'status') },
    subscriptions: { total: rows(subscriptions).length, byStatus: count(rows(subscriptions), 'status'), byPlan: count(rows(subscriptions), 'plan_id') },
  };
}

async function adminListings(db, storage, status) {
  const query = db.from('listings').select(LISTING_COLUMNS).order('created_at', { ascending: false }).limit(100);
  const list = rows(status ? await query.eq('status', status) : await query);
  return Promise.all(list.map(async (row) => {
    const photos = await readyPhotos(db, row.id);
    return {
      ...listingView(row, await photoUrls(storage, photos, 1), photos.length),
      owner: await ownerView(db, row.owner_id),
      rejectionReason: row.rejection_reason ?? null,
    };
  }));
}

async function adminVerifyListing(db, admin, id) {
  const existing = await fetchListing(db, id);
  if (!['pending', 'rejected'].includes(existing.status)) throw new AppError('write_conflict', 409);
  const updated = rows(await db.from('listings').update({
    status: 'published',
    verified_at: nowIso(),
    verified_by: admin.id,
    rejection_reason: null,
    updated_at: nowIso(),
  }).eq('id', id).select('id'));
  if (updated.length !== 1) throw new AppError('write_conflict', 409);
  return { id, status: 'published' };
}

async function adminRejectListing(db, id, request) {
  const body = await readJson(request);
  const reason = requiredText(body?.reason, { field: 'reason', min: 5, max: 500 });
  const existing = await fetchListing(db, id);
  if (!['pending', 'published'].includes(existing.status)) throw new AppError('write_conflict', 409);
  const updated = rows(await db.from('listings').update({
    status: 'rejected',
    rejection_reason: reason,
    verified_at: null,
    verified_by: null,
    updated_at: nowIso(),
  }).eq('id', id).select('id'));
  if (updated.length !== 1) throw new AppError('write_conflict', 409);
  return { id, status: 'rejected' };
}

async function adminUsers(db) {
  const list = rows(await db.from('users').select(USER_COLUMNS)
    .order('created_at', { ascending: false }).limit(200));
  return list.map(profileView);
}

async function adminUpdateUser(db, admin, id, request) {
  const body = await readJson(request);
  if (typeof body?.isActive !== 'boolean') throw new AppError('invalid_input', 400);
  if (id === admin.id) throw new AppError('forbidden', 403);
  const updated = rows(await db.from('users').update({ is_active: body.isActive }).eq('id', id).select(USER_COLUMNS));
  if (updated.length !== 1) throw new AppError('not_found', 404);
  return profileView(updated[0]);
}

async function adminGrantAdmin(db, id) {
  const found = rows(await db.from('users').select(USER_COLUMNS).eq('id', id).limit(1));
  if (found.length !== 1) throw new AppError('not_found', 404);
  if (found[0].role === 'admin') throw new AppError('already_admin', 409);
  if (found[0].is_active !== true) throw new AppError('account_suspended', 409);
  const updated = rows(await db.from('users').update({ role: 'admin' }).eq('id', id).select(USER_COLUMNS));
  if (updated.length !== 1) throw new AppError('write_conflict', 409);
  return profileView(updated[0]);
}

// Badge « Vérifié » attribué manuellement par l'administration, à une annonce ou à un compte.
async function adminSetListingBadge(db, id, request) {
  const body = await readJson(request);
  if (typeof body?.verified !== 'boolean') throw new AppError('invalid_input', 400);
  await fetchListing(db, id);
  const updated = rows(await db.from('listings').update({ badge_verified: body.verified, updated_at: nowIso() })
    .eq('id', id).select('id'));
  if (updated.length !== 1) throw new AppError('write_conflict', 409);
  return { id, badgeVerified: body.verified };
}

async function adminSetUserBadge(db, id, request) {
  const body = await readJson(request);
  if (typeof body?.verified !== 'boolean') throw new AppError('invalid_input', 400);
  const updated = rows(await db.from('users').update({ badge_verified: body.verified })
    .eq('id', id).select(USER_COLUMNS));
  if (updated.length !== 1) throw new AppError('not_found', 404);
  return profileView(updated[0]);
}

async function adminSeedDemoListings(db, admin) {
  const existing = rows(await db.from('listings').select('id').eq('is_demo', true).limit(1));
  if (existing.length > 0) throw new AppError('demo_already_seeded', 409);
  const created = await insertDemoListings(db, { ownerId: admin.id, ownerRole: 'proprietaire' });
  return { created: created.length };
}

// Création unique du premier compte administrateur. Elle exige le jeton de configuration,
// qui n'est connu que de l'exploitant, et se ferme définitivement dès qu'un administrateur existe.
async function adminBootstrap(db, request, config, setupToken) {
  if (typeof setupToken !== 'string' || setupToken.length < 16) throw new AppError('bootstrap_not_configured', 503);

  const limit = await consume(db, 'bootstrap', 'global');
  if (!limit.allowed) return errorJson('rate_limited', 429, retryAfter(limit));

  const provided = request.headers.get('x-setup-token') ?? '';
  if (!(await secretsMatch(provided, setupToken))) throw new AppError('invalid_setup_token', 401);

  const existingAdmin = rows(await db.from('users').select('id').eq('role', 'admin').limit(1));
  if (existingAdmin.length > 0) throw new AppError('admin_exists', 409);

  const body = await readJson(request);
  const email = canonicalEmail(body?.email);
  const password = validatePassword(body?.password, { minChars: ADMIN_PASSWORD_MIN_CHARS, field: 'admin_password' });
  const fullName = requiredText(body?.fullName, { field: 'name', min: 2, max: 120 });

  const existingEmail = rows(await db.from('users').select('id').eq('email', email).limit(1));
  if (existingEmail.length > 0) throw new AppError('email_taken', 409);

  const derived = await hashPassword(password);
  const id = crypto.randomUUID();
  const created = rows(await db.from('users').insertIfAbsent({
    id,
    email,
    password_salt: derived.salt,
    password_hash: derived.hash,
    password_iterations: derived.iterations,
    full_name: fullName,
    phone: null,
    role: 'admin',
    company_name: null,
    is_active: true,
    created_at: nowIso(),
  }, { onConflict: 'email' }).select('id'));
  if (created.length !== 1) throw new AppError('registration_unconfirmed', 503);

  const { token } = await createSession(db, id);
  return json({ user: { id, email, fullName, role: 'admin' } }, 201, {
    'set-cookie': sessionCookie(config, token, SESSION_TTL_SECONDS),
  });
}

// ---------------------------------------------------------------- référence

async function referenceData(db) {
  const published = rows(await db.from('listings').select('quartier,prefecture,commune')
    .eq('status', 'published').limit(SEARCH_FETCH_LIMIT));

  // Suggestions par préfecture (par commune pour Conakry), complétées par les quartiers déjà publiés.
  const quartiers = Object.fromEntries(
    Object.entries(QUARTIERS).map(([key, names]) => [key, [...names]]),
  );
  for (const row of published) {
    const key = row.prefecture === CONAKRY_CITY ? row.commune : row.prefecture;
    if (!row.quartier || !key) continue;
    const list = quartiers[key] || (quartiers[key] = []);
    if (!list.some((name) => fold(name) === fold(row.quartier))) list.push(row.quartier);
  }
  for (const list of Object.values(quartiers)) {
    list.sort((left, right) => left.localeCompare(right, 'fr'));
  }

  return {
    regions: REGIONS.map((entry) => entry.id),
    prefectures: Object.fromEntries(REGIONS.map((entry) => [entry.id, entry.prefectures])),
    communes: COMMUNES,
    propertyTypes: PROPERTY_TYPES,
    quartiers,
    plans: PLANS,
    providers: PAYMENT_PROVIDERS,
    limits: { maxPhotos: MAX_PHOTOS_PER_LISTING, maxPhotoBytes: MAX_PHOTO_BYTES, photoTypes: ALLOWED_PHOTO_TYPES },
  };
}

// ---------------------------------------------------------------- routage

async function route(db, storage, request, origin, setupToken, allowInsecureOrigin) {
  requireTrustedOrigin(request, origin, allowInsecureOrigin);
  const config = cookieConfig(origin);
  const path = applicationPath(request);
  const method = request.method;

  if (path === '/api/health' && method === 'GET') return json({ ok: true });
  if (path === '/api/reference' && method === 'GET') return json(await referenceData(db));
  if (path === '/api/plans' && method === 'GET') return json({ plans: PLANS, providers: PAYMENT_PROVIDERS });
  if (path === '/api/register' && method === 'POST') return register(db, request, config);
  if (path === '/api/login' && method === 'POST') return login(db, request, config);
  if (path === '/api/logout' && method === 'POST') return logout(db, request, config);
  if (path === '/api/admin/bootstrap' && method === 'POST') return adminBootstrap(db, request, config, setupToken);

  if (path === '/api/listings' && method === 'GET') {
    return json(await searchListings(db, storage, new URL(request.url).searchParams));
  }
  if (path === '/api/listings' && method === 'POST') {
    return json(await createListing(db, await requireSession(db, request, config), request), 201);
  }
  if (path === '/api/my/listings' && method === 'GET') {
    return json(await myListings(db, storage, await requireSession(db, request, config)));
  }

  const listingMatch = path.match(/^\/api\/listings\/([0-9a-f-]{36})$/);
  if (listingMatch && isUuid(listingMatch[1])) {
    if (method === 'GET') {
      return json(await listingDetail(db, storage, listingMatch[1], await optionalSession(db, request, config)));
    }
    if (method === 'PATCH') {
      return json(await updateListing(db, storage, await requireSession(db, request, config), listingMatch[1], request));
    }
    if (method === 'DELETE') {
      return json(await removeListing(db, await requireSession(db, request, config), listingMatch[1]));
    }
  }

  const photoIntent = path.match(/^\/api\/listings\/([0-9a-f-]{36})\/photos$/);
  if (photoIntent && isUuid(photoIntent[1]) && method === 'POST') {
    return json(await createPhotoIntent(db, storage, await requireSession(db, request, config), photoIntent[1], request), 201);
  }

  const photoMatch = path.match(/^\/api\/photos\/([0-9a-f-]{36})(\/complete)?$/);
  if (photoMatch && isUuid(photoMatch[1])) {
    if (photoMatch[2] && method === 'POST') {
      return json(await completePhoto(db, storage, await requireSession(db, request, config), photoMatch[1]));
    }
    if (!photoMatch[2] && method === 'DELETE') {
      return json(await removePhoto(db, storage, await requireSession(db, request, config), photoMatch[1]));
    }
  }

  const visitCreate = path.match(/^\/api\/listings\/([0-9a-f-]{36})\/visits$/);
  if (visitCreate && isUuid(visitCreate[1]) && method === 'POST') {
    const result = await createVisit(db, await requireSession(db, request, config), visitCreate[1], request);
    return result instanceof Response ? result : json(result, 201);
  }

  if (path === '/api/visits/mine' && method === 'GET') {
    return json(await myVisits(db, await requireSession(db, request, config)));
  }
  if (path === '/api/visits/received' && method === 'GET') {
    return json(await receivedVisits(db, await requireSession(db, request, config)));
  }
  const visitMatch = path.match(/^\/api\/visits\/([0-9a-f-]{36})$/);
  if (visitMatch && isUuid(visitMatch[1]) && method === 'PATCH') {
    return json(await updateVisit(db, await requireSession(db, request, config), visitMatch[1], request));
  }

  if (path === '/api/me' && method === 'GET') {
    return json({ user: profileView(await requireSession(db, request, config)) });
  }
  // État de session sans erreur pour les visiteurs non connectés.
  if (path === '/api/session' && method === 'GET') {
    const user = await optionalSession(db, request, config);
    return json({ user: user ? profileView(user) : null });
  }
  if (path === '/api/me' && method === 'PATCH') {
    return json({ user: await updateProfile(db, await requireSession(db, request, config), request) });
  }

  if (path === '/api/subscription' && method === 'GET') {
    return json(await subscriptionState(db, await requireSession(db, request, config)));
  }
  if (path === '/api/subscription' && method === 'POST') {
    return json(await chooseSubscription(db, await requireSession(db, request, config), request));
  }

  const admin = async () => {
    const user = await requireSession(db, request, config);
    requireRole(user, ['admin']);
    return user;
  };

  if (path === '/api/admin/overview' && method === 'GET') {
    await admin();
    return json(await adminOverview(db));
  }
  if (path === '/api/admin/listings' && method === 'GET') {
    await admin();
    const status = new URL(request.url).searchParams.get('status');
    return json(await adminListings(db, storage, status));
  }
  if (path === '/api/admin/users' && method === 'GET') {
    await admin();
    return json(await adminUsers(db));
  }
  if (path === '/api/admin/demo-listings' && method === 'POST') {
    return json(await adminSeedDemoListings(db, await admin()), 201);
  }

  const adminListing = path.match(/^\/api\/admin\/listings\/([0-9a-f-]{36})\/(verify|reject)$/);
  if (adminListing && isUuid(adminListing[1]) && method === 'POST') {
    const user = await admin();
    if (adminListing[2] === 'verify') return json(await adminVerifyListing(db, user, adminListing[1]));
    return json(await adminRejectListing(db, adminListing[1], request));
  }

  const adminListingBadge = path.match(/^\/api\/admin\/listings\/([0-9a-f-]{36})\/badge$/);
  if (adminListingBadge && isUuid(adminListingBadge[1]) && method === 'PATCH') {
    await admin();
    return json(await adminSetListingBadge(db, adminListingBadge[1], request));
  }

  const adminUser = path.match(/^\/api\/admin\/users\/([0-9a-f-]{36})$/);
  if (adminUser && isUuid(adminUser[1]) && method === 'PATCH') {
    return json(await adminUpdateUser(db, await admin(), adminUser[1], request));
  }

  const adminUserBadge = path.match(/^\/api\/admin\/users\/([0-9a-f-]{36})\/badge$/);
  if (adminUserBadge && isUuid(adminUserBadge[1]) && method === 'PATCH') {
    await admin();
    return json(await adminSetUserBadge(db, adminUserBadge[1], request));
  }

  const adminGrant = path.match(/^\/api\/admin\/users\/([0-9a-f-]{36})\/grant-admin$/);
  if (adminGrant && isUuid(adminGrant[1]) && method === 'POST') {
    await admin();
    return json(await adminGrantAdmin(db, adminGrant[1]));
  }

  if (KNOWN_SHAPES.some((shape) => shape.test(path))) throw new AppError('method_not_allowed', 405);
  throw new AppError('not_found', 404);
}

// Les dépendances sont injectées pour permettre les essais locaux sans identifiants.
export function createApplication({ db, storage, origin, setupToken = null, allowInsecureOrigin = false }) {
  return async function handle(ctx) {
    const resolvedOrigin = typeof origin === 'function' ? origin() : origin;
    const resolvedToken = typeof setupToken === 'function' ? setupToken() : setupToken;
    const config = cookieConfig(resolvedOrigin);
    try {
      return await route(db, storage, ctx.request, resolvedOrigin, resolvedToken, allowInsecureOrigin);
    } catch (error) {
      if (error instanceof SessionRequired) {
        return error.state === 'invalid'
          ? errorJson('login_required', 401, { 'set-cookie': clearSessionCookie(config) })
          : errorJson('login_required', 401);
      }
      if (error instanceof AppError) return errorJson(error.code, error.status);
      return errorJson('service_unavailable', 503);
    }
  };
}
