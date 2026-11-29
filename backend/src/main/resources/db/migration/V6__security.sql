-- 1. A sign-up belongs to the browser that started it (hash of its secret). Several may wait for
--    the same address, so nobody can replace someone else's. Waiting ones start again.
DELETE FROM pending_registrations;
ALTER TABLE pending_registrations DROP CONSTRAINT uk_pending_registrations_email;
ALTER TABLE pending_registrations ADD COLUMN token_hash varchar(64) NOT NULL,
  ADD CONSTRAINT uk_pending_registrations_token_hash UNIQUE (token_hash);
CREATE INDEX idx_pending_registrations_email ON pending_registrations (lower(email));

-- 2. Changing a password raises this number, which ends every session opened before.
ALTER TABLE users ADD COLUMN token_version integer NOT NULL DEFAULT 0;

-- 3. Whatever the code does, an item is promised to one person, and one person asks once at a time.
CREATE UNIQUE INDEX uk_demandes_don_accepte ON demandes (don_id) WHERE statut = 'APPROUVEE';
CREATE UNIQUE INDEX uk_demandes_active ON demandes (beneficiaire_id, don_id)
  WHERE statut IN ('EN_ATTENTE', 'APPROUVEE') AND NOT archived;
