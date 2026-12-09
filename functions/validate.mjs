// Normalisation et validation bornée des entrées. Aucune valeur non validée n'atteint la base.
import { AppError } from './http.mjs';
import { COMMUNES, CONAKRY_CITY, PROPERTY_TYPES, PUBLIC_ROLES, REGIONS, VISIT_STATUSES, prefecturesOf } from './reference.mjs';

export const PASSWORD_MIN_CHARS = 8;
export const ADMIN_PASSWORD_MIN_CHARS = 12;
export const PASSWORD_MAX_BYTES = 256;
export const EMAIL_MAX_CHARS = 160;

const encoder = new TextEncoder();

export function canonicalEmail(raw) {
  if (typeof raw !== 'string') throw new AppError('invalid_email', 400);
  const email = raw.trim().toLowerCase();
  if (email.length < 5 || email.length > EMAIL_MAX_CHARS) throw new AppError('invalid_email', 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new AppError('invalid_email', 400);
  return email;
}

export function validatePassword(raw, { minChars = PASSWORD_MIN_CHARS, field = 'password' } = {}) {
  if (typeof raw !== 'string') throw new AppError(`invalid_${field}`, 400);
  if ([...raw].length < minChars) throw new AppError(`invalid_${field}`, 400);
  if (encoder.encode(raw).length > PASSWORD_MAX_BYTES) throw new AppError(`invalid_${field}`, 400);
  return raw;
}

export function requiredText(raw, { field, min = 1, max = 200 }) {
  if (typeof raw !== 'string') throw new AppError(`invalid_${field}`, 400);
  const value = raw.trim();
  if ([...value].length < min || [...value].length > max) throw new AppError(`invalid_${field}`, 400);
  return value;
}

export function optionalText(raw, { field, max = 200 }) {
  if (raw === null || raw === undefined || raw === '') return null;
  if (typeof raw !== 'string') throw new AppError(`invalid_${field}`, 400);
  const value = raw.trim();
  if (!value) return null;
  if ([...value].length > max) throw new AppError(`invalid_${field}`, 400);
  return value;
}

export function phoneNumber(raw, { field = 'phone', required = false } = {}) {
  if (raw === null || raw === undefined || raw === '') {
    if (required) throw new AppError(`invalid_${field}`, 400);
    return null;
  }
  if (typeof raw !== 'string') throw new AppError(`invalid_${field}`, 400);
  const value = raw.trim();
  if (!/^[+0-9 ()-]{6,24}$/.test(value) || value.replace(/\D/g, '').length < 6) {
    throw new AppError(`invalid_${field}`, 400);
  }
  return value;
}

export function publicRole(raw) {
  if (typeof raw !== 'string' || !PUBLIC_ROLES.includes(raw)) throw new AppError('invalid_role', 400);
  return raw;
}

export function isUuid(value) {
  return typeof value === 'string'
    && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(value);
}

export function boundedInteger(raw, { field, min, max }) {
  const value = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isSafeInteger(value) || value < min || value > max) throw new AppError(`invalid_${field}`, 400);
  return value;
}

// Région, préfecture ou ville, puis commune pour la seule ville de Conakry.
export function locationInput(body) {
  const region = requiredText(body.region, { field: 'region', min: 2, max: 40 });
  if (!REGIONS.some((entry) => entry.id === region)) throw new AppError('invalid_region', 400);
  const prefecture = requiredText(body.prefecture, { field: 'prefecture', min: 2, max: 60 });
  if (!prefecturesOf(region).includes(prefecture)) throw new AppError('invalid_prefecture', 400);

  let commune = null;
  if (prefecture === CONAKRY_CITY) {
    commune = requiredText(body.commune, { field: 'commune', min: 2, max: 40 });
    if (!COMMUNES.includes(commune)) throw new AppError('invalid_commune', 400);
  }
  return { region, prefecture, commune };
}

export function listingInput(body) {
  if (!body || typeof body !== 'object') throw new AppError('invalid_input', 400);
  const location = locationInput(body);
  const propertyType = requiredText(body.propertyType, { field: 'type', min: 2, max: 20 });
  if (!PROPERTY_TYPES.some((type) => type.id === propertyType)) throw new AppError('invalid_type', 400);
  if (typeof body.furnished !== 'boolean') throw new AppError('invalid_furnished', 400);
  if (typeof body.whatsapp !== 'boolean') throw new AppError('invalid_whatsapp', 400);

  return {
    title: requiredText(body.title, { field: 'title', min: 5, max: 120 }),
    description: requiredText(body.description, { field: 'description', min: 20, max: 2000 }),
    ...location,
    quartier: requiredText(body.quartier, { field: 'quartier', min: 2, max: 80 }),
    property_type: propertyType,
    price_gnf: boundedInteger(body.priceGnf, { field: 'price', min: 1, max: 500000000 }),
    bedrooms: boundedInteger(body.bedrooms, { field: 'bedrooms', min: 0, max: 30 }),
    bathrooms: boundedInteger(body.bathrooms, { field: 'bathrooms', min: 0, max: 30 }),
    area_m2: body.areaM2 === null || body.areaM2 === undefined || body.areaM2 === ''
      ? null
      : boundedInteger(body.areaM2, { field: 'area', min: 1, max: 20000 }),
    furnished: body.furnished,
    contact_phone: phoneNumber(body.contactPhone, { field: 'contact_phone', required: true }),
    whatsapp: body.whatsapp,
  };
}

// Date au format YYYY-MM-DD, comprise entre hier (tolérance de fuseau) et 180 jours.
export function visitDate(raw, now = Date.now()) {
  if (typeof raw !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) throw new AppError('invalid_date', 400);
  const parsed = Date.parse(`${raw}T00:00:00Z`);
  if (!Number.isFinite(parsed)) throw new AppError('invalid_date', 400);
  const day = 86400000;
  if (parsed < now - day || parsed > now + 180 * day) throw new AppError('invalid_date', 400);
  return raw;
}

export function visitStatus(raw, allowed) {
  if (typeof raw !== 'string' || !allowed.includes(raw) || !VISIT_STATUSES.includes(raw)) {
    throw new AppError('invalid_status', 400);
  }
  return raw;
}
