-- Cleans the structure left by years of ddl-auto=update. Runs in one transaction:
-- any failed check leaves the database exactly as it was.

-- ── 0. Refuse to run if something we are about to drop holds data ───────────
DO $$
DECLARE bad text;
BEGIN
  IF EXISTS (SELECT 1 FROM demandes_aide) THEN RAISE EXCEPTION 'demandes_aide is not empty'; END IF;
  IF EXISTS (SELECT 1 FROM dons WHERE dtype <> 'MATERIEL')
     OR EXISTS (SELECT 1 FROM dons d LEFT JOIN dons_materiel m ON m.id = d.id WHERE m.id IS NULL) THEN
    RAISE EXCEPTION 'dons holds rows that are not material dons';
  END IF;
  IF EXISTS (SELECT 1 FROM beneficiaires b WHERE num_nonnulls(ages_enfants, classe, etablissement, gouvernorat,
       niveau_scolaire, nombre_enfants, revenu_familial, situation_familiale, situation_logement, type,
       situation_professionnelle, description) > 0) THEN
    RAISE EXCEPTION 'beneficiaires holds data';
  END IF;
  IF EXISTS (SELECT 1 FROM users WHERE dtype <> 'USER' OR archived_at IS NOT NULL OR verification_code IS NOT NULL)
     OR EXISTS (SELECT 1 FROM dons WHERE archived_at IS NOT NULL) THEN
    RAISE EXCEPTION 'a column to drop in users or dons holds data';
  END IF;
END $$;

-- ── 1. One table for dons ───────────────────────────────────────────────────
ALTER TABLE dons
  ADD COLUMN article_nom varchar(255),
  ADD COLUMN sous_categorie_id bigint,
  ADD COLUMN quantite integer,
  ADD COLUMN etat varchar(255),
  ADD COLUMN niveau_scolaire varchar(255),
  ADD COLUMN region_disponibilite varchar(255);

UPDATE dons d SET article_nom = m.article_nom, sous_categorie_id = m.sous_categorie_id, quantite = m.quantite,
  etat = m.etat, niveau_scolaire = m.niveau_scolaire, region_disponibilite = m.region_disponibilite
FROM dons_materiel m WHERE m.id = d.id;

-- ── 2. One place for photos ─────────────────────────────────────────────────
INSERT INTO don_photos (don_id, url, position)
SELECT d.id, COALESCE(d.photo_url, m.photo_url), 0
FROM dons d JOIN dons_materiel m ON m.id = d.id
WHERE COALESCE(d.photo_url, m.photo_url) IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM don_photos p WHERE p.don_id = d.id)
ORDER BY d.id;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM dons d JOIN dons_materiel m ON m.id = d.id
             CROSS JOIN LATERAL (VALUES (d.photo_url), (m.photo_url)) v(url)
             WHERE v.url IS NOT NULL
               AND NOT EXISTS (SELECT 1 FROM don_photos p WHERE p.don_id = d.id AND p.url = v.url)) THEN
    RAISE EXCEPTION 'a photo would be lost';
  END IF;
END $$;

-- ── 3. Drop what nothing uses ───────────────────────────────────────────────
DROP TABLE dons_materiel, demandes_aide, donateurs, beneficiaires;
ALTER TABLE dons DROP COLUMN dtype, DROP COLUMN photo_url, DROP COLUMN archived_at;
ALTER TABLE users DROP COLUMN dtype, DROP COLUMN archived_at, DROP COLUMN verification_code,
  DROP COLUMN verification_code_expiry, DROP COLUMN verification_attempts;

-- ── 4. Consistent plural names ──────────────────────────────────────────────
ALTER TABLE chat RENAME TO chats;
ALTER TABLE message RENAME TO messages;
ALTER TABLE notification RENAME TO notifications;
ALTER SEQUENCE chat_id_seq RENAME TO chats_id_seq;
ALTER SEQUENCE message_id_seq RENAME TO messages_id_seq;
ALTER SEQUENCE notification_id_seq RENAME TO notifications_id_seq;
ALTER TABLE dons RENAME COLUMN user_id TO donateur_id;

ALTER TABLE dons ADD CONSTRAINT fk_tmp_dons_sous_categorie FOREIGN KEY (sous_categorie_id) REFERENCES sous_categories (id);

