// Point d'entrée de la fonction Edge déployée. Les modules _qoder sont injectés par la plateforme au déploiement.
import { createSiteContext, createDatabaseClient, errorResponse } from './_qoder/backend.mjs';
import * as storageSdk from './_qoder/storage.mjs';
import { createApplication } from './routes.mjs';
import { PUBLIC_ORIGIN } from './http.mjs';

// La documentation décrit deux formes d'injection du stockage ; la forme réellement présente est utilisée.
function resolveStorage() {
  if (typeof storageSdk.createStorageClient === 'function') return storageSdk.createStorageClient();
  if (storageSdk.storage) return storageSdk.storage;
  throw new Error('storage_sdk_unavailable');
}

const handle = createApplication({
  db: createDatabaseClient(),
  storage: resolveStorage(),
  origin: () => Deno.env.get('APP_ORIGIN') || PUBLIC_ORIGIN,
  setupToken: () => Deno.env.get('APP_ADMIN_SETUP_TOKEN') ?? null,
});

Deno.serve(async (request) => {
  let context;
  try {
    // forwardApplicationCredentials conserve le cookie de session de l'application.
    context = createSiteContext(request, { forwardApplicationCredentials: true });
    return await handle(context);
  } catch (error) {
    return errorResponse(error, context?.requestId);
  }
});
