/**
 * Contrato público del módulo Acceso.
 * Otros módulos solo usan lo que se exporta aquí: la seguridad de las rutas,
 * el registro de administradores y la revocación de sesiones.
 */
import type { PrismaClient } from "@prisma/client";
import { CambiarPassword } from "./aplicacion/cambiar-password";
import { CerrarSesion } from "./aplicacion/cerrar-sesion";
import { ConsultarPersonal } from "./aplicacion/consultar-personal";
import { EditarEmpleado } from "./aplicacion/editar-empleado";
import { IniciarSesion } from "./aplicacion/iniciar-sesion";
import { IniciarSesionGoogle } from "./aplicacion/iniciar-sesion-google";
import { ProgramarTurno } from "./aplicacion/programar-turno";
import type { SucursalResumen, VerificadorGoogle } from "./aplicacion/puertos";
import { RegistrarEmpleado } from "./aplicacion/registrar-empleado";
import { ResolverSesion } from "./aplicacion/resolver-sesion";
import { RestablecerAcceso } from "./aplicacion/restablecer-acceso";
import {
  IntentoRepositoryPrisma,
  SesionRepositoryPrisma,
  TurnoRepositoryPrisma,
  UsuarioRepositoryPrisma,
} from "./infraestructura/acceso-prisma";
import { HasherArgon2 } from "./infraestructura/hasher-argon2";
import { VerificadorGoogleJwt } from "./infraestructura/verificador-google";
import { crearRutasAcceso } from "./presentacion/acceso.routes";
import { crearSeguridad } from "./presentacion/autenticacion.middleware";

export type { Seguridad } from "./presentacion/autenticacion.middleware";
export { actorDeNegocio } from "./presentacion/autenticacion.middleware";
export { operaEnSucursal, tienePermiso, type Permiso } from "./dominio/permisos";
export type { RegistrarEmpleado } from "./aplicacion/registrar-empleado";
export type { VerificadorGoogle } from "./aplicacion/puertos";
export { VerificadorGoogleJwt };

interface OpcionesAcceso {
  produccion: boolean;
  /** Lo provee Plataforma: sucursales activas de un negocio. */
  sucursalesDelNegocio: (negocioId: string) => Promise<SucursalResumen[]>;
  /** Ingreso con Google; sin él, el botón no aparece. */
  google?: VerificadorGoogle | null;
}

export function crearModuloAcceso(prisma: PrismaClient, opciones: OpcionesAcceso) {
  // Adaptadores
  const usuarios = new UsuarioRepositoryPrisma(prisma);
  const sesiones = new SesionRepositoryPrisma(prisma);
  const intentos = new IntentoRepositoryPrisma(prisma);
  const turnos = new TurnoRepositoryPrisma(prisma);
  const hasher = new HasherArgon2();

  // Casos de uso
  const registrarEmpleado = new RegistrarEmpleado(usuarios, hasher);
  const seguridad = crearSeguridad(new ResolverSesion(sesiones, opciones.sucursalesDelNegocio));

  const router = crearRutasAcceso(
    {
      iniciarSesion: new IniciarSesion(usuarios, sesiones, intentos, hasher),
      iniciarSesionGoogle: new IniciarSesionGoogle(opciones.google ?? null, usuarios, sesiones),
      googleClientId: opciones.google?.clientId ?? null,
      cerrarSesion: new CerrarSesion(sesiones),
      cambiarPassword: new CambiarPassword(usuarios, sesiones, hasher),
      registrarEmpleado,
      editarEmpleado: new EditarEmpleado(usuarios, sesiones),
      restablecerAcceso: new RestablecerAcceso(usuarios, sesiones, hasher),
      programarTurno: new ProgramarTurno(usuarios, turnos),
      consultarPersonal: new ConsultarPersonal(usuarios, turnos),
    },
    seguridad,
    opciones.produccion,
  );

  return {
    router,
    seguridad,
    registrarEmpleado,
    revocarSesionesDelNegocio: (negocioId: string) => sesiones.revocarDelNegocio(negocioId),
  };
}
