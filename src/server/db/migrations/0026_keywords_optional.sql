-- Keywords are optional: the stored minimum drops to 0, kept in the rule history like any change.
WITH changed AS (
  UPDATE university_rules
  SET rules = jsonb_set(rules, '{keywordsMin}', '0'), version = version + 1, updated_at = '2026-12-26T00:00:00Z', updated_by = NULL
  WHERE id = 'current' AND (rules->>'keywordsMin')::int > 0
  RETURNING version, rules
)
INSERT INTO rule_versions (id, version, rules, note, created_at, created_by)
SELECT 'rv_keywords_optional', version, rules, 'Keywords became optional for students.', '2026-12-26T00:00:00Z', 'system' FROM changed;
