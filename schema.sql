-- IMMO LIBRE - schéma applicatif (schéma app).
-- Appliquer uniquement sur un site function_backend neuf. Conserver ce fichier hors du répertoire functions/.
-- Le texte des migrations ne contient aucune donnée : les annonces de démonstration sont insérées par l'application.

CREATE TABLE app.users (
  id uuid PRIMARY KEY,
  email text NOT NULL UNIQUE,
  password_salt text NOT NULL,
  password_hash text NOT NULL,
  password_iterations integer NOT NULL,
  full_name text NOT NULL,
  phone text,
  role text NOT NULL,
  company_name text,
  is_active boolean NOT NULL,
  badge_verified boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL
);

-- Seuls les condensats de jeton sont stockés. Le jeton en clair ne quitte jamais le cookie du navigateur.
CREATE TABLE app.sessions (
  token_digest text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES app.users (id),
  created_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz
);

CREATE TABLE app.auth_limiter (
  key text PRIMARY KEY,
  window_started_at timestamptz NOT NULL,
  attempt_count integer NOT NULL
);

CREATE TABLE app.listings (
  id uuid PRIMARY KEY,
  owner_id uuid NOT NULL REFERENCES app.users (id),
  owner_role text NOT NULL,
  title text NOT NULL,
  description text NOT NULL,
  region text NOT NULL,
  prefecture text NOT NULL,
  commune text,
  quartier text NOT NULL,
  property_type text NOT NULL,
  price_gnf bigint NOT NULL,
  bedrooms integer NOT NULL,
  bathrooms integer NOT NULL,
  area_m2 integer,
  furnished boolean NOT NULL,
  contact_phone text NOT NULL,
  whatsapp boolean NOT NULL,
  status text NOT NULL,
  is_demo boolean NOT NULL,
  badge_verified boolean NOT NULL DEFAULT false,
  verified_at timestamptz,
  verified_by uuid REFERENCES app.users (id),
  rejection_reason text,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL
);

CREATE TABLE app.listing_photos (
  id uuid PRIMARY KEY,
  listing_id uuid NOT NULL REFERENCES app.listings (id),
  owner_id uuid NOT NULL REFERENCES app.users (id),
  object_path text NOT NULL,
  kind text NOT NULL,
  status text NOT NULL,
  content_type text,
  size_bytes integer,
  sort_order integer NOT NULL,
  created_at timestamptz NOT NULL
);

CREATE TABLE app.visit_requests (
  id uuid PRIMARY KEY,
  listing_id uuid NOT NULL REFERENCES app.listings (id),
  tenant_id uuid NOT NULL REFERENCES app.users (id),
  owner_id uuid NOT NULL REFERENCES app.users (id),
  preferred_date text NOT NULL,
  message text NOT NULL,
  contact_phone text NOT NULL,
  status text NOT NULL,
  owner_note text,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL
);

CREATE TABLE app.subscriptions (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL UNIQUE REFERENCES app.users (id),
  plan_id text NOT NULL,
  status text NOT NULL,
  provider text,
  provider_reference text,
  current_period_start timestamptz,
  current_period_end timestamptz,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL
);

CREATE INDEX sessions_user_idx ON app.sessions (user_id);
CREATE INDEX listings_status_idx ON app.listings (status);
CREATE INDEX listings_region_idx ON app.listings (region);
CREATE INDEX listings_owner_idx ON app.listings (owner_id);
CREATE INDEX listing_photos_listing_idx ON app.listing_photos (listing_id);
CREATE INDEX visit_requests_listing_idx ON app.visit_requests (listing_id);
CREATE INDEX visit_requests_tenant_idx ON app.visit_requests (tenant_id);
CREATE INDEX visit_requests_owner_idx ON app.visit_requests (owner_id);
