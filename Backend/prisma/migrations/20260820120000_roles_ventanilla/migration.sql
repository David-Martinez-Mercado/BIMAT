-- AlterEnum
-- Ventanillas oficiales de los trámites multi-actor (SINIIGA, Unión Ganadera,
-- Juez). Se AGREGAN valores: ninguno se quita ni se renombra, así que no hace
-- falta el baile de "Rol_new" + USING + RENAME que hizo 20260307030858.
--
-- Escrita a mano a propósito. En esta base conviven tablas que Prisma no
-- conoce (contactos, tramites_bot, ventanillas_bot, sellos_bot, otp_bot… las
-- crea el bot de SIGGAN con SQL suelto). `prisma migrate dev` las lee como
-- drift y ofrece RESETEAR la base, que se llevaría por delante los trámites en
-- vuelo y los chat_id de los contactos. Aplicar SIEMPRE con:
--
--     npx prisma migrate deploy
--
-- que solo corre las migraciones pendientes y no compara nada.
--
-- Nota de Postgres: ADD VALUE dentro de una transacción exige PG 12+, y el
-- valor nuevo no se puede USAR en la misma transacción — por eso aquí solo se
-- amplía el enum y los usuarios de ventanilla los crea el seed, aparte.
ALTER TYPE "Rol" ADD VALUE IF NOT EXISTS 'SINIIGA';
ALTER TYPE "Rol" ADD VALUE IF NOT EXISTS 'UNION_GANADERA';
ALTER TYPE "Rol" ADD VALUE IF NOT EXISTS 'JUEZ';
