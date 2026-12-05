
CREATE TYPE "SchoolType" AS ENUM ('UNIVERSITY', 'POLYTECHNIC', 'COLLEGE_OF_EDUCATION');

ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'ARTISAN';
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'VENDOR';
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'PRINT_SHOP';
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'TUTOR';

CREATE TABLE "schools" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "short_name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "type" "SchoolType" NOT NULL DEFAULT 'UNIVERSITY',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "schools_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "schools_name_key" ON "schools"("name");
CREATE UNIQUE INDEX "schools_short_name_key" ON "schools"("short_name");
CREATE UNIQUE INDEX "schools_slug_key" ON "schools"("slug");
CREATE INDEX "schools_state_city_idx" ON "schools"("state", "city");

INSERT INTO "schools" ("id", "name", "short_name", "slug", "state", "city", "type", "updated_at") VALUES
  ('6f1c1d1e-0000-4000-8000-000000000001', 'University of Ibadan', 'UI', 'university-of-ibadan', 'Oyo', 'Ibadan', 'UNIVERSITY', CURRENT_TIMESTAMP),
  ('6f1c1d1e-0000-4000-8000-000000000002', 'The Polytechnic, Ibadan', 'POLY_IBADAN', 'the-polytechnic-ibadan', 'Oyo', 'Ibadan', 'POLYTECHNIC', CURRENT_TIMESTAMP),
  ('6f1c1d1e-0000-4000-8000-000000000003', 'Lead City University', 'LEAD_CITY', 'lead-city-university', 'Oyo', 'Ibadan', 'UNIVERSITY', CURRENT_TIMESTAMP),
  ('6f1c1d1e-0000-4000-8000-000000000004', 'Ladoke Akintola University of Technology', 'LAUTECH', 'lautech', 'Oyo', 'Ogbomoso', 'UNIVERSITY', CURRENT_TIMESTAMP)
ON CONFLICT ("short_name") DO NOTHING;

ALTER TABLE "users" RENAME COLUMN "isVerified" TO "is_verified";
ALTER TABLE "users" RENAME COLUMN "profileImage" TO "profile_image";
ALTER TABLE "users" RENAME COLUMN "studentId" TO "student_id";

ALTER TABLE "users" ADD COLUMN "school_id" TEXT;

UPDATE "users" u SET "school_id" = s."id"
FROM "schools" s
WHERE s."short_name" = u."school"::text;

ALTER TABLE "users" ALTER COLUMN "school_id" SET NOT NULL;
ALTER TABLE "users" DROP COLUMN "school";

DROP INDEX "users_studentId_key";
CREATE UNIQUE INDEX "users_student_id_key" ON "users"("student_id");
CREATE INDEX "users_school_id_idx" ON "users"("school_id");
CREATE INDEX "users_role_idx" ON "users"("role");

ALTER TABLE "users" ADD CONSTRAINT "users_school_id_fkey"
  FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "artisans" RENAME COLUMN "isVerified" TO "is_verified";

CREATE TABLE "_ArtisanToSchool" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL
);

INSERT INTO "_ArtisanToSchool" ("A", "B")
SELECT a."id", s."id"
FROM "artisans" a
JOIN "schools" s ON s."short_name" = ANY (a."schools"::text[]);

ALTER TABLE "artisans" DROP COLUMN "schools";

CREATE UNIQUE INDEX "_ArtisanToSchool_AB_unique" ON "_ArtisanToSchool"("A", "B");
CREATE INDEX "_ArtisanToSchool_B_index" ON "_ArtisanToSchool"("B");

ALTER TABLE "_ArtisanToSchool" ADD CONSTRAINT "_ArtisanToSchool_A_fkey"
  FOREIGN KEY ("A") REFERENCES "artisans"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "_ArtisanToSchool" ADD CONSTRAINT "_ArtisanToSchool_B_fkey"
  FOREIGN KEY ("B") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "service_requests" ADD COLUMN "school_id" TEXT;
UPDATE "service_requests" r SET "school_id" = s."id"
FROM "schools" s WHERE s."short_name" = r."school"::text;
ALTER TABLE "service_requests" ALTER COLUMN "school_id" SET NOT NULL;
ALTER TABLE "service_requests" DROP COLUMN "school";
ALTER TABLE "service_requests" ALTER COLUMN "budget" SET DATA TYPE INTEGER USING ROUND("budget" * 100)::INTEGER;
ALTER TABLE "service_requests" ALTER COLUMN "price" SET DATA TYPE INTEGER USING ROUND("price" * 100)::INTEGER;

CREATE INDEX "service_requests_school_id_status_idx" ON "service_requests"("school_id", "status");
CREATE INDEX "service_requests_artisan_id_idx" ON "service_requests"("artisan_id");
CREATE INDEX "service_requests_student_id_idx" ON "service_requests"("student_id");

ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_school_id_fkey"
  FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "reviews_artisan_id_idx" ON "reviews"("artisan_id");

