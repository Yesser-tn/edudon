-- One clear list of categories, in three languages and in a chosen order. Dons and requests
-- follow their subcategory to its new place; entries the admin added are kept.
-- New databases get the same list (this replaces the seed in DataInitializer).

ALTER TABLE categories ADD COLUMN nom_en varchar(255), ADD COLUMN nom_ar varchar(255),
  ADD COLUMN position integer NOT NULL DEFAULT 1000;
ALTER TABLE sous_categories ADD COLUMN nom_en varchar(255), ADD COLUMN nom_ar varchar(255),
  ADD COLUMN position integer NOT NULL DEFAULT 1000,
  ADD COLUMN autre boolean NOT NULL DEFAULT false;   -- the catch-all: last in lists, never matched

DROP INDEX uk_sous_categories_nom;
DROP INDEX uk_categories_nom;

-- "anciens" holds the former names, spelled as they were stored: lower() is applied to both
-- sides, so the result does not depend on how the server's locale lowercases accents.
CREATE TEMP TABLE cible_cat (code text, pos int, fr text, en text, ar text, anciens text[]) ON COMMIT DROP;
INSERT INTO cible_cat VALUES
  ('F', 1, 'Fournitures', 'School supplies', 'أدوات مدرسية', '{Fournitures scolaires}'),
  ('S', 2, 'Cartables et sacs', 'School bags', 'محافظ وحقائب', '{Sacs et rangement}'),
  ('L', 3, 'Livres', 'Books', 'كتب', '{Livres et ressources éducatives}'),
  ('I', 4, 'Informatique', 'Computing', 'معدات إعلامية', '{Matériel informatique}'),
  ('V', 5, 'Vêtements', 'Clothing', 'ملابس', '{Vêtements scolaires}'),
  ('M', 6, 'Mobilier et bureau', 'Furniture and desk', 'أثاث ومكتب', '{Équipements scolaires}');

CREATE TEMP TABLE cible_sous (cat text, pos int, fr text, en text, ar text, anciens text[], autre boolean) ON COMMIT DROP;
INSERT INTO cible_sous VALUES
  ('F', 1, 'Cahiers', 'Notebooks', 'كراسات', '{}', false),
  ('F', 2, 'Feuilles et copies', 'Paper and sheets', 'أوراق', '{}', false),
  ('F', 3, 'Stylos et crayons', 'Pens and pencils', 'أقلام', '{Stylos / Crayons}', false),
  ('F', 4, 'Trousses', 'Pencil cases', 'مقلمات', '{Trousses de rangement}', false),
  ('F', 5, 'Géométrie', 'Geometry tools', 'أدوات هندسية', '{Règles et géométrie,Règles / Compas}', false),
  ('F', 6, 'Calculatrices', 'Calculators', 'آلات حاسبة', '{}', false),
  ('F', 7, 'Classeurs et pochettes', 'Binders and folders', 'حافظات وملفات', '{Classeurs,Pochettes}', false),
  ('F', 8, 'Autre', 'Other', 'أخرى', '{}', true),
  ('S', 1, 'Cartables et sacs à dos', 'School bags and backpacks', 'محافظ وحقائب ظهر', '{Cartables,Sacs à dos,Cartable / Sac}', false),
  ('S', 2, 'Autre', 'Other', 'أخرى', '{}', true),
  ('L', 1, 'Livres scolaires', 'Textbooks', 'كتب مدرسية', '{}', false),
  ('L', 2, 'Parascolaires', 'Workbooks', 'كتب موازية', '{Livres parascolaires}', false),
  ('L', 3, 'Dictionnaires', 'Dictionaries', 'قواميس', '{}', false),
  ('L', 4, 'Romans', 'Novels', 'روايات', '{Romans éducatifs,Romans / Lecture}', false),
  ('L', 5, 'Autre', 'Other', 'أخرى', '{Supports pédagogiques}', true),
  ('I', 1, 'Ordinateurs', 'Computers', 'حواسيب', '{Ordinateurs portables,Ordinateurs fixes,Ordinateur}', false),
  ('I', 2, 'Tablettes', 'Tablets', 'لوحات رقمية', '{Tablette}', false),
  ('I', 3, 'Accessoires', 'Accessories', 'ملحقات', '{Claviers,Souris,Clés USB,Clé USB}', false),
  ('I', 4, 'Autre', 'Other', 'أخرى', '{}', true),
  ('V', 1, 'Tabliers et uniformes', 'Smocks and uniforms', 'ميدعات وأزياء مدرسية', '{Uniformes scolaires,Uniforme scolaire}', false),
  ('V', 2, 'Chaussures', 'Shoes', 'أحذية', '{}', false),
  ('V', 3, 'Autre', 'Other', 'أخرى', '{Accessoires vestimentaires,Vêtements}', true),
  ('M', 1, 'Bureaux et chaises', 'Desks and chairs', 'مكاتب وكراسي', '{Bureaux,Chaises}', false),
  ('M', 2, 'Rangement', 'Storage', 'رفوف وتخزين', '{Étagères}', false),
  ('M', 3, 'Lampes et tableaux', 'Lamps and boards', 'مصابيح وسبورات', '{Lampes de bureau,Tableaux}', false),
  ('M', 4, 'Autre', 'Other', 'أخرى', '{}', true);

