-- Reengancha `contactos` a las UPPs y usuarios nuevos usando lo guardado por vaciar-datos.sql:
-- la UPP por su claveUPP y el usuario por su correo. Correr DESPUES del seed.
--
--   psql -v ON_ERROR_STOP=1 -f restaurar-contactos.sql
BEGIN;

UPDATE contactos c SET "uppId" = u.id
FROM _reset_contactos r JOIN upps u ON u."claveUPP" = r.upp_clave
WHERE c.id = r.id;

UPDATE contactos c SET "usuarioId" = us.id
FROM _reset_contactos r JOIN usuarios us ON lower(us.email) = lower(r.usuario_email)
WHERE c.id = r.id;

-- Resumen: contactos que NO encontraron pareja (la UPP o el correo ya no existen).
SELECT r.nombre,
       r.upp_clave AS "UPP anterior",
       CASE WHEN r.upp_clave IS NOT NULL AND c."uppId" IS NULL THEN 'SIN PAREJA' ELSE 'ok' END AS upp,
       r.usuario_email AS "usuario anterior",
       CASE WHEN r.usuario_email IS NOT NULL AND c."usuarioId" IS NULL THEN 'SIN PAREJA' ELSE 'ok' END AS usuario
FROM _reset_contactos r JOIN contactos c ON c.id = r.id
ORDER BY r.nombre;

COMMIT;
-- Cuando confirmes que todo quedo bien:  DROP TABLE _reset_contactos;