ALTER TABLE "materials" RENAME COLUMN "isApproved" TO "is_approved";
ALTER TABLE "materials" ADD COLUMN "school_id" TEXT;
UPDATE "materials" m SET "school_id" = s."id"
FROM "schools" s WHERE s."short_name" = m."school"::text;
ALTER TABLE "materials" ALTER COLUMN "school_id" SET NOT NULL;
ALTER TABLE "materials" DROP COLUMN "school";
ALTER TABLE "materials" ALTER COLUMN "price" SET DATA TYPE INTEGER USING ROUND("price" * 100)::INTEGER;
ALTER TABLE "materials" ALTER COLUMN "price" SET DEFAULT 0;

CREATE INDEX "materials_school_id_course_code_idx" ON "materials"("school_id", "course_code");
CREATE INDEX "materials_uploader_id_idx" ON "materials"("uploader_id");

ALTER TABLE "materials" ADD CONSTRAINT "materials_school_id_fkey"
  FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "vendors" RENAME COLUMN "isVerified" TO "is_verified";
ALTER TABLE "vendors" ADD COLUMN "owner_id" TEXT,
  ADD COLUMN "logo_url" TEXT,
  ADD COLUMN "is_open" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "school_id" TEXT;
UPDATE "vendors" v SET "school_id" = s."id"
FROM "schools" s WHERE s."short_name" = v."school"::text;
ALTER TABLE "vendors" ALTER COLUMN "school_id" SET NOT NULL;
ALTER TABLE "vendors" DROP COLUMN "school";

CREATE INDEX "vendors_school_id_is_verified_is_open_idx" ON "vendors"("school_id", "is_verified", "is_open");
CREATE INDEX "vendors_owner_id_idx" ON "vendors"("owner_id");

ALTER TABLE "vendors" ADD CONSTRAINT "vendors_owner_id_fkey"
  FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "vendors" ADD CONSTRAINT "vendors_school_id_fkey"
  FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "menu_items" RENAME COLUMN "isAvailable" TO "is_available";
ALTER TABLE "menu_items" ADD COLUMN "is_student_special" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "preparation_time" INTEGER;
ALTER TABLE "menu_items" ALTER COLUMN "price" SET DATA TYPE INTEGER USING ROUND("price" * 100)::INTEGER;

CREATE INDEX "menu_items_vendor_id_is_available_idx" ON "menu_items"("vendor_id", "is_available");

ALTER TABLE "food_orders" RENAME COLUMN "total_price" TO "total_amount";
ALTER TABLE "food_orders" ADD COLUMN "delivery_fee" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "notes" TEXT;
ALTER TABLE "food_orders" ALTER COLUMN "total_amount" SET DATA TYPE INTEGER USING ROUND("total_amount" * 100)::INTEGER;
ALTER TABLE "food_orders" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "food_orders" ALTER COLUMN "status" SET DATA TYPE "FoodOrderStatus" USING "status"::"FoodOrderStatus";
ALTER TABLE "food_orders" ALTER COLUMN "status" SET DEFAULT 'PENDING';

CREATE INDEX "food_orders_student_id_status_idx" ON "food_orders"("student_id", "status");
CREATE INDEX "food_orders_vendor_id_status_idx" ON "food_orders"("vendor_id", "status");

ALTER TABLE "food_order_items" RENAME COLUMN "price" TO "unit_price";
ALTER TABLE "food_order_items" ALTER COLUMN "unit_price" SET DATA TYPE INTEGER USING ROUND("unit_price" * 100)::INTEGER;
ALTER TABLE "food_order_items" ADD COLUMN "subtotal" INTEGER;
UPDATE "food_order_items" SET "subtotal" = "unit_price" * "quantity";
ALTER TABLE "food_order_items" ALTER COLUMN "subtotal" SET NOT NULL;

ALTER TABLE "accommodations" RENAME COLUMN "isVerified" TO "is_verified";
ALTER TABLE "accommodations" RENAME COLUMN "isAvailable" TO "is_available";
ALTER TABLE "accommodations" ADD COLUMN "school_id" TEXT;
UPDATE "accommodations" a SET "school_id" = s."id"
FROM "schools" s WHERE s."short_name" = a."school"::text;
ALTER TABLE "accommodations" ALTER COLUMN "school_id" SET NOT NULL;
ALTER TABLE "accommodations" DROP COLUMN "school";
ALTER TABLE "accommodations" ALTER COLUMN "price" SET DATA TYPE INTEGER USING ROUND("price" * 100)::INTEGER;

CREATE INDEX "accommodations_school_id_is_verified_is_available_idx"
  ON "accommodations"("school_id", "is_verified", "is_available");
CREATE INDEX "accommodations_listed_by_id_idx" ON "accommodations"("listed_by_id");
CREATE UNIQUE INDEX "accommodation_inquiries_accommodation_id_student_id_key"
  ON "accommodation_inquiries"("accommodation_id", "student_id");

ALTER TABLE "accommodations" ADD CONSTRAINT "accommodations_school_id_fkey"
  FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "group_projects" ADD COLUMN "school_id" TEXT;
