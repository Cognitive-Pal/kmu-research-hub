CREATE TRIGGER audit_log_append_only BEFORE UPDATE OR DELETE ON audit_log FOR EACH ROW EXECUTE FUNCTION forbid_change();
--> statement-breakpoint
CREATE TRIGGER rule_versions_append_only BEFORE UPDATE OR DELETE ON rule_versions FOR EACH ROW EXECUTE FUNCTION forbid_change();
--> statement-breakpoint
INSERT INTO university_rules (id, rules, version, updated_at, updated_by) VALUES (
  'current',
  '{"warnAt":50,"blockAt":80,"maxStudents":20,"maxCoSupervisors":1,"groupPlaces":1,"coAuthorInviteDays":7,"supervisorInviteDays":7,"slipDays":14,"requestReminderDays":7,"pdfAccess":"kmu_users","keywordsMin":3,"keywordsMax":6,"meaningFloor":0.55,"meaningCeil":0.92}',
  1, '2026-11-28T00:00:00Z', NULL
) ON CONFLICT (id) DO NOTHING;