-- ── Categories: rename in place, or create ──────────────────────────────────
CREATE TEMP TABLE garde_cat (code text PRIMARY KEY, id bigint) ON COMMIT DROP;
INSERT INTO garde_cat
  SELECT c.code, min(k.id) FROM cible_cat c
  JOIN categories k ON lower(k.nom) = lower(c.fr)
    OR EXISTS (SELECT 1 FROM unnest(c.anciens) a WHERE lower(a) = lower(k.nom))
  GROUP BY c.code;
UPDATE categories k SET nom = c.fr, nom_en = c.en, nom_ar = c.ar, position = c.pos
  FROM garde_cat g JOIN cible_cat c USING (code) WHERE g.id = k.id;
INSERT INTO categories (nom, nom_en, nom_ar, position)
  SELECT fr, en, ar, pos FROM cible_cat c
  WHERE NOT EXISTS (SELECT 1 FROM garde_cat g WHERE g.code = c.code) ORDER BY pos;
INSERT INTO garde_cat
  SELECT c.code, k.id FROM cible_cat c JOIN categories k ON k.nom = c.fr
  WHERE NOT EXISTS (SELECT 1 FROM garde_cat g WHERE g.code = c.code);

-- ── Subcategories: each old one points at its new place ─────────────────────
CREATE TEMP TABLE corres ON COMMIT DROP AS
  SELECT s.id, t.cat, t.pos, first_value(s.id) OVER (
           PARTITION BY t.cat, t.pos ORDER BY (lower(s.nom) = lower(t.fr)) DESC, s.id) AS garde
  FROM sous_categories s JOIN cible_sous t
    ON (NOT t.autre AND lower(s.nom) = lower(t.fr))
    OR EXISTS (SELECT 1 FROM unnest(t.anciens) a WHERE lower(a) = lower(s.nom));
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM corres GROUP BY id HAVING count(*) > 1) THEN
    RAISE EXCEPTION 'ambiguous subcategory mapping';
  END IF;
END $$;

UPDATE dons d SET sous_categorie_id = c.garde FROM corres c WHERE c.id = d.sous_categorie_id AND c.garde <> c.id;
UPDATE demandes d SET sous_categorie_id = c.garde FROM corres c WHERE c.id = d.sous_categorie_id AND c.garde <> c.id;
DELETE FROM sous_categories s USING corres c WHERE c.id = s.id AND c.garde <> c.id;
UPDATE sous_categories s SET nom = t.fr, nom_en = t.en, nom_ar = t.ar, position = t.pos, autre = t.autre, categorie_id = g.id
  FROM corres c JOIN cible_sous t ON t.cat = c.cat AND t.pos = c.pos JOIN garde_cat g ON g.code = t.cat
  WHERE c.id = s.id;
INSERT INTO sous_categories (nom, nom_en, nom_ar, position, autre, categorie_id)
  SELECT t.fr, t.en, t.ar, t.pos, t.autre, g.id FROM cible_sous t JOIN garde_cat g ON g.code = t.cat
  WHERE NOT EXISTS (SELECT 1 FROM corres c WHERE c.cat = t.cat AND c.pos = t.pos) ORDER BY t.cat, t.pos;

-- Categories the admin created get a catch-all too.
INSERT INTO sous_categories (nom, nom_en, nom_ar, autre, categorie_id)
  SELECT 'Autre', 'Other', 'أخرى', true, k.id FROM categories k
  WHERE NOT EXISTS (SELECT 1 FROM sous_categories s WHERE s.categorie_id = k.id AND s.autre);

CREATE UNIQUE INDEX uk_categories_nom ON categories (lower(nom));
CREATE UNIQUE INDEX uk_sous_categories_nom ON sous_categories (categorie_id, lower(nom));
CREATE UNIQUE INDEX uk_sous_categories_autre ON sous_categories (categorie_id) WHERE autre;
