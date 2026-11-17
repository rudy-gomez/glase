import { randomInt } from "node:crypto";
import { ErrorDominio } from "../../../shared/dominio/errores";

/** R1: de 8 a 72 caracteres, con al menos una letra y un número. */
export function validarPassword(password: string): void {
  const longitudValida = password.length >= 8 && password.length <= 72;
  const tieneLetra = /[A-Za-zÁÉÍÓÚáéíóúÑñ]/.test(password);
  const tieneNumero = /\d/.test(password);

  if (!longitudValida || !tieneLetra || !tieneNumero) {
    throw new ErrorDominio(
      "REGLA",
      "PASSWORD_DEBIL",
      "La contraseña debe tener de 8 a 72 caracteres, con letras y números.",
    );
  }
}

const PALABRAS = ["Dulce", "Torta", "Crema", "Cacao", "Fresa", "Canela", "Miel", "Lucuma"];
const LETRAS = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz";

/**
 * Credencial temporal fácil de dictar, por ejemplo "Canela-4821-Kq".
 * Se muestra una sola vez y obliga a cambiar la contraseña al ingresar.
 */
export function generarCredencialTemporal(): string {
  const palabra = PALABRAS[randomInt(PALABRAS.length)];
  const numero = randomInt(1000, 10000);
  const sufijo = LETRAS[randomInt(LETRAS.length)]! + LETRAS[randomInt(LETRAS.length)]!;

  return `${palabra}-${numero}-${sufijo}`;
}
