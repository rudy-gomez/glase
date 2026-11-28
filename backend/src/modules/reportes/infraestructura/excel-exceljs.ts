import ExcelJS from "exceljs";
import type { Reporte } from "../aplicacion/consultar-reporte";
import type { GeneradorExcel, VentaDelReporte } from "../aplicacion/puertos";

const SOLES = '"S/" #,##0.00';
const CHOCOLATE = "FF3B1E14";
const CREMA = "FFFFF6EC";

/** Encabezado con los colores de la marca y columnas con ancho y formato. */
function hoja(libro: ExcelJS.Workbook, nombre: string, columnas: Partial<ExcelJS.Column>[]) {
  const hojaNueva = libro.addWorksheet(nombre, { views: [{ state: "frozen", ySplit: 1 }] });
  hojaNueva.columns = columnas;

  const encabezado = hojaNueva.getRow(1);
  encabezado.font = { bold: true, color: { argb: CREMA } };
  encabezado.fill = { type: "pattern", pattern: "solid", fgColor: { argb: CHOCOLATE } };

  return hojaNueva;
}

/** CA-08.7: libro con las hojas Resumen, Ventas, Productos y Mermas. */
export class GeneradorExcelJs implements GeneradorExcel {
  async generar(reporte: Reporte, ventas: VentaDelReporte[]): Promise<Buffer> {
    const libro = new ExcelJS.Workbook();
    libro.creator = "Glasé";
    libro.created = new Date();

    const resumen = hoja(libro, "Resumen", [
      { header: "Indicador", key: "indicador", width: 32 },
      { header: "Valor", key: "valor", width: 18 },
    ]);
    resumen.addRows([
      { indicador: "Periodo", valor: `${reporte.periodo.desde} a ${reporte.periodo.hasta}` },
      { indicador: "Ventas confirmadas", valor: reporte.ventas.cantidad },
      { indicador: "Ventas netas", valor: reporte.ventas.total },
      { indicador: "Ticket promedio", valor: reporte.ventas.ticketPromedio },
      { indicador: "Ventas anuladas", valor: reporte.ventas.anuladas },
      { indicador: "Importe anulado", valor: reporte.ventas.totalAnulado },
      { indicador: "Unidades perdidas por merma", valor: reporte.mermas.unidades },
    ]);
    for (const fila of [4, 5, 7]) resumen.getCell(`B${fila}`).numFmt = SOLES;

    resumen.addRow({});
    resumen.addRow({ indicador: "Cobrado neto por método" }).font = { bold: true };
    for (const metodo of reporte.porMetodo) {
      resumen.addRow({ indicador: metodo.metodo, valor: metodo.total }).getCell("valor").numFmt = SOLES;
    }

    const detalle = hoja(libro, "Ventas", [
      { header: "N.º", key: "numero", width: 8 },
      { header: "Fecha y hora", key: "creadaEn", width: 20, style: { numFmt: "dd/mm/yyyy hh:mm" } },
      { header: "Sucursal", key: "sucursal", width: 22 },
      { header: "Cajero", key: "cajero", width: 24 },
      { header: "Pago", key: "metodos", width: 22 },
      { header: "Total", key: "total", width: 14, style: { numFmt: SOLES } },
      { header: "Estado", key: "estado", width: 14 },
    ]);
    // Excel no maneja zonas horarias: se escribe la hora de Lima (UTC−5).
    detalle.addRows(ventas.map((venta) => ({ ...venta, creadaEn: new Date(venta.creadaEn.getTime() - 5 * 3_600_000) })));

    const productos = hoja(libro, "Productos", [
      { header: "Producto", key: "nombre", width: 32 },
      { header: "Unidades", key: "unidades", width: 12 },
      { header: "Importe", key: "total", width: 14, style: { numFmt: SOLES } },
    ]);
    productos.addRows(reporte.productos);

    const mermas = hoja(libro, "Mermas", [
      { header: "Producto", key: "nombre", width: 32 },
      { header: "Unidades perdidas", key: "unidades", width: 18 },
    ]);
    mermas.addRows(reporte.mermas.porProducto);

    return Buffer.from(await libro.xlsx.writeBuffer());
  }
}
