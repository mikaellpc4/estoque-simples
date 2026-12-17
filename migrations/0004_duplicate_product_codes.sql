-- Only for databases that still have the original unique code column.
-- Skip this migration if legacy_code was already populated manually.
ALTER TABLE products RENAME COLUMN code TO legacy_code;
ALTER TABLE products ADD COLUMN code TEXT;
UPDATE products SET code = legacy_code WHERE code IS NULL;
CREATE INDEX IF NOT EXISTS products_code_idx ON products(code);
