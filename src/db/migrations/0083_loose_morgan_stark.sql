-- Repair: seed sin unique duplicó las frases en cada migrate (34,279 filas / 34 frases).
-- 1) Remapear sesiones a la fila canónica (menor id por phrase)
UPDATE "ruleta_loca_game_sessions" AS s
SET "phrase_id" = keep."keep_id"
FROM (
	SELECT p."id" AS dup_id, MIN(p."id") OVER (PARTITION BY p."phrase") AS keep_id
	FROM "ruleta_loca_phrases" p
) AS keep
WHERE s."phrase_id" = keep."dup_id" AND s."phrase_id" <> keep."keep_id";
--> statement-breakpoint
-- 2) Borrar duplicados, conservando la canonical
DELETE FROM "ruleta_loca_phrases" AS p
USING (
	SELECT "id", MIN("id") OVER (PARTITION BY "phrase") AS keep_id
	FROM "ruleta_loca_phrases"
) AS dup
WHERE p."id" = dup."id" AND p."id" <> dup."keep_id";
--> statement-breakpoint
-- 3) Unique en phrase (guard por si la constraint ya existía).
-- OJO: ADD CONSTRAINT ... UNIQUE crea un índice; si ya existe un índice con ese
-- nombre, Postgres tira 42P07 (duplicate_table), no duplicate_object.
DO $$ BEGIN
 ALTER TABLE "ruleta_loca_phrases" ADD CONSTRAINT "ruleta_loca_phrases_phrase_unique" UNIQUE("phrase");
EXCEPTION
 WHEN duplicate_object OR duplicate_table THEN null;
END $$;
