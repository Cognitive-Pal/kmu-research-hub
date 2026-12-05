CREATE TYPE "public"."cosupervisor_request_status" AS ENUM('pending', 'approved', 'refused', 'withdrawn');--> statement-breakpoint
CREATE TABLE "cosupervisor_requests" (
	"id" text PRIMARY KEY NOT NULL,
	"research_id" text NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"organisation" text NOT NULL,
	"designation" text NOT NULL,
	"reason" text NOT NULL,
	"status" "cosupervisor_request_status" NOT NULL,
	"requested_by" text NOT NULL,
	"decided_by" text,
	"decided_at" timestamp with time zone,
	"note" text,
	"created_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "cosupervisor_requests" ADD CONSTRAINT "cosupervisor_requests_research_id_research_id_fk" FOREIGN KEY ("research_id") REFERENCES "public"."research"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "cosupervisor_requests_research_idx" ON "cosupervisor_requests" USING btree ("research_id");--> statement-breakpoint
CREATE UNIQUE INDEX "cosupervisor_requests_one_pending" ON "cosupervisor_requests" USING btree ("research_id") WHERE "cosupervisor_requests"."status" = 'pending';