-- Hand-written: array_to_string is only stable for polymorphic arrays, so a generated column needs this immutable wrapper.
CREATE FUNCTION f_kw(text[]) RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT coalesce(array_to_string($1, ' '), '') $$;
