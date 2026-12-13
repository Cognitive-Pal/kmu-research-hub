DROP INDEX "research_library_idx";--> statement-breakpoint
CREATE INDEX "research_library_idx" ON "research" USING btree ("year" DESC NULLS LAST,"id") WHERE ("research"."stage" in ('awaiting_supervisor', 'accepted', 'revision', 'title_approved', 'completed') or "research"."source" = 'archive') and not "research"."hidden";--> statement-breakpoint
-- Research sent before this change has no year yet; the library sorts and filters by it.
UPDATE "research" SET "year" = extract(year from "updated_at" at time zone 'Asia/Karachi')::int WHERE "source" = 'submitted' AND "year" IS NULL AND "stage" in ('awaiting_supervisor', 'accepted', 'revision');
