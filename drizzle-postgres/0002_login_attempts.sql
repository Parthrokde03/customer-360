CREATE TABLE IF NOT EXISTS login_attempts(id bigserial PRIMARY KEY, email text NOT NULL, ip text NOT NULL, at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS login_attempts_email_at ON login_attempts(email, at);
CREATE INDEX IF NOT EXISTS login_attempts_ip_at ON login_attempts(ip, at);
CREATE INDEX IF NOT EXISTS web_sessions_expires_at ON web_sessions(expires_at);