UPDATE "group_projects" g SET "school_id" = s."id"
FROM "schools" s WHERE s."short_name" = g."school"::text;
ALTER TABLE "group_projects" ALTER COLUMN "school_id" SET NOT NULL;
ALTER TABLE "group_projects" DROP COLUMN "school";
CREATE INDEX "group_projects_school_id_status_idx" ON "group_projects"("school_id", "status");
ALTER TABLE "group_projects" ADD CONSTRAINT "group_projects_school_id_fkey"
  FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "resit_squads" ADD COLUMN "school_id" TEXT;
UPDATE "resit_squads" g SET "school_id" = s."id"
FROM "schools" s WHERE s."short_name" = g."school"::text;
ALTER TABLE "resit_squads" ALTER COLUMN "school_id" SET NOT NULL;
ALTER TABLE "resit_squads" DROP COLUMN "school";
CREATE INDEX "resit_squads_school_id_status_idx" ON "resit_squads"("school_id", "status");
ALTER TABLE "resit_squads" ADD CONSTRAINT "resit_squads_school_id_fkey"
  FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ride_pools" ADD COLUMN "school_id" TEXT;
UPDATE "ride_pools" p SET "school_id" = s."id"
FROM "schools" s WHERE s."short_name" = p."school"::text;
ALTER TABLE "ride_pools" ALTER COLUMN "school_id" SET NOT NULL;
ALTER TABLE "ride_pools" DROP COLUMN "school";
ALTER TABLE "ride_pools" ALTER COLUMN "price_per_rider" SET DATA TYPE INTEGER USING ROUND("price_per_rider" * 100)::INTEGER;
CREATE INDEX "ride_pools_school_id_status_departure_time_idx" ON "ride_pools"("school_id", "status", "departure_time");
ALTER TABLE "ride_pools" ADD CONSTRAINT "ride_pools_school_id_fkey"
  FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "safe_walks" ADD COLUMN "school_id" TEXT;
UPDATE "safe_walks" w SET "school_id" = s."id"
FROM "schools" s WHERE s."short_name" = w."school"::text;
ALTER TABLE "safe_walks" ALTER COLUMN "school_id" SET NOT NULL;
ALTER TABLE "safe_walks" DROP COLUMN "school";
CREATE INDEX "safe_walks_school_id_status_departure_time_idx" ON "safe_walks"("school_id", "status", "departure_time");
ALTER TABLE "safe_walks" ADD CONSTRAINT "safe_walks_school_id_fkey"
  FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "tutors" RENAME COLUMN "isVerified" TO "is_verified";
ALTER TABLE "tutors" ALTER COLUMN "rate" SET DATA TYPE INTEGER USING ROUND("rate" * 100)::INTEGER;
ALTER TABLE "tutors" ALTER COLUMN "rate" SET DEFAULT 0;

ALTER TABLE "tutor_sessions" ALTER COLUMN "price" SET DATA TYPE INTEGER USING ROUND("price" * 100)::INTEGER;
CREATE INDEX "tutor_sessions_tutor_id_status_idx" ON "tutor_sessions"("tutor_id", "status");
CREATE INDEX "tutor_sessions_student_id_status_idx" ON "tutor_sessions"("student_id", "status");

ALTER TABLE "print_shops" RENAME COLUMN "isVerified" TO "is_verified";
ALTER TABLE "print_shops" RENAME COLUMN "pricePerPage" TO "price_per_page";
ALTER TABLE "print_shops" ADD COLUMN "owner_id" TEXT, ADD COLUMN "school_id" TEXT;
UPDATE "print_shops" p SET "school_id" = s."id"
FROM "schools" s WHERE s."short_name" = p."school"::text;
ALTER TABLE "print_shops" ALTER COLUMN "school_id" SET NOT NULL;
ALTER TABLE "print_shops" DROP COLUMN "school";
ALTER TABLE "print_shops" ALTER COLUMN "price_per_page" SET DATA TYPE INTEGER USING ROUND("price_per_page" * 100)::INTEGER;
ALTER TABLE "print_shops" ALTER COLUMN "price_per_page" SET DEFAULT 1000;

CREATE INDEX "print_shops_school_id_is_verified_idx" ON "print_shops"("school_id", "is_verified");
CREATE INDEX "print_shops_owner_id_idx" ON "print_shops"("owner_id");

ALTER TABLE "print_shops" ADD CONSTRAINT "print_shops_owner_id_fkey"
  FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "print_shops" ADD CONSTRAINT "print_shops_school_id_fkey"
  FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "print_jobs" ALTER COLUMN "total_price" SET DATA TYPE INTEGER USING ROUND("total_price" * 100)::INTEGER;
CREATE INDEX "print_jobs_shop_id_status_idx" ON "print_jobs"("shop_id", "status");
CREATE INDEX "print_jobs_student_id_idx" ON "print_jobs"("student_id");

DROP TYPE "School";
