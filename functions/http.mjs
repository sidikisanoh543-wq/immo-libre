// Aides HTTP : origine de confiance, lecture JSON bornée, erreurs stables.
// L'identité applicative provient uniquement de la session en base, jamais de ctx.user ni d'un identifiant envoyé par le navigateur.

export const PUBLIC_ORIGIN = ''; // Renseigner l'origine HTTPS fixe avant publication, ou définir APP_ORIGIN.
export const BODY_LIMIT_BYTES = 32768;

export class AppError extends Error {
  constructor(code, status) {
    super(code);
    this.name = 'AppError';
    this.code = code;
    this.status = status;
  }
}

const NO_STORE = {
  'cache-control': 'private, no-store',
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
};

export function json(value, status = 200, extra = {}) {
  return Response.json(value, { status, headers: { ...NO_STORE, ...extra } });
}

export function errorJson(code, status, extra = {}) {
  return json({ error: code }, status, extra);
}

// La passerelle remplace app par le nom physique de la fonction déployée ; le fournisseur peut retirer /functions/v1.
export function applicationPath(request) {
  const match = new URL(request.url).pathname.match(/^\/(?:functions\/v1\/)?(?:app|app-d[0-9a-f]{32})(\/.*)?$/);
  if (!match) throw new AppError('not_found', 404);
  return match[1] || '/';
}

// Seconde protection CSRF, en plus du cookie SameSite=Lax. L'origine est fixe : Host et Forwarded ne sont jamais utilisés.
export function requireTrustedOrigin(request, origin, allowInsecure = false) {
  let configured;
  try {
    configured = new URL(origin);
  } catch {
    throw new AppError('application_not_configured', 503);
  }
  if (!allowInsecure && configured.protocol !== 'https:') throw new AppError('application_not_configured', 503);
  if (configured.origin !== origin) throw new AppError('application_not_configured', 503);
  if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) return;
  if (request.headers.get('origin') !== origin) throw new AppError('origin_forbidden', 403);
}

// Lit le flux réel plutôt que de se fier à Content-Length.
export async function readJson(request, maxBytes = BODY_LIMIT_BYTES) {
  if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') {
    throw new AppError('invalid_input', 400);
  }
  const reader = request.body?.getReader();
  if (!reader) throw new AppError('invalid_input', 400);
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > maxBytes) {
        await reader.cancel();
        throw new AppError('payload_too_large', 413);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch {
    throw new AppError('invalid_input', 400);
  }
}

// Convertit les échecs de la couche de données en codes d'erreur stables, sans détail du fournisseur.
export function rows(result) {
  if (result?.error || !Array.isArray(result?.data)) throw new AppError('database_unavailable', 503);
  return result.data;
}

export function nowIso() {
  return new Date().toISOString();
}
