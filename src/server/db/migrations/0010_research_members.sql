CREATE TYPE "public"."member_role" AS ENUM('lead', 'co_author');--> statement-breakpoint
CREATE TYPE "public"."member_status" AS ENUM('invited', 'awaiting_admins', 'joined', 'declined', 'expired', 'removed');--> statement-breakpoint
CREATE TABLE "research_members" (
	"id" text PRIMARY KEY NOT NULL,
	"research_id" text NOT NULL,
	"user_id" text NOT NULL,
	"role" "member_role" NOT NULL,
	"status" "member_status" NOT NULL,
	"active" boolean NOT NULL,
	"cross_institute" boolean NOT NULL,
	"home_admin_approved_by" text,
	"home_admin_approved_at" timestamp with time zone,
	"other_admin_approved_by" text,
	"other_admin_approved_at" timestamp with time zone,
	"invited_by" text NOT NULL,
	"invited_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone,
	"responded_at" timestamp with time zone,
	"created_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "research_members" ADD CONSTRAINT "research_members_research_id_research_id_fk" FOREIGN KEY ("research_id") REFERENCES "public"."research"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "research_members" ADD CONSTRAINT "research_members_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "research_members_research_idx" ON "research_members" USING btree ("research_id");--> statement-breakpoint
CREATE INDEX "research_members_user_idx" ON "research_members" USING btree ("user_id","status");