-- pk_<table>, fk_<table>_<column>, uk_<table>_<columns> instead of fk3qx6xm1d…
DO $$
DECLARE r record; wanted text;
BEGIN
  FOR r IN
    SELECT c.oid, c.conname, c.contype, t.relname,
           (SELECT string_agg(a.attname, '_' ORDER BY k.ord) FROM unnest(c.conkey) WITH ORDINALITY k(num, ord)
              JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = k.num) cols
    FROM pg_constraint c JOIN pg_class t ON t.oid = c.conrelid
    WHERE t.relnamespace = 'public'::regnamespace AND c.contype IN ('p', 'f', 'u', 'c')
      AND t.relname <> 'flyway_schema_history'
  LOOP
    wanted := CASE r.contype WHEN 'p' THEN 'pk_' || r.relname
      WHEN 'f' THEN 'fk_' || r.relname || '_' || r.cols
      WHEN 'u' THEN 'uk_' || r.relname || '_' || r.cols
      ELSE 'ck_' || r.relname || '_' || r.cols END;
    EXECUTE format('ALTER TABLE %I RENAME CONSTRAINT %I TO %I', r.relname, r.conname, wanted);
  END LOOP;
END $$;

-- ── 5. Tidy values so the new rules hold ────────────────────────────────────
UPDATE categories SET nom = btrim(nom) WHERE nom <> btrim(nom);
UPDATE sous_categories SET nom = btrim(nom) WHERE nom <> btrim(nom);
WITH fixed AS (UPDATE sous_categories SET nom = 'Lampes de bureau' WHERE nom = 'Lampes de bureau Étagères' RETURNING categorie_id)
INSERT INTO sous_categories (nom, categorie_id) SELECT 'Étagères', categorie_id FROM fixed;
UPDATE sous_categories SET nom = 'Vêtements' WHERE nom = 'vetes';

UPDATE notifications SET type = 'INFO' WHERE type IS NULL;
UPDATE notifications SET archived = false WHERE archived IS NULL;
UPDATE users SET archived = false WHERE archived IS NULL;
UPDATE dons SET archived = false WHERE archived IS NULL;
UPDATE dons SET date_confirmation = COALESCE(date_don, now()) WHERE date_confirmation IS NULL;
UPDATE chats SET hidden_for_donateur = COALESCE(hidden_for_donateur, false),
                 hidden_for_beneficiaire = COALESCE(hidden_for_beneficiaire, false)
  WHERE hidden_for_donateur IS NULL OR hidden_for_beneficiaire IS NULL;
-- Notification texts quote names and articles and can exceed 255 characters.
ALTER TABLE notifications ALTER COLUMN message TYPE varchar(1000), ALTER COLUMN lien TYPE varchar(500);

-- ── 6. Required columns ─────────────────────────────────────────────────────
ALTER TABLE roles ALTER COLUMN nom SET NOT NULL;
ALTER TABLE users ALTER COLUMN email SET NOT NULL, ALTER COLUMN password SET NOT NULL, ALTER COLUMN nom SET NOT NULL,
  ALTER COLUMN prenom SET NOT NULL, ALTER COLUMN role_id SET NOT NULL, ALTER COLUMN created_at SET NOT NULL,
  ALTER COLUMN archived SET NOT NULL;
ALTER TABLE pending_registrations ALTER COLUMN email SET NOT NULL, ALTER COLUMN password SET NOT NULL,
  ALTER COLUMN nom SET NOT NULL, ALTER COLUMN prenom SET NOT NULL, ALTER COLUMN created_at SET NOT NULL;
ALTER TABLE categories ALTER COLUMN nom SET NOT NULL;
ALTER TABLE sous_categories ALTER COLUMN nom SET NOT NULL, ALTER COLUMN categorie_id SET NOT NULL;
ALTER TABLE dons ALTER COLUMN donateur_id SET NOT NULL, ALTER COLUMN statut SET NOT NULL, ALTER COLUMN date_don SET NOT NULL,
  ALTER COLUMN date_confirmation SET NOT NULL, ALTER COLUMN archived SET NOT NULL, ALTER COLUMN article_nom SET NOT NULL,
  ALTER COLUMN quantite SET NOT NULL, ALTER COLUMN sous_categorie_id SET NOT NULL;
