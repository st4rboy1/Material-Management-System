-- Remove deprecated category visual fields
ALTER TABLE "categories"
DROP COLUMN IF EXISTS "color",
DROP COLUMN IF EXISTS "logo_url";
