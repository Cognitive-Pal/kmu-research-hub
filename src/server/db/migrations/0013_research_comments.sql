CREATE TABLE "comment_notifications" (
	"research_id" text NOT NULL,
	"user_id" text NOT NULL,
	"last_notified_at" timestamp with time zone NOT NULL,
	CONSTRAINT "comment_notifications_research_id_user_id_pk" PRIMARY KEY("research_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "research_comments" (
	"id" text PRIMARY KEY NOT NULL,
	"research_id" text NOT NULL,
	"author_id" text NOT NULL,
	"body" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "comment_notifications" ADD CONSTRAINT "comment_notifications_research_id_research_id_fk" FOREIGN KEY ("research_id") REFERENCES "public"."research"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comment_notifications" ADD CONSTRAINT "comment_notifications_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "research_comments" ADD CONSTRAINT "research_comments_research_id_research_id_fk" FOREIGN KEY ("research_id") REFERENCES "public"."research"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "research_comments" ADD CONSTRAINT "research_comments_author_id_profiles_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "research_comments_research_idx" ON "research_comments" USING btree ("research_id","created_at");