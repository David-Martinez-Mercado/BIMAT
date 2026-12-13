-- Firma post-cuántica de cada bloque de la cadena de integridad.
--
-- Columnas nullable: los bloques ya escritos no tienen firma y el trigger append-only
-- (20260903000000) impide rellenarlos con UPDATE. La política de qué índice exige firma
-- vive en config/chain-public-keys/politica.json, versionada con el código y NO en la
-- base: si viviera aquí, quien pudiera escribir en la tabla podría bajar la exigencia.
--
-- Escrita a mano a propósito (misma razón que 20260820120000_roles_ventanilla): esta
-- base aloja tablas del bot que Prisma no conoce. Aplicar SIEMPRE con
--     npx prisma migrate deploy
ALTER TABLE "blockchain_simulada"
  ADD COLUMN "firma"          TEXT,
  ADD COLUMN "algoritmoFirma" TEXT,
  ADD COLUMN "llaveId"        TEXT;
