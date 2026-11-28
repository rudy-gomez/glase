import { Router } from "express";
import { z } from "zod";
import { esFechaValida } from "../../../shared/dominio/fechas";
import { manejar } from "../../../shared/http/async";
import { validar } from "../../../shared/http/validar";
import { type Seguridad, actorDeNegocio } from "../../acceso";
import type { ConsultarReporte } from "../aplicacion/consultar-reporte";

const fecha = z.string().refine(esFechaValida, "Usa el formato AAAA-MM-DD.");

const esquemaReporte = z.object({
  desde: fecha,
  hasta: fecha,
  sucursalId: z.string().uuid().optional(),
});

/** HU08: solo el administrador consulta y exporta reportes (CA-08.8). */
export function crearRutasReportes(consultar: ConsultarReporte, seguridad: Seguridad) {
  const router = Router();
  const soloAdministrador = [seguridad.requiereSesion, seguridad.requiereRol("ADMIN")];

  router.get(
    "/reportes/resumen",
    ...soloAdministrador,
    manejar(async (req, res) => {
      res.json(await consultar.resumen(actorDeNegocio(req), validar(esquemaReporte, req.query)));
    }),
  );

  router.get(
    "/reportes/excel",
    ...soloAdministrador,
    manejar(async (req, res) => {
      const datos = validar(esquemaReporte, req.query);
      const archivo = await consultar.excel(actorDeNegocio(req), datos);

      res
        .type("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
        .attachment(`reporte-glase-${datos.desde}-a-${datos.hasta}.xlsx`)
        .send(archivo);
    }),
  );

  return router;
}
