-- Hand-written: Drizzle cannot express these operator classes, partial unique indexes and triggers cleanly.
CREATE INDEX research_title_trgm ON research USING gin (title_norm gin_trgm_ops);
--> statement-breakpoint
CREATE INDEX research_embedding_hnsw ON research USING hnsw (embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64);
--> statement-breakpoint
CREATE UNIQUE INDEX research_code_uq ON research (research_code) WHERE research_code IS NOT NULL;
--> statement-breakpoint
-- One active research per lead student (groups add co-authors in plan 05 with their own rule).
CREATE UNIQUE INDEX research_one_active_per_lead ON research (lead_student_id)
  WHERE stage IN ('draft','awaiting_supervisor','accepted','revision','title_approved') AND lead_student_id IS NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX supervision_one_pending ON supervision_requests (research_id) WHERE status = 'pending';
--> statement-breakpoint
CREATE TRIGGER similarity_checks_append_only BEFORE UPDATE OR DELETE ON similarity_checks FOR EACH ROW EXECUTE FUNCTION forbid_change();
--> statement-breakpoint
CREATE TRIGGER research_events_append_only BEFORE UPDATE OR DELETE ON research_events FOR EACH ROW EXECUTE FUNCTION forbid_change();
