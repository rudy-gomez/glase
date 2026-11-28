/**
 * Contrato público del módulo Reportes.
 * Es de solo lectura: resume ventas, cobros y mermas sin modificar otros módulos (RF13).
 */
import type { PrismaClient } from "@prisma/client";
import type { Seguridad } from "../acceso";
import { ConsultarReporte } from "./aplicacion/consultar-reporte";
import { GeneradorExcelJs } from "./infraestructura/excel-exceljs";
import { ConsultasReportesPrisma } from "./infraestructura/reportes-prisma";
import { crearRutasReportes } from "./presentacion/reportes.routes";

export function crearModuloReportes(prisma: PrismaClient) {
  const consultar = new ConsultarReporte(new ConsultasReportesPrisma(prisma), new GeneradorExcelJs());

  return {
    crearRouter: (seguridad: Seguridad) => crearRutasReportes(consultar, seguridad),
  };
}
