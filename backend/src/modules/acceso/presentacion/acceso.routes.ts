import { Router } from "express";
import { manejar } from "../../../shared/http/async";
import { esquemaId, validar } from "../../../shared/http/validar";
import type { CambiarPassword } from "../aplicacion/cambiar-password";
import type { CerrarSesion } from "../aplicacion/cerrar-sesion";
import type { ConsultarPersonal } from "../aplicacion/consultar-personal";
import type { EditarEmpleado } from "../aplicacion/editar-empleado";
import type { IniciarSesion } from "../aplicacion/iniciar-sesion";
import type { IniciarSesionGoogle } from "../aplicacion/iniciar-sesion-google";
import type { ProgramarTurno } from "../aplicacion/programar-turno";
import type { UsuarioConAcceso } from "../aplicacion/puertos";
import type { RegistrarEmpleado } from "../aplicacion/registrar-empleado";
import type { RestablecerAcceso } from "../aplicacion/restablecer-acceso";
import {
  COOKIE_SESION,
  type Seguridad,
  actorDeNegocio,
  opcionesCookie,
  sesionActual,
} from "./autenticacion.middleware";
import {
  esquemaCambioPassword,
  esquemaEdicionEmpleado,
  esquemaGoogle,
  esquemaListaPersonal,
  esquemaListaTurnos,
  esquemaLogin,
  esquemaNuevoEmpleado,
  esquemaNuevoTurno,
} from "./acceso.schemas";

export interface CasosDeUsoAcceso {
  iniciarSesion: IniciarSesion;
  iniciarSesionGoogle: IniciarSesionGoogle;
  /** ID de cliente de Google; null si el ingreso con Google no está habilitado. */
  googleClientId: string | null;
  cerrarSesion: CerrarSesion;
  cambiarPassword: CambiarPassword;
  registrarEmpleado: RegistrarEmpleado;
  editarEmpleado: EditarEmpleado;
  restablecerAcceso: RestablecerAcceso;
  programarTurno: ProgramarTurno;
  consultarPersonal: ConsultarPersonal;
}

/** Lo que el navegador puede saber del usuario: nunca el hash de su contraseña. */
function aRespuestaSesion(usuario: UsuarioConAcceso) {
  return {
    id: usuario.id,
    nombre: usuario.nombre,
    email: usuario.email,
    rol: usuario.rol,
    permisos: usuario.permisos,
    debeCambiarPassword: usuario.debeCambiarPassword,
    negocio: usuario.negocio ? { id: usuario.negocio.id, nombre: usuario.negocio.nombre } : null,
    sucursales: usuario.sucursales,
  };
}

export function crearRutasAcceso(casos: CasosDeUsoAcceso, seguridad: Seguridad, produccion: boolean) {
  const router = Router();
  const { requiereSesion, requiereRol, requiereNegocio } = seguridad;
  const soloAdmin = [requiereSesion, requiereRol("ADMIN")];

  // ─────────────────────────── Sesión ───────────────────────────

  router.post(
    "/auth/login",
    manejar(async (req, res) => {
      const entrada = validar(esquemaLogin, req.body);
      const { token } = await casos.iniciarSesion.ejecutar(entrada);

      // Se responde con la misma vista que /auth/me (incluye las sucursales del administrador).
      const sesion = await seguridad.resolverSesion.ejecutar(token);

      res.cookie(COOKIE_SESION, token, opcionesCookie(produccion));
      res.json(aRespuestaSesion(sesion.usuario));
    }),
  );

  // CA-11.6 · Ingresar con Google: la interfaz pide primero el ID de cliente.
  router.get("/auth/google", (_req, res) => {
    res.json({ clientId: casos.googleClientId });
  });

  router.post(
    "/auth/google",
    manejar(async (req, res) => {
      const { credencial } = validar(esquemaGoogle, req.body);
      const { token } = await casos.iniciarSesionGoogle.ejecutar(credencial);
      const sesion = await seguridad.resolverSesion.ejecutar(token);

      res.cookie(COOKIE_SESION, token, opcionesCookie(produccion));
      res.json(aRespuestaSesion(sesion.usuario));
    }),
  );

  router.post(
    "/auth/logout",
    requiereSesion,
    manejar(async (_req, res) => {
      await casos.cerrarSesion.ejecutar(sesionActual(res));

      res.clearCookie(COOKIE_SESION, { path: "/" });
      res.status(204).end();
    }),
  );

  router.get("/auth/me", requiereSesion, (_req, res) => {
    res.json(aRespuestaSesion(res.locals.usuario as UsuarioConAcceso));
  });

  router.post(
    "/auth/cambiar-password",
    requiereSesion,
    manejar(async (req, res) => {
      const { actual, nueva } = validar(esquemaCambioPassword, req.body);

      await casos.cambiarPassword.ejecutar({
        usuarioId: req.actor!.usuarioId,
        sesionId: sesionActual(res),
        actual,
        nueva,
      });

      res.status(204).end();
    }),
  );

  // ─────────────────────────── Personal ───────────────────────────

  router.get(
    "/personal",
    ...soloAdmin,
    manejar(async (req, res) => {
      const { buscar, rol, sucursalId, ...paginacion } = validar(esquemaListaPersonal, req.query);
      res.json(
        await casos.consultarPersonal.listar(
          actorDeNegocio(req).negocioId,
          { buscar, rol, sucursalId },
          paginacion,
        ),
      );
    }),
  );

  router.post(
    "/personal",
    ...soloAdmin,
    manejar(async (req, res) => {
      const datos = validar(esquemaNuevoEmpleado, req.body);
      const resultado = await casos.registrarEmpleado.ejecutar({
        ...datos,
        negocioId: actorDeNegocio(req).negocioId,
      });

      res.status(201).json(resultado);
    }),
  );

  router.patch(
    "/personal/:id",
    ...soloAdmin,
    manejar(async (req, res) => {
      const { id } = validar(esquemaId, req.params);
      const cambios = validar(esquemaEdicionEmpleado, req.body);

      res.json(await casos.editarEmpleado.ejecutar(actorDeNegocio(req).negocioId, id, cambios));
    }),
  );

  router.post(
    "/personal/:id/restablecer",
    ...soloAdmin,
    manejar(async (req, res) => {
      const { id } = validar(esquemaId, req.params);
      res.json(await casos.restablecerAcceso.ejecutar(actorDeNegocio(req).negocioId, id));
    }),
  );

  // ──────────────────────────── Turnos ────────────────────────────

  router.get(
    "/turnos",
    requiereSesion,
    requiereNegocio,
    manejar(async (req, res) => {
      const filtro = validar(esquemaListaTurnos, req.query);
      res.json({ datos: await casos.consultarPersonal.listarTurnos(actorDeNegocio(req), filtro) });
    }),
  );

  router.post(
    "/turnos",
    ...soloAdmin,
    manejar(async (req, res) => {
      const datos = validar(esquemaNuevoTurno, req.body);
      const turno = await casos.programarTurno.ejecutar({
        ...datos,
        negocioId: actorDeNegocio(req).negocioId,
      });

      res.status(201).json(turno);
    }),
  );

  router.delete(
    "/turnos/:id",
    ...soloAdmin,
    manejar(async (req, res) => {
      const { id } = validar(esquemaId, req.params);
      await casos.consultarPersonal.eliminarTurno(actorDeNegocio(req).negocioId, id);

      res.status(204).end();
    }),
  );

  return router;
}
