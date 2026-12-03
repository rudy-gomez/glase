-- Sesiones iniciadas con Google (no exigen cambiar la contraseña temporal).
ALTER TABLE "Sesion" ADD COLUMN "conGoogle" BOOLEAN NOT NULL DEFAULT false;
