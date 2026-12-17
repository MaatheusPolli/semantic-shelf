CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS unaccent;

-- unaccent não é IMMUTABLE; wrapper necessário para uso em coluna gerada/índice
CREATE OR REPLACE FUNCTION immutable_unaccent(text) RETURNS text
  LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
  AS $$ SELECT public.unaccent('public.unaccent', $1) $$;

CREATE TABLE IF NOT EXISTS products (
  id            text PRIMARY KEY,
  name          text NOT NULL,
  brand         text NOT NULL,
  category      text NOT NULL,
  subcategory   text,
  price         numeric(10,2) NOT NULL,
  in_stock      boolean NOT NULL DEFAULT true,
  attributes    jsonb NOT NULL DEFAULT '{}',
  description   text NOT NULL DEFAULT '',
  search_text   text NOT NULL DEFAULT '',
  recipe_hash   text,                     -- hash de buildSearchText (versão + conteúdo)
  tsv           tsvector GENERATED ALWAYS AS (
                  to_tsvector('portuguese', immutable_unaccent(search_text))
                ) STORED,
  updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS product_embeddings (
  product_id    text NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  model         text NOT NULL,            -- embeddings versionados por modelo
  recipe_hash   text NOT NULL,
  embedding     vector(1024) NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (product_id, model)
);

CREATE TABLE IF NOT EXISTS ingest_runs (
  id            bigserial PRIMARY KEY,
  model         text NOT NULL,
  products_seen int NOT NULL,
  embedded      int NOT NULL,
  tokens        int NOT NULL DEFAULT 0,
  cost_usd      numeric(10,6) NOT NULL DEFAULT 0,
  started_at    timestamptz NOT NULL DEFAULT now(),
  finished_at   timestamptz
);

CREATE INDEX IF NOT EXISTS products_tsv_idx      ON products USING gin (tsv);
CREATE INDEX IF NOT EXISTS products_brand_idx    ON products (brand);
CREATE INDEX IF NOT EXISTS products_category_idx ON products (category);
CREATE INDEX IF NOT EXISTS products_price_idx    ON products (price);
CREATE INDEX IF NOT EXISTS product_embeddings_hnsw_idx
  ON product_embeddings USING hnsw (embedding vector_cosine_ops);
