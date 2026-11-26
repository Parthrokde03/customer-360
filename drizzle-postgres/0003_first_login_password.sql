-- Accounts created or reset by an administrator must choose their own password on first sign-in.
ALTER TABLE web_accounts ADD COLUMN IF NOT EXISTS must_change_password boolean NOT NULL DEFAULT false;
ALTER TABLE web_accounts ADD COLUMN IF NOT EXISTS temp_password_expires_at timestamptz;
