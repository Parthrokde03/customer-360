CREATE TABLE web_accounts(email text PRIMARY KEY, name text NOT NULL, salt text NOT NULL, hash text NOT NULL);
CREATE TABLE web_sessions(digest text PRIMARY KEY, email text NOT NULL REFERENCES web_accounts(email), expires_at timestamptz NOT NULL);
CREATE TABLE file_contents(key text PRIMARY KEY, bytes bytea NOT NULL);
CREATE FUNCTION json_extract(doc text, path text) RETURNS text LANGUAGE sql IMMUTABLE AS $$ SELECT doc::jsonb ->> substr(path,3) $$;
CREATE FUNCTION json_each(doc text) RETURNS TABLE(value text) LANGUAGE sql IMMUTABLE AS $$ SELECT jsonb_array_elements_text(doc::jsonb) $$;
CREATE FUNCTION json_each(doc text, path text) RETURNS TABLE(value text) LANGUAGE sql IMMUTABLE AS $$ SELECT jsonb_array_elements_text(doc::jsonb -> substr(path,3)) $$;
