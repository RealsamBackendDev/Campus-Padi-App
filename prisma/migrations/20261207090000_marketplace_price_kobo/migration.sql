ALTER TABLE "marketplace_listings"
  ALTER COLUMN "price" TYPE INTEGER USING ROUND("price" * 100)::INTEGER;
