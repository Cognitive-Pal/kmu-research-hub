-- Case-insensitive uniqueness within a kind, and trigram search for the pickers.
CREATE UNIQUE INDEX "tags_kind_name_uq" ON "tags" ("kind", lower("name"));
--> statement-breakpoint
CREATE INDEX "tags_name_trgm_idx" ON "tags" USING gin ("name" gin_trgm_ops);
