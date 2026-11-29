-- The language each member chose: emails and reminders are written in it.
ALTER TABLE users ADD COLUMN langue varchar(2) NOT NULL DEFAULT 'fr',
  ADD CONSTRAINT ck_users_langue CHECK (langue IN ('fr', 'ar'));
ALTER TABLE pending_registrations ADD COLUMN langue varchar(2) NOT NULL DEFAULT 'fr',
  ADD CONSTRAINT ck_pending_registrations_langue CHECK (langue IN ('fr', 'ar'));
