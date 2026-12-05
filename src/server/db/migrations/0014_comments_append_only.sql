-- Hand-written: comments are never edited or deleted.
CREATE TRIGGER research_comments_append_only BEFORE UPDATE OR DELETE ON research_comments FOR EACH ROW EXECUTE FUNCTION forbid_change();
