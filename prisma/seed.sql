-- Seed SQL for CampusPadi
-- Run this in Neon SQL Editor instead of `npx prisma db seed`
-- (Termux/Android cannot load Prisma's x86_64 native binary)

-- Schools already seeded by migration; these use IDs from 20261204 migration

-- Users
INSERT INTO "users" ("id", "phone", "password", "name", "role", "school_id", "department", "student_id", "is_verified", "created_at", "updated_at") VALUES
  ('a1000000-0000-4000-8000-000000000001', '08000000000', '$2b$12$sNtMER/BC5hJBp.nt3Fetu86akCvHhlRYbT6Az6nxZaoDqAojPjGy', 'Super Admin', 'SUPER_ADMIN', '6f1c1d1e-0000-4000-8000-000000000001', NULL, NULL, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('a1000000-0000-4000-8000-000000000002', '08123456789', '$2b$12$pxhaw20spcX4BKfnOHzTP.dfSgGFW2G.iIWXzeup4JMJskbh3nQpe', 'Test Student', 'STUDENT', '6f1c1d1e-0000-4000-8000-000000000001', 'Computer Science', 'U2018/001', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('a1000000-0000-4000-8000-000000000003', '07012345678', '$2b$12$wnB6Xz/s7O4AW4SsBGUX5uMfU8apaouNagld6h4Xv5bF.m7JMkAHe', 'Emeka the Plumber', 'ARTISAN', '6f1c1d1e-0000-4000-8000-000000000001', NULL, NULL, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("phone") DO NOTHING;

-- Artisans
INSERT INTO "artisans" ("id", "user_id", "name", "phone", "skills", "location", "address", "bio", "is_verified", "rating", "review_count", "created_at", "updated_at") VALUES
  ('b1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000003', 'Emeka the Plumber', '07012345678', ARRAY['plumbing', 'pipe_fitting'], 'Agbowo', '12 Agbowo Road, Ibadan', 'Professional plumber with 5 years experience. Available 24/7 for emergencies.', true, 5.0, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('b1000000-0000-4000-8000-000000000002', NULL, 'Amina Electricals', '07087654321', ARRAY['electrical', 'generator_repair'], 'Bodija', '5 Bodija Estate, Ibadan', 'Licensed electrician. Specializes in house wiring and generator repairs.', true, 4.8, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('b1000000-0000-4000-8000-000000000003', NULL, 'Tunde Phone Repair', '07011111111', ARRAY['phone_repair', 'laptop_repair'], 'Sango', 'Sango Market Road, Ibadan', 'I fix all kinds of phones and laptops. Screen replacement expert.', false, 0, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("phone") DO NOTHING;

-- Artisan-School join table (many-to-many)
INSERT INTO "_ArtisanToSchool" ("A", "B") VALUES
  ('b1000000-0000-4000-8000-000000000001', '6f1c1d1e-0000-4000-8000-000000000001'),
  ('b1000000-0000-4000-8000-000000000001', '6f1c1d1e-0000-4000-8000-000000000002'),
  ('b1000000-0000-4000-8000-000000000002', '6f1c1d1e-0000-4000-8000-000000000001'),
  ('b1000000-0000-4000-8000-000000000003', '6f1c1d1e-0000-4000-8000-000000000001'),
  ('b1000000-0000-4000-8000-000000000003', '6f1c1d1e-0000-4000-8000-000000000003')
ON CONFLICT ("A", "B") DO NOTHING;

-- Service request (plumbing, completed)
INSERT INTO "service_requests" ("id", "school_id", "student_id", "artisan_id", "category", "description", "location", "budget", "status", "price", "completed_at", "created_at", "updated_at")
SELECT 'c1000000-0000-4000-8000-000000000001', '6f1c1d1e-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000002', 'b1000000-0000-4000-8000-000000000001', 'plumbing', 'My hostel bathroom pipe is leaking badly. Need urgent repair.', 'Agbowo', 200000, 'COMPLETED', 250000, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "service_requests" WHERE "student_id" = 'a1000000-0000-4000-8000-000000000002' AND "artisan_id" = 'b1000000-0000-4000-8000-000000000001');

-- Review for the service request
INSERT INTO "reviews" ("id", "service_request_id", "reviewer_id", "reviewee_id", "artisan_id", "rating", "comment", "created_at")
SELECT 'd1000000-0000-4000-8000-000000000001', 'c1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000002', 'a1000000-0000-4000-8000-000000000003', 'b1000000-0000-4000-8000-000000000001', 5, 'Emeka came quickly and fixed the leak perfectly. Highly recommended!', CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "reviews" WHERE "service_request_id" = 'c1000000-0000-4000-8000-000000000001');

-- Verify
SELECT 'schools' AS table_name, COUNT(*) AS count FROM "schools"
UNION ALL SELECT 'users', COUNT(*) FROM "users"
UNION ALL SELECT 'artisans', COUNT(*) FROM "artisans"
UNION ALL SELECT 'artisan_schools', COUNT(*) FROM "_ArtisanToSchool"
UNION ALL SELECT 'service_requests', COUNT(*) FROM "service_requests"
UNION ALL SELECT 'reviews', COUNT(*) FROM "reviews";