ALTER TABLE demandes ALTER COLUMN beneficiaire_id SET NOT NULL, ALTER COLUMN type SET NOT NULL,
  ALTER COLUMN statut SET NOT NULL, ALTER COLUMN date_demande SET NOT NULL;
ALTER TABLE chats ALTER COLUMN demande_id SET NOT NULL, ALTER COLUMN donateur_id SET NOT NULL,
  ALTER COLUMN beneficiaire_id SET NOT NULL, ALTER COLUMN created_at SET NOT NULL,
  ALTER COLUMN hidden_for_donateur SET NOT NULL, ALTER COLUMN hidden_for_beneficiaire SET NOT NULL;
ALTER TABLE messages ALTER COLUMN chat_id SET NOT NULL, ALTER COLUMN sender_id SET NOT NULL,
  ALTER COLUMN content SET NOT NULL, ALTER COLUMN created_at SET NOT NULL;
ALTER TABLE notifications ALTER COLUMN user_id SET NOT NULL, ALTER COLUMN message SET NOT NULL,
  ALTER COLUMN type SET NOT NULL, ALTER COLUMN created_at SET NOT NULL, ALTER COLUMN archived SET NOT NULL;
ALTER TABLE remerciements ALTER COLUMN created_at SET NOT NULL;
ALTER TABLE signalements ALTER COLUMN created_at SET NOT NULL;

-- ── 7. Business rules ───────────────────────────────────────────────────────
ALTER TABLE dons
  ADD CONSTRAINT ck_dons_quantite CHECK (quantite BETWEEN 1 AND 1000),
  ADD CONSTRAINT ck_dons_etat CHECK (etat IN ('NEUF', 'TRES_BON', 'BON', 'USAGE'));
ALTER TABLE demandes ADD CONSTRAINT ck_demandes_specifique_don CHECK (type <> 'SPECIFIQUE' OR don_id IS NOT NULL);
ALTER TABLE don_photos ADD CONSTRAINT ck_don_photos_position CHECK (position >= 0);
ALTER TABLE chats
  ADD CONSTRAINT ck_chats_positions CHECK (
    (donateur_lat IS NULL) = (donateur_lng IS NULL) AND (beneficiaire_lat IS NULL) = (beneficiaire_lng IS NULL)
    AND donateur_lat BETWEEN -90 AND 90 AND donateur_lng BETWEEN -180 AND 180
    AND beneficiaire_lat BETWEEN -90 AND 90 AND beneficiaire_lng BETWEEN -180 AND 180);
CREATE UNIQUE INDEX uk_roles_nom ON roles (nom);
CREATE UNIQUE INDEX uk_users_email_lower ON users (lower(email));
CREATE UNIQUE INDEX uk_categories_nom ON categories (lower(nom));
CREATE UNIQUE INDEX uk_sous_categories_nom ON sous_categories (categorie_id, lower(nom));

-- ── 8. Indexes: every foreign key, plus the lists the app shows most ────────
CREATE INDEX idx_users_role ON users (role_id);
CREATE INDEX idx_dons_donateur ON dons (donateur_id, date_don DESC);
CREATE INDEX idx_dons_sous_categorie ON dons (sous_categorie_id);
CREATE INDEX idx_dons_statut ON dons (statut, date_don DESC) WHERE NOT archived;
CREATE INDEX idx_don_photos_don ON don_photos (don_id, position);
CREATE INDEX idx_demandes_beneficiaire ON demandes (beneficiaire_id, date_demande DESC);
CREATE INDEX idx_demandes_don ON demandes (don_id);
CREATE INDEX idx_demandes_sous_categorie ON demandes (sous_categorie_id);
CREATE INDEX idx_chats_donateur ON chats (donateur_id);
CREATE INDEX idx_chats_beneficiaire ON chats (beneficiaire_id);
CREATE INDEX idx_messages_chat ON messages (chat_id, created_at);
CREATE INDEX idx_messages_sender ON messages (sender_id);
CREATE INDEX idx_messages_created ON messages (created_at);
CREATE INDEX idx_notifications_user ON notifications (user_id, created_at DESC);
CREATE INDEX idx_remerciements_auteur ON remerciements (auteur_id);
CREATE INDEX idx_remerciements_destinataire ON remerciements (destinataire_id);
CREATE INDEX idx_signalements_auteur ON signalements (auteur_id);
