ALTER TABLE "students" ADD COLUMN "cnic" text;--> statement-breakpoint
CREATE UNIQUE INDEX "students_cnic_uq" ON "students" USING btree ("cnic");