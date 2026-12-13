-- Vacia los datos de BIMAT (cuentas, animales, cadena, IoT…) SIN tocar el esquema ni
-- las tablas del bot de notificaciones (pre-IAConectors) que comparten esta base.
--
--   psql -v ON_ERROR_STOP=1 -f vaciar-datos.sql        (hacer ANTES un pg_dump -Fc verificado)
--
-- Por que no `prisma migrate reset` ni `TRUNCATE ... CASCADE`: `contactos` (los chat_id y
-- correos del bot) tiene llaves foraneas a `upps` y `usuarios`; un CASCADE ciego o un reset
-- los borraria. Aqui `contactos` se conserva: se guarda a que UPP (por claveUPP) y a que
-- usuario (por correo) apuntaba, se desengancha, se vacia el resto y, tras el seed,
-- `restaurar-contactos.sql` lo vuelve a enganchar.
--
-- Todo va en UNA transaccion: o se vacia todo o no cambia nada.
BEGIN;

-- 1) Seguridad: las tablas del bot con FK a Prisma deben estar vacias, salvo `contactos`.
--    (Un tramite en vuelo apuntaria a ids que van a dejar de existir; si hay alguno,
--    se decide a mano en vez de borrarlo en silencio.)
DO $$
DECLARE n bigint; t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['tramites_bot_eventos', 'tramites_bot', 'turno_mvz_bot'] LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('SELECT count(*) FROM %I', t) INTO n;
      IF n > 0 THEN
        RAISE EXCEPTION 'La tabla del bot % tiene % filas que apuntan a UPPs/usuarios. Revisalas antes de vaciar.', t, n;
      END IF;
    END IF;
  END LOOP;
END $$;

-- 2) Que FKs llegan a tablas de Prisma desde fuera: solo se esperan las del bot.
DO $$
DECLARE r record; inesperadas text := '';
BEGIN
  FOR r IN
    SELECT conrelid::regclass::text AS origen, confrelid::regclass::text AS destino
    FROM pg_constraint
    WHERE contype = 'f' AND connamespace = 'public'::regnamespace
      AND confrelid::regclass::text IN ('upps', 'usuarios')
      AND conrelid::regclass::text NOT IN (
        'animales','propietarios','upps','usuarios','formularios','documentos_usuario','session','account',
        'registros_peso','registros_leche','registros_reproductivos','eventos_sanitarios','historial_aretes',
        'ofertas_marketplace','lecturas_iot','contactos','tramites_bot','turno_mvz_bot')
  LOOP
    inesperadas := inesperadas || r.origen || '->' || r.destino || ' ';
  END LOOP;
  IF inesperadas <> '' THEN RAISE EXCEPTION 'FK inesperadas hacia upps/usuarios: %', inesperadas; END IF;
END $$;

-- 3) Guardar como reenganchar `contactos` (tabla de apoyo, se borra a mano al confirmar).
DROP TABLE IF EXISTS _reset_contactos;
CREATE TABLE _reset_contactos AS
  SELECT c.id, c.nombre, u."claveUPP" AS upp_clave, us.email AS usuario_email
  FROM contactos c
  LEFT JOIN upps u ON u.id = c."uppId"
  LEFT JOIN usuarios us ON us.id = c."usuarioId";
UPDATE contactos SET "uppId" = NULL, "usuarioId" = NULL;

-- 4) Escapes de la cadena append-only (solo esta transaccion).
SET LOCAL siggan.permitir_mutar_cadena = 'on';

-- 5) Vaciar, de hojas a raiz. DELETE (no TRUNCATE) donde otra tabla tiene FK.
TRUNCATE lecturas_iot, alertas_iot, blockchain_simulada, logs_integridad;
DELETE FROM registros_peso;
DELETE FROM registros_leche;
DELETE FROM registros_reproductivos;
DELETE FROM eventos_sanitarios;
DELETE FROM historial_aretes;
DELETE FROM ofertas_marketplace;
DELETE FROM formularios;
DELETE FROM aretes_disponibles;
DELETE FROM animales;
DELETE FROM documentos_usuario;
DELETE FROM session;
DELETE FROM account;
DELETE FROM verification;
DELETE FROM nodos_iot;
DELETE FROM upps;
DELETE FROM propietarios;
DELETE FROM usuarios;

-- 6) La cadena vuelve a empezar en el indice 1.
ALTER SEQUENCE blockchain_simulada_indice_seq RESTART WITH 1;

-- 7) Comprobar que quedo vacio y que `contactos` sigue intacto.
DO $$
DECLARE n bigint; c bigint;
BEGIN
  SELECT (SELECT count(*) FROM usuarios) + (SELECT count(*) FROM animales) + (SELECT count(*) FROM blockchain_simulada) INTO n;
  SELECT count(*) INTO c FROM contactos;
  IF n <> 0 THEN RAISE EXCEPTION 'No quedo vacio (% filas)', n; END IF;
  IF c <> (SELECT count(*) FROM _reset_contactos) THEN RAISE EXCEPTION 'contactos cambio de tamano'; END IF;
  RAISE NOTICE 'Base vaciada. contactos conservado: % filas guardadas para reenganchar.', c;
END $$;

COMMIT;
