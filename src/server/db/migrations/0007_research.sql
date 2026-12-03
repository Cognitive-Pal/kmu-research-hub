CREATE TYPE "public"."research_source" AS ENUM('submitted', 'archive');--> statement-breakpoint
CREATE TYPE "public"."research_stage" AS ENUM('draft', 'awaiting_supervisor', 'accepted', 'revision', 'title_approved', 'rejected', 'withdrawn', 'completed');--> statement-breakpoint
CREATE TYPE "public"."similarity_band" AS ENUM('original', 'review', 'blocked');--> statement-breakpoint
CREATE TYPE "public"."supervision_status" AS ENUM('pending', 'accepted', 'declined', 'withdrawn');--> statement-breakpoint
CREATE TABLE "research" (
	"id" text PRIMARY KEY NOT NULL,
	"source" "research_source" NOT NULL,
	"institute_id" text NOT NULL,
	"program_id" text,
	"program_label" text,
	"lead_student_id" text,
	"title" text NOT NULL,
	"title_norm" text NOT NULL,
	"keywords" text[] DEFAULT '{}'::text[] NOT NULL,
	"abstract" text,
	"stage" "research_stage" NOT NULL,
	"supervisor_id" text,
	"supervisor_name" text,
	"student_names" text,
	"co_supervisor_id" text,
	"research_code" text,
	"year" integer,
	"latest_check_id" text,
	"permission" jsonb,
	"revision_note" text,
	"reject_note" text,
	"embedding" vector(1024),
	"embedding_model" text,
	"accepted_at" timestamp with time zone,
	"approved_at" timestamp with time zone,
	"pdf_file_id" text,
	"import_id" text,
	"version" integer NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "research_events" (
	"id" text PRIMARY KEY NOT NULL,
	"research_id" text NOT NULL,
	"actor_id" text,
	"kind" text NOT NULL,
	"data" jsonb,
	"created_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "similarity_checks" (
	"id" text PRIMARY KEY NOT NULL,
	"research_id" text,
	"user_id" text NOT NULL,
	"title_checked" text NOT NULL,
	"keywords_checked" text[] NOT NULL,
	"overall" integer NOT NULL,
	"band" "similarity_band" NOT NULL,
	"matches" jsonb NOT NULL,
	"rules_version" integer NOT NULL,
	"created_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "supervision_confirmations" (
	"request_id" text NOT NULL,
	"student_id" text NOT NULL,
	"confirmed_by" text NOT NULL,
	"confirmed_at" timestamp with time zone NOT NULL,
	CONSTRAINT "supervision_confirmations_request_id_student_id_pk" PRIMARY KEY("request_id","student_id")
);
--> statement-breakpoint
CREATE TABLE "supervision_requests" (
	"id" text PRIMARY KEY NOT NULL,
	"research_id" text NOT NULL,
	"supervisor_id" text NOT NULL,
	"status" "supervision_status" NOT NULL,
	"decline_reason" text,
	"created_at" timestamp with time zone NOT NULL,
	"decided_at" timestamp with time zone,
	"reminded_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "research" ADD CONSTRAINT "research_institute_id_institutes_id_fk" FOREIGN KEY ("institute_id") REFERENCES "public"."institutes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "research" ADD CONSTRAINT "research_program_id_programs_id_fk" FOREIGN KEY ("program_id") REFERENCES "public"."programs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "research" ADD CONSTRAINT "research_lead_student_id_profiles_id_fk" FOREIGN KEY ("lead_student_id") REFERENCES "public"."profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "research" ADD CONSTRAINT "research_supervisor_id_profiles_id_fk" FOREIGN KEY ("supervisor_id") REFERENCES "public"."profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "research" ADD CONSTRAINT "research_co_supervisor_id_profiles_id_fk" FOREIGN KEY ("co_supervisor_id") REFERENCES "public"."profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "research_events" ADD CONSTRAINT "research_events_research_id_research_id_fk" FOREIGN KEY ("research_id") REFERENCES "public"."research"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "similarity_checks" ADD CONSTRAINT "similarity_checks_research_id_research_id_fk" FOREIGN KEY ("research_id") REFERENCES "public"."research"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supervision_confirmations" ADD CONSTRAINT "supervision_confirmations_request_id_supervision_requests_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."supervision_requests"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supervision_confirmations" ADD CONSTRAINT "supervision_confirmations_student_id_profiles_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supervision_requests" ADD CONSTRAINT "supervision_requests_research_id_research_id_fk" FOREIGN KEY ("research_id") REFERENCES "public"."research"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supervision_requests" ADD CONSTRAINT "supervision_requests_supervisor_id_profiles_id_fk" FOREIGN KEY ("supervisor_id") REFERENCES "public"."profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "research_inst_stage_idx" ON "research" USING btree ("institute_id","stage");--> statement-breakpoint
CREATE INDEX "research_supervisor_idx" ON "research" USING btree ("supervisor_id");--> statement-breakpoint
CREATE INDEX "research_events_research_idx" ON "research_events" USING btree ("research_id","created_at");--> statement-breakpoint
CREATE INDEX "similarity_checks_research_idx" ON "similarity_checks" USING btree ("research_id");--> statement-breakpoint
CREATE INDEX "supervision_requests_supervisor_idx" ON "supervision_requests" USING btree ("supervisor_id","status");