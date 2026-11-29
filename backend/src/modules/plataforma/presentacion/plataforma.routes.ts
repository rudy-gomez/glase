import { Router } from "express";
import { manejar } from "../../../shared/http/async";
import { esquemaId, validar } from "../../../shared/http/validar";
import { type Seguridad, actorDeNegocio } from "../../acceso";
import type { CambiarEstadoNegocio } from "../aplicacion/cambiar-estado-negocio";
import type { NegocioRepository, SucursalRepository, UbicacionRepository } from "../aplicacion/puertos";
import type { RegistrarNegocio } from "../aplicacion/registrar-negocio";
import type { EditarSucursal, RegistrarSucursal } from "../aplicacion/registrar-sucursal";
import type { RegistrarUbicacion } from "../aplicacion/registrar-ubicacion";
import type { ConsultarPlataforma, GestionarPlanes, RegistrarPago } from "../aplicacion/suscripciones";
import {
  esquemaCambiosNegocio,
  esquemaCambiosPlan,
  esquemaListaNegocios,
  esquemaListaPagos,
  esquemaNuevoPago,
  esquemaNuevoPlan,
  esquemaCambiosSucursal,
  esquemaNuevaSucursal,
  esquemaNuevaUbicacion,
  esquemaNuevoNegocio,
} from "./plataforma.schemas";

export interface DependenciasPlataforma {
  registrarNegocio: RegistrarNegocio;
  cambiarEstadoNegocio: CambiarEstadoNegocio;
  registrarSucursal: RegistrarSucursal;
  editarSucursal: EditarSucursal;
  registrarUbicacion: RegistrarUbicacion;
  consultarPlataforma: ConsultarPlataforma;
  registrarPago: RegistrarPago;
  planes: GestionarPlanes;
  // Consultas de solo lectura
  negocios: NegocioRepository;
  sucursales: SucursalRepository;
  ubicaciones: UbicacionRepository;
}

export function crearRutasPlataforma(deps: DependenciasPlataforma, seguridad: Seguridad) {
  const router = Router();
  const { requiereSesion, requiereRol, requiereNegocio } = seguridad;
  const soloSuperadmin = [requiereSesion, requiereRol("SUPERADMIN")];
  const soloAdmin = [requiereSesion, requiereRol("ADMIN")];
  const delNegocio = [requiereSesion, requiereNegocio];

  // ─────────────────────── Negocios (superadministrador) ───────────────────────

  router.get(
    "/plataforma/resumen",
    ...soloSuperadmin,
    manejar(async (_req, res) => {
      res.json(await deps.consultarPlataforma.resumen());
    }),
  );

  router.get(
    "/plataforma/negocios",
    ...soloSuperadmin,
    manejar(async (req, res) => {
      const filtro = validar(esquemaListaNegocios, req.query);
      res.json({ datos: await deps.consultarPlataforma.negocios(filtro) });
    }),
  );

  router.get(
    "/plataforma/negocios/:id",
    ...soloSuperadmin,
    manejar(async (req, res) => {
      const { id } = validar(esquemaId, req.params);
      res.json(await deps.consultarPlataforma.detalle(id));
    }),
  );

  router.post(
    "/plataforma/negocios",
    ...soloSuperadmin,
    manejar(async (req, res) => {
      const datos = validar(esquemaNuevoNegocio, req.body);
      res.status(201).json(await deps.registrarNegocio.ejecutar(datos));
    }),
  );

  router.post(
    "/plataforma/negocios/:id/pagos",
    ...soloSuperadmin,
    manejar(async (req, res) => {
      const { id } = validar(esquemaId, req.params);
      const datos = validar(esquemaNuevoPago, req.body);

      res.status(201).json(await deps.registrarPago.ejecutar(req.actor!, id, datos));
    }),
  );

  router.get(
    "/plataforma/pagos",
    ...soloSuperadmin,
    manejar(async (req, res) => {
      const { desde, hasta, negocioId, ...paginacion } = validar(esquemaListaPagos, req.query);
      res.json(await deps.consultarPlataforma.pagos({ desde, hasta, negocioId }, paginacion));
    }),
  );

  router.get(
    "/plataforma/planes",
    ...soloSuperadmin,
    manejar(async (_req, res) => {
      res.json({ datos: await deps.planes.listar() });
    }),
  );

  router.post(
    "/plataforma/planes",
    ...soloSuperadmin,
    manejar(async (req, res) => {
      const datos = validar(esquemaNuevoPlan, req.body);
      res.status(201).json(await deps.planes.crear(datos));
    }),
  );

  router.patch(
    "/plataforma/planes/:id",
    ...soloSuperadmin,
    manejar(async (req, res) => {
      const { id } = validar(esquemaId, req.params);
      const cambios = validar(esquemaCambiosPlan, req.body);

      res.json(await deps.planes.editar(id, cambios));
    }),
  );

  router.patch(
    "/plataforma/negocios/:id",
    ...soloSuperadmin,
    manejar(async (req, res) => {
      const { id } = validar(esquemaId, req.params);
      const cambios = validar(esquemaCambiosNegocio, req.body);

      res.json(await deps.cambiarEstadoNegocio.ejecutar(id, cambios));
    }),
  );

  // ─────────────────────────────── Sucursales ───────────────────────────────

  router.get(
    "/sucursales",
    ...delNegocio,
    manejar(async (req, res) => {
      const actor = actorDeNegocio(req);
      // El empleado solo ve las sucursales que tiene asignadas.
      const ids = actor.rol === "EMPLEADO" ? actor.sucursalIds : undefined;

      res.json({ datos: await deps.sucursales.listar(actor.negocioId, ids) });
    }),
  );

  router.post(
    "/sucursales",
    ...soloAdmin,
    manejar(async (req, res) => {
      const datos = validar(esquemaNuevaSucursal, req.body);
      const sucursal = await deps.registrarSucursal.ejecutar(actorDeNegocio(req).negocioId, datos);

      res.status(201).json(sucursal);
    }),
  );

  router.patch(
    "/sucursales/:id",
    ...soloAdmin,
    manejar(async (req, res) => {
      const { id } = validar(esquemaId, req.params);
      const cambios = validar(esquemaCambiosSucursal, req.body);

      res.json(await deps.editarSucursal.ejecutar(actorDeNegocio(req).negocioId, id, cambios));
    }),
  );

  // ─────────────────────────────── Ubicaciones ───────────────────────────────

  router.get(
    "/ubicaciones",
    ...delNegocio,
    manejar(async (req, res) => {
      const actor = actorDeNegocio(req);
      const ids = actor.rol === "EMPLEADO" ? actor.sucursalIds : undefined;

      res.json({ datos: await deps.ubicaciones.listar(actor.negocioId, ids) });
    }),
  );

  router.post(
    "/ubicaciones",
    ...soloAdmin,
    manejar(async (req, res) => {
      const datos = validar(esquemaNuevaUbicacion, req.body);
      const ubicacion = await deps.registrarUbicacion.ejecutar(actorDeNegocio(req).negocioId, datos);

      res.status(201).json(ubicacion);
    }),
  );

  return router;
}
