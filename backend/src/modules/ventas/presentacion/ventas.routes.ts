import { Router } from "express";
import { inicioDelDia, inicioDelDiaSiguiente } from "../../../shared/dominio/fechas";
import { manejar } from "../../../shared/http/async";
import { esquemaId, validar } from "../../../shared/http/validar";
import { type Seguridad, actorDeNegocio } from "../../acceso";
import type { AnularVenta } from "../aplicacion/anular-venta";
import type { ConfirmarVenta } from "../aplicacion/confirmar-venta";
import type { ConsultarVentas } from "../aplicacion/consultar-ventas";
import {
  esquemaAnulacion,
  esquemaCajeros,
  esquemaClave,
  esquemaListado,
  esquemaProductos,
  esquemaVenta,
} from "./ventas.schemas";

export interface DependenciasVentas {
  confirmarVenta: ConfirmarVenta;
  anularVenta: AnularVenta;
  consultar: ConsultarVentas;
}

export function crearRutasVentas(deps: DependenciasVentas, seguridad: Seguridad) {
  const router = Router();
  const { requiereSesion, requiereNegocio, requierePermiso } = seguridad;
  const con = (permiso: Parameters<typeof requierePermiso>[0]) => [
    requiereSesion,
    requiereNegocio,
    requierePermiso(permiso),
  ];

  router.get(
    "/ventas/productos",
    ...con("ventas.registrar"),
    manejar(async (req, res) => {
      const { pagina, porPagina, ...filtro } = validar(esquemaProductos, req.query);
      res.json(await deps.consultar.productos(actorDeNegocio(req), filtro, { pagina, porPagina }));
    }),
  );

  router.get(
    "/ventas",
    ...con("ventas.registrar"),
    manejar(async (req, res) => {
      const { pagina, porPagina, desde, hasta, ...filtro } = validar(esquemaListado, req.query);
      const resultado = await deps.consultar.listar(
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
    "/ventas",
    ...con("ventas.registrar"),
    manejar(async (req, res) => {
      const { "idempotency-key": claveIdempotencia } = validar(esquemaClave, req.headers);
      const datos = validar(esquemaVenta, req.body);

      const { venta, repetida } = await deps.confirmarVenta.ejecutar(actorDeNegocio(req), {
        claveIdempotencia,
        ...datos,
      });

      // 201 si se registró ahora; 200 si es un reintento de una venta ya registrada.
      res.status(repetida ? 200 : 201).json(venta);
    }),
  );

  router.get(
    "/ventas/excel",
    ...con("ventas.registrar"),
    manejar(async (req, res) => {
      const { desde, hasta, sucursalId, usuarioId, metodo, buscar, estado } = validar(esquemaListado, req.query);
      const filtro = { sucursalId, usuarioId, metodo, buscar, estado };
      const archivo = await deps.consultar.exportar(
        actorDeNegocio(req),
        {
          ...filtro,
          desde: desde ? inicioDelDia(desde) : undefined,
          hasta: hasta ? inicioDelDiaSiguiente(hasta) : undefined,
        },
        { desde, hasta },
      );
      const sufijo = desde || hasta ? `-${desde ?? "inicio"}-a-${hasta ?? "hoy"}` : "";
      res
        .type("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
        .attachment(`ventas-glase${sufijo}.xlsx`)
        .send(archivo);
    }),
  );

  router.get(
    "/ventas/cajeros",
    ...con("ventas.registrar"),
    manejar(async (req, res) => {
      const { sucursalId } = validar(esquemaCajeros, req.query);
      res.json({ datos: await deps.consultar.cajeros(actorDeNegocio(req), sucursalId) });
    }),
  );

  router.get(
    "/ventas/:id",
    ...con("ventas.registrar"),
    manejar(async (req, res) => {
      const { id } = validar(esquemaId, req.params);
      res.json(await deps.consultar.detalle(actorDeNegocio(req), id));
    }),
  );

  router.post(
    "/ventas/:id/anulacion",
    ...con("ventas.anular"),
    manejar(async (req, res) => {
      const { id } = validar(esquemaId, req.params);
      const datos = validar(esquemaAnulacion, req.body);
      res.json(await deps.anularVenta.ejecutar(actorDeNegocio(req), id, datos));
    }),
  );

  return router;
}
