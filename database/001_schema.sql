BEGIN;
CREATE TABLE IF NOT EXISTS store_settings(id integer PRIMARY KEY CHECK(id=1), data jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS products(id text PRIMARY KEY, name text NOT NULL, description text NOT NULL, category text NOT NULL CHECK(category IN ('Smashes','Acompanhamentos','Bebidas')), price_cents integer CHECK(price_cents BETWEEN 0 AND 1000000), image text NOT NULL, image_style text NOT NULL DEFAULT 'poster', active boolean NOT NULL DEFAULT true, sort_order integer NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS orders(id uuid PRIMARY KEY, code text UNIQUE NOT NULL, request_hash text NOT NULL, customer_name text NOT NULL, customer_phone text NOT NULL, fulfillment text NOT NULL CHECK(fulfillment IN ('delivery','pickup')), address jsonb, payment text NOT NULL, notes text NOT NULL, items jsonb NOT NULL, subtotal_cents integer, delivery_cents integer, total_cents integer, status text NOT NULL DEFAULT 'awaiting_whatsapp' CHECK(status IN ('awaiting_whatsapp','confirmed','preparing','ready','completed','cancelled')), whatsapp_url text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS orders_created ON orders(created_at DESC);
CREATE TABLE IF NOT EXISTS request_limits(key text PRIMARY KEY, count integer NOT NULL, expires_at timestamptz NOT NULL);
COMMIT;
