import { Router } from "express";
import { inicioDelDia, inicioDelDiaSiguiente } from "../../../shared/dominio/fechas";
import { manejar } from "../../../shared/http/async";
import { esquemaId, validar } from "../../../shared/http/validar";
import { type Seguridad, actorDeNegocio } from "../../acceso";
import type { AbrirSesion } from "../aplicacion/abrir-sesion";
import type { CerrarSesion } from "../aplicacion/cerrar-sesion";
import type { ConsultarCaja } from "../aplicacion/consultar-caja";
import type { RegistrarCaja } from "../aplicacion/registrar-caja";
import type { RegistrarRetiro } from "../aplicacion/registrar-retiro";
import {
  esquemaAbrirSesion,
  esquemaCajas,
  esquemaCierre,
  esquemaRegistrarCaja,
  esquemaRetiro,
  esquemaSesiones,
} from "./caja.schemas";

export interface DependenciasCaja {
  registrarCaja: RegistrarCaja;
  abrirSesion: AbrirSesion;
  cerrarSesion: CerrarSesion;
  registrarRetiro: RegistrarRetiro;
  consultar: ConsultarCaja;
}

export function crearRutasCaja(deps: DependenciasCaja, seguridad: Seguridad) {
  const router = Router();
  const { requiereSesion, requiereNegocio, requierePermiso, requiereRol } = seguridad;
  const con = (permiso: Parameters<typeof requierePermiso>[0]) => [
    requiereSesion,
    requiereNegocio,
    requierePermiso(permiso),
  ];

  // ──────────────────────────── Cajas ────────────────────────────

  router.get(
    "/cajas",
    ...con("caja.operar"),
    manejar(async (req, res) => {
      const { sucursalId } = validar(esquemaCajas, req.query);
      res.json({ datos: await deps.consultar.cajasDisponibles(actorDeNegocio(req), sucursalId) });
    }),
  );

  router.post(
    "/cajas",
    requiereSesion,
    requiereRol("ADMIN"),
    manejar(async (req, res) => {
      const datos = validar(esquemaRegistrarCaja, req.body);
      res.status(201).json(await deps.registrarCaja.ejecutar(actorDeNegocio(req), datos));
    }),
  );

  // ─────────────────────────── Sesiones ───────────────────────────

  router.get(
    "/caja/sesion-actual",
    ...con("caja.operar"),
    manejar(async (req, res) => {
      res.json({ sesion: await deps.consultar.sesionActual(actorDeNegocio(req)) });
    }),
  );

  router.get(
    "/caja/sesiones",
    ...con("caja.operar"),
    manejar(async (req, res) => {
      const { pagina, porPagina, desde, hasta, ...filtro } = validar(esquemaSesiones, req.query);
      const resultado = await deps.consultar.sesiones(
        actorDeNegocio(req),
        {
          ...filtro,
          desde: desde ? inicioDelDia(desde) : undefined,
          hasta: hasta ? inicioDelDiaSiguiente(hasta) : undefined,
        },
        { pagina, porPagina },
      );
      res.json(resultado);
    }),
  );

  router.post(
    "/caja/sesiones",
    ...con("caja.operar"),
    manejar(async (req, res) => {
      const datos = validar(esquemaAbrirSesion, req.body);
      res.status(201).json(await deps.abrirSesion.ejecutar(actorDeNegocio(req), datos));
    }),
  );

  router.get(
    "/caja/sesiones/:id",
    ...con("caja.operar"),
    manejar(async (req, res) => {
      const { id } = validar(esquemaId, req.params);
      res.json(await deps.consultar.detalle(actorDeNegocio(req), id));
    }),
  );

  router.post(
    "/caja/sesiones/:id/cierre",
    ...con("caja.operar"),
    manejar(async (req, res) => {
      const { id } = validar(esquemaId, req.params);
      const datos = validar(esquemaCierre, req.body);
      res.json(await deps.cerrarSesion.ejecutar(actorDeNegocio(req), id, datos));
    }),
  );

  router.post(
    "/caja/sesiones/:id/retiros",
    ...con("caja.retirar"),
    manejar(async (req, res) => {
      const { id } = validar(esquemaId, req.params);
      const datos = validar(esquemaRetiro, req.body);
      res.status(201).json(await deps.registrarRetiro.ejecutar(actorDeNegocio(req), id, datos));
    }),
  );

  return router;
}
