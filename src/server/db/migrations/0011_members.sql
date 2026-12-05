-- Hand-written: backfill leads as members, then move "one active research" from the lead column to members.
INSERT INTO research_members (id, research_id, user_id, role, status, active, cross_institute, invited_by, invited_at, responded_at, created_at)
  SELECT 'rmb_' || substr(md5(id), 1, 26), id, lead_student_id, 'lead', 'joined',
         stage IN ('draft','awaiting_supervisor','accepted','revision','title_approved'), false, lead_student_id, created_at, created_at, created_at
  FROM research WHERE lead_student_id IS NOT NULL;
--> statement-breakpoint
DROP INDEX IF EXISTS research_one_active_per_lead;
--> statement-breakpoint
CREATE UNIQUE INDEX members_one_active_research ON research_members (user_id) WHERE status = 'joined' AND active;
--> statement-breakpoint
CREATE UNIQUE INDEX members_once_per_research ON research_members (research_id, user_id) WHERE status IN ('invited','awaiting_admins','joined');
