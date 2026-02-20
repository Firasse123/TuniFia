-- Ensure required columns on users
ALTER TABLE "users"
  ALTER COLUMN "name" SET NOT NULL,
  ALTER COLUMN "imageUrl" SET NOT NULL;
