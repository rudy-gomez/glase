import { ErrorDominio, conflicto, noEncontrado, reglaIncumplida } from "../../../shared/dominio/errores";

export const credencialesInvalidas = () =>
  new ErrorDominio("NO_AUTENTICADO", "CREDENCIALES_INVALIDAS", "Correo o contraseña incorrectos.");

export const demasiadosIntentos = () =>
  new ErrorDominio(
    "LIMITE_INTENTOS",
    "DEMASIADOS_INTENTOS",
    "Demasiados intentos fallidos. Espera 15 minutos e intenta nuevamente.",
  );

export const cuentaGoogleNoRegistrada = () =>
  new ErrorDominio(
    "NO_AUTENTICADO",
    "CUENTA_NO_REGISTRADA",
    "Esa cuenta de Google no está registrada en Glasé. Pide a tu administrador que te agregue con ese correo.",
  );

export const googleNoDisponible = () =>
  new ErrorDominio("NO_ENCONTRADO", "GOOGLE_NO_DISPONIBLE", "El ingreso con Google no está habilitado.");

export const noAutenticado = () =>
  new ErrorDominio("NO_AUTENTICADO", "NO_AUTENTICADO", "Tu sesión terminó. Vuelve a iniciar sesión.");

export const cambioPasswordRequerido = () =>
  new ErrorDominio(
    "SIN_PERMISO",
    "CAMBIO_PASSWORD_REQUERIDO",
    "Debes cambiar tu contraseña temporal antes de continuar.",
  );

export const correoEnUso = () => conflicto("CORREO_EN_USO", "Ese correo ya está registrado.");

export const empleadoNoEncontrado = () =>
  noEncontrado("EMPLEADO_NO_ENCONTRADO", "No se encontró el empleado.");

export const turnoNoEncontrado = () => noEncontrado("TURNO_NO_ENCONTRADO", "No se encontró el turno.");

export const turnoCruzado = () => conflicto("TURNO_CRUZADO", "El empleado ya tiene un turno en ese horario.");

export const limiteUsuarios = () =>
  reglaIncumplida("LIMITE_USUARIOS", "El negocio alcanzó su límite de usuarios.");

export const sucursalNoAsignada = () =>
  reglaIncumplida("SUCURSAL_NO_ASIGNADA", "La sucursal no está asignada al empleado.");

export const sucursalesInvalidas = () =>
  reglaIncumplida("SUCURSALES_INVALIDAS", "Asigna al menos una sucursal activa del negocio.");
