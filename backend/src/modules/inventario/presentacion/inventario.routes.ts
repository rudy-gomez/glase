import { Router } from "express";
import { manejar } from "../../../shared/http/async";
import { esquemaId, validar } from "../../../shared/http/validar";
import { type Seguridad, actorDeNegocio } from "../../acceso";
import type { ConsultarInventario } from "../aplicacion/consultar-inventario";
import type { DarBajaLote } from "../aplicacion/dar-baja-lote";
import type { RegistrarAjuste } from "../aplicacion/registrar-ajuste";
import type { RegistrarIngreso } from "../aplicacion/registrar-ingreso";
import type { RegistrarMerma } from "../aplicacion/registrar-salida";
import {
  esquemaAjuste,
  esquemaBaja,
  esquemaExistencias,
  esquemaIngreso,
  esquemaLotes,
  esquemaMerma,
  esquemaMovimientos,
  esquemaResponsables,
  esquemaTendencia,
  esquemaUbicacion,
} from "./inventario.schemas";

export interface DependenciasInventario {
  registrarIngreso: RegistrarIngreso;
  registrarMerma: RegistrarMerma;
  registrarAjuste: RegistrarAjuste;
  darBajaLote: DarBajaLote;
  consultar: ConsultarInventario;
}

export function crearRutasInventario(deps: DependenciasInventario, seguridad: Seguridad) {
  const router = Router();
  const { requiereSesion, requiereNegocio, requierePermiso } = seguridad;
  const con = (permiso: Parameters<typeof requierePermiso>[0]) => [
    requiereSesion,
    requiereNegocio,
    requierePermiso(permiso),
  ];

  // ──────────────────────────── Consultas ────────────────────────────

  router.get(
    "/inventario/resumen",
    ...con("inventario.consultar"),
    manejar(async (req, res) => {
      const { ubicacionId } = validar(esquemaUbicacion, req.query);
      res.json(await deps.consultar.resumen(actorDeNegocio(req), ubicacionId));
    }),
  );

  router.get(
    "/inventario/existencias",
    ...con("inventario.consultar"),
    manejar(async (req, res) => {
      const { ubicacionId, buscar, estado, orden, direccion, ...paginacion } = validar(
        esquemaExistencias,
        req.query,
      );
      const resultado = await deps.consultar.existencias(
        actorDeNegocio(req),
        ubicacionId,
        { buscar, estado, orden, direccion },
        paginacion,
      );

      res.json(resultado);
    }),
  );

  router.get(
    "/inventario/lotes",
    ...con("inventario.consultar"),
    manejar(async (req, res) => {
      const { ubicacionId, ...filtro } = validar(esquemaLotes, req.query);
      res.json({ datos: await deps.consultar.lotes(actorDeNegocio(req), ubicacionId, filtro) });
    }),
  );

  router.get(
    "/inventario/movimientos",
    ...con("inventario.consultar"),
    manejar(async (req, res) => {
      const { pagina, porPagina, ...filtro } = validar(esquemaMovimientos, req.query);
      res.json(await deps.consultar.movimientos(actorDeNegocio(req), filtro, { pagina, porPagina }));
    }),
  );

  router.get(
    "/inventario/movimientos/responsables",
    ...con("inventario.consultar"),
    manejar(async (req, res) => {
      const { ubicacionId } = validar(esquemaResponsables, req.query);
      res.json({ datos: await deps.consultar.responsables(actorDeNegocio(req), ubicacionId) });
    }),
  );

  router.get(
    "/inventario/tendencia",
    ...con("inventario.consultar"),
    manejar(async (req, res) => {
      const { ubicacionId, dias } = validar(esquemaTendencia, req.query);
      res.json({ datos: await deps.consultar.tendencia(actorDeNegocio(req), ubicacionId, dias) });
    }),
  );

  // ─────────────────────────── Operaciones ───────────────────────────

  router.post(
    "/inventario/ingresos",
    ...con("inventario.ingresar"),
    manejar(async (req, res) => {
      const datos = validar(esquemaIngreso, req.body);
      res.status(201).json(await deps.registrarIngreso.ejecutar(actorDeNegocio(req), datos));
    }),
  );

  router.post(
    "/inventario/mermas",
    ...con("inventario.merma"),
    manejar(async (req, res) => {
      const datos = validar(esquemaMerma, req.body);
      res.status(201).json(await deps.registrarMerma.ejecutar(actorDeNegocio(req), datos));
    }),
  );

  router.post(
    "/inventario/ajustes",
    ...con("inventario.ajustar"),
    manejar(async (req, res) => {
      const datos = validar(esquemaAjuste, req.body);
      res.status(201).json(await deps.registrarAjuste.ejecutar(actorDeNegocio(req), datos));
    }),
  );

  router.post(
    "/inventario/lotes/:id/baja",
    ...con("inventario.merma"),
    manejar(async (req, res) => {
      const { id } = validar(esquemaId, req.params);
      const { motivo } = validar(esquemaBaja, req.body);

      res.status(201).json(await deps.darBajaLote.ejecutar(actorDeNegocio(req), id, motivo));
    }),
  );

  return router;
}
