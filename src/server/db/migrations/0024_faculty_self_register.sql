DROP INDEX "students_cnic_uq";--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "cnic" text;--> statement-breakpoint
ALTER TABLE "supervisors" ADD COLUMN "admin_seen_at" timestamp with time zone;--> statement-breakpoint
-- Student CNICs move to profiles, so one index covers students and faculty.
UPDATE "profiles" SET "cnic" = "students"."cnic" FROM "students" WHERE "students"."user_id" = "profiles"."id" AND "students"."cnic" IS NOT NULL;--> statement-breakpoint
-- Supervisors added by their admin before self-registration are not new to that admin.
UPDATE "supervisors" SET "admin_seen_at" = "created_at";--> statement-breakpoint
CREATE UNIQUE INDEX "profiles_cnic_uq" ON "profiles" USING btree ("cnic");--> statement-breakpoint
ALTER TABLE "students" DROP COLUMN "cnic";
