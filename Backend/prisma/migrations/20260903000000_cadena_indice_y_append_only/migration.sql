-- Cadena de integridad: contador propio, auditoría archivable y append-only real.
--
-- Contexto (verificado contra la base de desarrollo el 2026-09-03): la cadena tenía
-- 153 bloques repartidos en CUATRO segmentos (51 + 85 + 1 + 16). Tres bloques
-- apuntan a un `hashAnterior` que no corresponde a ningún bloque de la tabla, es
-- decir: sus padres ya no están. Con el diseño anterior no había forma de distinguir
-- "aquí se borró un bloque" de "aquí nunca hubo nada", y tampoco nada que impidiera
-- el borrado en primer lugar.

-- ── 1. Contador de cadena ───────────────────────────────────────────────────
-- Se rellena en orden de marca de tiempo. Es seguro hacerlo así en esta base porque
-- se comprobó que no hay dos bloques con el mismo `timestamp` (cero empates), de modo
-- que ese orden reproduce exactamente el orden de escritura. A partir de aquí el
-- orden lo lleva el contador y deja de depender de la precisión del reloj.
ALTER TABLE "blockchain_simulada" ADD COLUMN "indice" BIGINT;

WITH numerado AS (
  SELECT id, ROW_NUMBER() OVER (ORDER BY "timestamp" ASC, id ASC) AS n
  FROM "blockchain_simulada"
)
UPDATE "blockchain_simulada" b SET "indice" = numerado.n
FROM numerado WHERE b.id = numerado.id;

CREATE SEQUENCE IF NOT EXISTS "blockchain_simulada_indice_seq" AS BIGINT;
SELECT setval(
  'blockchain_simulada_indice_seq',
  COALESCE((SELECT MAX("indice") FROM "blockchain_simulada"), 0) + 1,
  false
);

ALTER TABLE "blockchain_simulada"
  ALTER COLUMN "indice" SET NOT NULL,
  ALTER COLUMN "indice" SET DEFAULT nextval('blockchain_simulada_indice_seq');

ALTER SEQUENCE "blockchain_simulada_indice_seq" OWNED BY "blockchain_simulada"."indice";

CREATE UNIQUE INDEX "blockchain_simulada_indice_key" ON "blockchain_simulada"("indice");

-- ── 2. Las alertas se archivan, no se borran ────────────────────────────────
-- El historial de manipulaciones es la razón de ser del módulo: poder vaciarlo desde
-- la propia pantalla lo anulaba.
ALTER TABLE "logs_integridad" ADD COLUMN "revisadaEn"  TIMESTAMP(3);
ALTER TABLE "logs_integridad" ADD COLUMN "revisadaPor" TEXT;

CREATE INDEX "logs_integridad_tipoAlerta_timestamp_idx"
  ON "logs_integridad"("tipoAlerta", "timestamp");

-- ── 3. Append-only de verdad ────────────────────────────────────────────────
-- Una cadena de integridad que se puede editar o borrar con un UPDATE no prueba nada.
-- Hasta ahora eso era solo una convención del código de aplicación; aquí se vuelve una
-- regla de la propia base, que es donde ocurrió el borrado que dejó la cadena partida.
--
-- La válvula de escape es deliberadamente incómoda y deja rastro en los logs de
-- Postgres: hay que declarar la intención en la sesión, por sentencia.
--   SET LOCAL siggan.permitir_mutar_cadena = 'on';
CREATE OR REPLACE FUNCTION "blockchain_simulada_append_only"()
RETURNS TRIGGER AS $$
BEGIN
  IF COALESCE(current_setting('siggan.permitir_mutar_cadena', true), 'off') = 'on' THEN
    RETURN COALESCE(NEW, OLD);
  END IF;
  RAISE EXCEPTION
    'blockchain_simulada es append-only: % sobre el bloque % esta prohibido. '
    'Para una operacion de mantenimiento deliberada: SET LOCAL siggan.permitir_mutar_cadena = ''on'';',
    TG_OP, OLD.id
    USING ERRCODE = 'insufficient_privilege';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "blockchain_simulada_append_only" ON "blockchain_simulada";
CREATE TRIGGER "blockchain_simulada_append_only"
  BEFORE UPDATE OR DELETE ON "blockchain_simulada"
  FOR EACH ROW EXECUTE FUNCTION "blockchain_simulada_append_only"();
