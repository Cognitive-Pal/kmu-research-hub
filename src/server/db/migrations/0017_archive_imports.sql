CREATE TYPE "public"."archive_import_status" AS ENUM('importing', 'done', 'undone');--> statement-breakpoint
CREATE TABLE "archive_imports" (
	"id" text PRIMARY KEY NOT NULL,
	"institute_id" text NOT NULL,
	"file_name" text NOT NULL,
	"status" "archive_import_status" NOT NULL,
	"row_count" integer NOT NULL,
	"imported_count" integer NOT NULL,
	"skipped" jsonb NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"finished_at" timestamp with time zone,
	"undo_until" timestamp with time zone,
	"undone_at" timestamp with time zone,
	"undone_by" text
);
--> statement-breakpoint
ALTER TABLE "research" ADD COLUMN "archive_pdf_name" text;--> statement-breakpoint
ALTER TABLE "archive_imports" ADD CONSTRAINT "archive_imports_institute_id_institutes_id_fk" FOREIGN KEY ("institute_id") REFERENCES "public"."institutes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "archive_imports_inst_idx" ON "archive_imports" USING btree ("institute_id","created_at");--> statement-breakpoint
CREATE INDEX "research_import_idx" ON "research" USING btree ("import_id") WHERE "research"."import_id" is not null;