import { credencialesInvalidas, demasiadosIntentos } from "../dominio/errores";
import type {
  Hasher,
  IntentoRepository,
  SesionRepository,
  UsuarioConAcceso,
  UsuarioRepository,
} from "./puertos";
import { generarToken, hashToken } from "./token";

const MAX_INTENTOS = 5;
const VENTANA_MS = 15 * 60_000;
/** R3: la sesión dura un año: se entra una vez y solo termina al cerrar sesión. */
export const DURACION_SESION_MS = 365 * 24 * 3_600_000;

/** CA-11.1 a CA-11.3: valida credenciales, limita intentos y crea la sesión. */
export class IniciarSesion {
  // Se compara contra este hash aunque el correo no exista,
  // así la respuesta tarda lo mismo y no revela qué cuentas existen.
  private hashSenuelo?: Promise<string>;

  constructor(
    private readonly usuarios: UsuarioRepository,
    private readonly sesiones: SesionRepository,
    private readonly intentos: IntentoRepository,
    private readonly hasher: Hasher,
  ) {}

  async ejecutar(entrada: { email: string; password: string }, ahora = new Date()) {
    const email = entrada.email.trim().toLowerCase();
    const desde = new Date(ahora.getTime() - VENTANA_MS);

    if ((await this.intentos.fallidosDesde(email, desde)) >= MAX_INTENTOS) {
      throw demasiadosIntentos();
    }

    const usuario = await this.usuarios.buscarPorEmail(email);

    this.hashSenuelo ??= this.hasher.hash("senuelo-glase-0");
    const hash = usuario?.passwordHash ?? (await this.hashSenuelo);
    const coincide = await this.hasher.verificar(hash, entrada.password);

    if (!usuario || !coincide || !this.puedeIngresar(usuario)) {
      await this.intentos.registrar(email, false);
      throw credencialesInvalidas();
    }

    await this.intentos.registrar(email, true);

    const token = generarToken();
    const expiraEn = new Date(ahora.getTime() + DURACION_SESION_MS);
    await this.sesiones.crear(usuario.id, hashToken(token), expiraEn);

    return { token, expiraEn, usuario };
  }

  private puedeIngresar(usuario: UsuarioConAcceso): boolean {
    return puedeIngresar(usuario);
  }
}

/** R4: usuario activo y, si pertenece a un negocio, que esté activo. */
export function puedeIngresar(usuario: UsuarioConAcceso): boolean {
  if (!usuario.activo) return false;
  if (usuario.rol === "SUPERADMIN") return true;

  return usuario.negocio?.estado === "ACTIVO";
}
