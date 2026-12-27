ALTER TABLE "research" ADD COLUMN "student_cnics" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "research" ADD COLUMN "supervisor_cnics" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
CREATE INDEX "research_student_cnics_gin" ON "research" USING gin ("student_cnics");--> statement-breakpoint
CREATE INDEX "research_supervisor_cnics_gin" ON "research" USING gin ("supervisor_cnics");