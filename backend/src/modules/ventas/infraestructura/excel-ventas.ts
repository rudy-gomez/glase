import ExcelJS from "exceljs";
import type { DatosExportacion, ExportadorVentas, VentaDetalle } from "../aplicacion/puertos";

/** Colores de la marca Glasé (ARGB). */
const C = {
  hoja: "FF1B4636",
  hojaClaro: "FFE3F1EA",
  crema: "FFFFF6EC",
  harina: "FFFAF6F0",
  durazno: "FFFDEEE4",
  cereza: "FFC2410C",
  cerezaClaro: "FFFDE8E8",
  rojo: "FFB42318",
  pistacho: "FF2E9A6B",
  caramelo: "FFE08A1E",
  carameloClaro: "FFFDF1DE",
  arandano: "FF4B58C4",
  arandanoClaro: "FFE9EBFA",
  texto: "FF2B1D16",
  gris: "FF8A7F78",
  borde: "FFEDE4DA",
  blanco: "FFFFFFFF",
};

const SOLES = '"S/" #,##0.00;[Red]-"S/" #,##0.00';
const PORCENTAJE = "0.0%";
const METODOS = ["EFECTIVO", "YAPE", "PLIN", "TARJETA", "TRANSFERENCIA", "OTRO"] as const;
const NOMBRE_METODO: Record<string, string> = {
  EFECTIVO: "Efectivo",
  YAPE: "Yape",
  PLIN: "Plin",
  TARJETA: "Tarjeta",
  TRANSFERENCIA: "Transferencia",
  OTRO: "Otro",
};

/** Excel no maneja zonas horarias: se escribe la hora de Lima (UTC−5). */
const enLima = (fecha: Date) => new Date(fecha.getTime() - 5 * 3_600_000);
const letra = (columna: number) => {
  let texto = "";
  let n = columna;
  while (n > 0) {
    const resto = (n - 1) % 26;
    texto = String.fromCharCode(65 + resto) + texto;
    n = Math.floor((n - 1) / 26);
  }
  return texto;
};
const relleno = (argb: string): ExcelJS.Fill => ({ type: "pattern", pattern: "solid", fgColor: { argb } });
const bordeFino: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: C.borde } },
  bottom: { style: "thin", color: { argb: C.borde } },
  left: { style: "thin", color: { argb: C.borde } },
  right: { style: "thin", color: { argb: C.borde } },
};
const fechaHoraTexto = new Intl.DateTimeFormat("es-PE", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "America/Lima",
});

/** Banda de título común a todas las hojas. */
function portada(hoja: ExcelJS.Worksheet, columnas: number, titulo: string, subtitulo: string) {
  const ultima = letra(columnas);
  hoja.mergeCells(`A1:${ultima}1`);
  hoja.mergeCells(`A2:${ultima}2`);
  const t = hoja.getCell("A1");
  t.value = titulo;
  t.font = { name: "Georgia", size: 20, bold: true, color: { argb: C.crema } };
  t.alignment = { vertical: "middle", indent: 1 };
  t.fill = relleno(C.hoja);
  hoja.getRow(1).height = 40;
  const s = hoja.getCell("A2");
  s.value = subtitulo;
  s.font = { size: 10, italic: true, color: { argb: C.hojaClaro } };
  s.alignment = { vertical: "middle", indent: 1 };
  s.fill = relleno(C.hoja);
  hoja.getRow(2).height = 22;
}

/** Encabezado de una tabla con estilo de marca, filtros y paneles fijos. */
function encabezadoTabla(hoja: ExcelJS.Worksheet, fila: number, titulos: string[]) {
  const row = hoja.getRow(fila);
  titulos.forEach((titulo, i) => {
    const celda = row.getCell(i + 1);
    celda.value = titulo;
    celda.font = { bold: true, color: { argb: C.crema }, size: 10.5 };
    celda.fill = relleno(C.cereza);
    celda.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    celda.border = { bottom: { style: "medium", color: { argb: C.hoja } } };
  });
  row.height = 30;
  hoja.autoFilter = { from: { row: fila, column: 1 }, to: { row: fila, column: titulos.length } };
  hoja.views = [{ state: "frozen", ySplit: fila, xSplit: 1, showGridLines: false }];
}

function filaDeDatos(row: ExcelJS.Row, columnas: number, par: boolean) {
  for (let i = 1; i <= columnas; i++) {
    const celda = row.getCell(i);
    celda.border = bordeFino;
    if (par) celda.fill = relleno(C.harina);
    celda.alignment = { vertical: "middle", ...(celda.alignment ?? {}) };
  }
  row.height = 20;
}

function filaTotal(row: ExcelJS.Row, columnas: number) {
  for (let i = 1; i <= columnas; i++) {
    const celda = row.getCell(i);
    celda.font = { bold: true, color: { argb: C.hoja } };
    celda.fill = relleno(C.hojaClaro);
    celda.border = { top: { style: "medium", color: { argb: C.hoja } }, bottom: { style: "thin", color: { argb: C.hoja } } };
  }
  row.height = 24;
}

function configurarImpresion(hoja: ExcelJS.Worksheet) {
  hoja.pageSetup = {
    orientation: "landscape",
    paperSize: 9,
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 },
  };
  hoja.headerFooter = { oddFooter: "&L&8Glasé · Reporte de ventas&R&8Página &P de &N" };
}

const cobradas = (ventas: VentaDetalle[]) => ventas.filter((v) => v.estado === "CONFIRMADA");

/**
 * Libro de Excel del historial de ventas con los filtros aplicados:
 * Ventas (detalle con totales), Productos, Métodos de pago y Personal.
 */
export class ExportadorVentasExcel implements ExportadorVentas {
  async generar({ ventas, filtros, generadoEn }: DatosExportacion): Promise<Buffer> {
    const libro = new ExcelJS.Workbook();
    libro.creator = "Glasé";
    libro.created = generadoEn;
    libro.title = "Reporte de ventas";

    const subtitulo = `Generado el ${fechaHoraTexto.format(generadoEn)} · ${ventas.length} ${ventas.length === 1 ? "venta" : "ventas"}`;

    this.hojaVentas(libro, ventas, filtros, subtitulo);
    this.hojaProductos(libro, ventas, subtitulo);
    this.hojaMetodos(libro, ventas, subtitulo);
    this.hojaPersonal(libro, ventas, subtitulo);

    return Buffer.from(await libro.xlsx.writeBuffer());
  }

  private hojaVentas(
    libro: ExcelJS.Workbook,
    ventas: VentaDetalle[],
    filtros: DatosExportacion["filtros"],
    subtitulo: string,
  ) {
    const hoja = libro.addWorksheet("Ventas", { properties: { tabColor: { argb: C.hoja } } });
    const usados = METODOS.filter((m) => ventas.some((v) => v.pagos.some((p) => p.metodo === m)));

    const titulos = [
      "N.º",
      "Fecha",
      "Hora",
      "Sucursal",
      "Caja",
      "Atendió",
      "Productos",
      "Unid.",
      "Pagó con",
      ...usados.map((m) => NOMBRE_METODO[m]!),
      "Vuelto",
      "Total",
      "Estado",
      "Motivo de anulación",
    ];
    const anchos = [7, 12, 10, 16, 10, 20, 46, 8, 18, ...usados.map(() => 13), 11, 13, 12, 30];
    anchos.forEach((ancho, i) => (hoja.getColumn(i + 1).width = ancho));
    const total = titulos.length;
    const colTotal = titulos.indexOf("Total") + 1;
    const colEstado = titulos.indexOf("Estado") + 1;
    const colVuelto = titulos.indexOf("Vuelto") + 1;
    const colUnidades = titulos.indexOf("Unid.") + 1;
    const colPrimerMetodo = titulos.indexOf("Pagó con") + 2;

    portada(hoja, total, "Glasé · Reporte de ventas", subtitulo);

    // Filtros aplicados
    let fila = 4;
    const etiqueta = hoja.getCell(`A${fila}`);
    etiqueta.value = "FILTROS APLICADOS";
    etiqueta.font = { bold: true, size: 9, color: { argb: C.cereza } };
    fila++;
    for (const { nombre, valor } of filtros) {
      hoja.mergeCells(`A${fila}:B${fila}`);
      hoja.mergeCells(`C${fila}:F${fila}`);
      const a = hoja.getCell(`A${fila}`);
      a.value = nombre;
      a.font = { bold: true, color: { argb: C.texto } };
      a.fill = relleno(C.durazno);
      a.alignment = { indent: 1, vertical: "middle" };
      const b = hoja.getCell(`C${fila}`);
      b.value = valor;
      b.font = { color: { argb: C.texto } };
      b.fill = relleno(C.harina);
      b.alignment = { indent: 1, vertical: "middle" };
      hoja.getRow(fila).height = 18;
      fila++;
    }

    // Indicadores
    fila++;
    const lista = cobradas(ventas);
    const totalCobrado = lista.reduce((s, v) => s + v.total, 0);
    const indicadores: [string, number, string, string, string][] = [
      ["Ventas cobradas", lista.length, "0", C.hojaClaro, C.hoja],
      ["Total cobrado", totalCobrado, SOLES, C.durazno, C.cereza],
      ["Ticket promedio", lista.length ? totalCobrado / lista.length : 0, SOLES, C.carameloClaro, C.caramelo],
      ["Ventas anuladas", ventas.length - lista.length, "0", C.cerezaClaro, C.rojo],
    ];
    const tramos = [
      [1, 3],
      [4, 6],
      [7, 7],
      [8, 10],
    ];
    indicadores.forEach(([nombre, valor, formato, fondo, color], i) => {
      const [desde, hasta] = tramos[i]!;
      hoja.mergeCells(fila, desde!, fila, hasta!);
      hoja.mergeCells(fila + 1, desde!, fila + 1, hasta!);
      const n = hoja.getCell(fila, desde!);
      n.value = nombre.toUpperCase();
      n.font = { bold: true, size: 9, color: { argb: color } };
      n.fill = relleno(fondo);
      n.alignment = { indent: 1, vertical: "bottom" };
      const v = hoja.getCell(fila + 1, desde!);
      v.value = valor;
      v.numFmt = formato;
      v.font = { name: "Georgia", bold: true, size: 18, color: { argb: color } };
      v.fill = relleno(fondo);
      v.alignment = { indent: 1, vertical: "middle", horizontal: "left" };
    });
    hoja.getRow(fila).height = 20;
    hoja.getRow(fila + 1).height = 34;
    fila += 3;

    // Tabla de ventas
    const filaEncabezado = fila;
    encabezadoTabla(hoja, filaEncabezado, titulos);

    ventas.forEach((venta, i) => {
      const anulada = venta.estado === "ANULADA";
      const lima = enLima(venta.creadaEn);
      const porMetodo = (m: string) => venta.pagos.filter((p) => p.metodo === m).reduce((s, p) => s + p.importe, 0);
      const row = hoja.getRow(filaEncabezado + 1 + i);
      row.values = [
        venta.numero,
        lima,
        lima,
        venta.sucursal,
        venta.caja,
        venta.cajero,
        venta.lineas.map((l) => `${l.cantidad} × ${l.nombre}`).join(", "),
        venta.lineas.reduce((s, l) => s + l.cantidad, 0),
        venta.metodos.map((m) => NOMBRE_METODO[m] ?? m).join(" + "),
        ...usados.map((m) => porMetodo(m) || null),
        venta.vuelto || null,
        venta.total,
        anulada ? "Anulada" : "Cobrada",
        venta.anulacion?.motivo ?? "",
      ];
      filaDeDatos(row, total, i % 2 === 1);
      row.getCell(1).alignment = { horizontal: "center", vertical: "middle" };
      row.getCell(1).font = { bold: true };
      row.getCell(2).numFmt = "dd/mm/yyyy";
      row.getCell(3).numFmt = "hh:mm AM/PM";
      row.getCell(7).alignment = { wrapText: true, vertical: "middle" };
      row.getCell(colUnidades).alignment = { horizontal: "center", vertical: "middle" };
      for (let c = colPrimerMetodo; c <= colTotal; c++) row.getCell(c).numFmt = SOLES;
      row.getCell(colTotal).font = { bold: true, strike: anulada, color: { argb: anulada ? C.gris : C.texto } };
      const estado = row.getCell(colEstado);
      estado.alignment = { horizontal: "center", vertical: "middle" };
      estado.font = { bold: true, color: { argb: anulada ? C.rojo : C.pistacho } };
      estado.fill = relleno(anulada ? C.cerezaClaro : C.hojaClaro);
      if (anulada) {
        for (const c of [4, 5, 6, 7, 9]) row.getCell(c).font = { color: { argb: C.gris } };
      }
      const largo = row.getCell(7).value?.toString().length ?? 0;
      if (largo > 48) row.height = Math.min(60, 16 * Math.ceil(largo / 48));
    });

    // Totales: solo ventas cobradas, para que las anuladas no inflen la suma.
    const primera = filaEncabezado + 1;
    const ultima = filaEncabezado + Math.max(ventas.length, 1);
    const estados = `${letra(colEstado)}${primera}:${letra(colEstado)}${ultima}`;
    const filaTot = hoja.getRow(ultima + 1);
    filaTot.getCell(1).value = "Totales (solo cobradas)";
    hoja.mergeCells(ultima + 1, 1, ultima + 1, 6);
    filaTot.getCell(colUnidades).value = {
      formula: `SUMIFS(${letra(colUnidades)}${primera}:${letra(colUnidades)}${ultima},${estados},"Cobrada")`,
    };
    for (let c = colPrimerMetodo; c <= colTotal; c++) {
      const rango = `${letra(c)}${primera}:${letra(c)}${ultima}`;
      filaTot.getCell(c).value = { formula: `SUMIFS(${rango},${estados},"Cobrada")` };
      filaTot.getCell(c).numFmt = SOLES;
    }
    filaTotal(filaTot, total);
    filaTot.getCell(colUnidades).alignment = { horizontal: "center" };
    if (colVuelto) filaTot.getCell(colVuelto).numFmt = SOLES;

    if (ventas.length === 0) {
      const vacia = hoja.getCell(primera, 1);
      vacia.value = "No hay ventas con estos filtros.";
      vacia.font = { italic: true, color: { argb: C.gris } };
    }

    configurarImpresion(hoja);
    hoja.pageSetup.printTitlesRow = `${filaEncabezado}:${filaEncabezado}`;
  }

  private hojaProductos(libro: ExcelJS.Workbook, ventas: VentaDetalle[], subtitulo: string) {
    const hoja = libro.addWorksheet("Productos", { properties: { tabColor: { argb: C.cereza } } });
    [6, 40, 12, 16, 14].forEach((ancho, i) => (hoja.getColumn(i + 1).width = ancho));
    portada(hoja, 5, "Productos vendidos", `${subtitulo} · solo ventas cobradas`);

    const porProducto = new Map<string, { nombre: string; unidades: number; importe: number }>();
    for (const venta of cobradas(ventas)) {
      for (const l of venta.lineas) {
        const actual = porProducto.get(l.productoId) ?? { nombre: l.nombre, unidades: 0, importe: 0 };
        actual.unidades += l.cantidad;
        actual.importe += l.subtotal;
        porProducto.set(l.productoId, actual);
      }
    }
    const filas = [...porProducto.values()].sort((a, b) => b.unidades - a.unidades || b.importe - a.importe);
    const totalImporte = filas.reduce((s, f) => s + f.importe, 0);

    encabezadoTabla(hoja, 4, ["#", "Producto", "Unidades", "Importe", "% del importe"]);
    filas.forEach((f, i) => {
      const row = hoja.getRow(5 + i);
      row.values = [i + 1, f.nombre, f.unidades, f.importe, totalImporte ? f.importe / totalImporte : 0];
      filaDeDatos(row, 5, i % 2 === 1);
      row.getCell(1).alignment = { horizontal: "center", vertical: "middle" };
      if (i < 3) {
        row.getCell(1).font = { bold: true, color: { argb: C.blanco } };
        row.getCell(1).fill = relleno([C.caramelo, "FFB8860B", "FFCD7F32"][i]!);
      }
      row.getCell(3).alignment = { horizontal: "center", vertical: "middle" };
      row.getCell(4).numFmt = SOLES;
      row.getCell(5).numFmt = PORCENTAJE;
    });
    const ultima = 4 + Math.max(filas.length, 1);
    const tot = hoja.getRow(ultima + 1);
    tot.getCell(2).value = "Total";
    tot.getCell(3).value = { formula: `SUM(C5:C${ultima})` };
    tot.getCell(4).value = { formula: `SUM(D5:D${ultima})` };
    tot.getCell(4).numFmt = SOLES;
    filaTotal(tot, 5);
    tot.getCell(3).alignment = { horizontal: "center" };
    if (filas.length > 0) {
      hoja.addConditionalFormatting({
        ref: `C5:C${ultima}`,
        rules: [
          {
            type: "dataBar",
            priority: 1,
            minLength: 0,
            maxLength: 100,
            gradient: true,
            showValue: true,
            cfvo: [{ type: "num", value: 0 }, { type: "max" }],
            color: { argb: "FFF2A97E" },
          } as ExcelJS.DataBarRuleType,
        ],
      });
    }
    configurarImpresion(hoja);
  }

  private hojaMetodos(libro: ExcelJS.Workbook, ventas: VentaDetalle[], subtitulo: string) {
    const hoja = libro.addWorksheet("Métodos de pago", { properties: { tabColor: { argb: C.arandano } } });
    [22, 12, 16, 14].forEach((ancho, i) => (hoja.getColumn(i + 1).width = ancho));
    portada(hoja, 4, "Cobrado por método de pago", `${subtitulo} · neto: el vuelto se resta del efectivo`);

    const lista = cobradas(ventas);
    const filas = METODOS.map((m) => {
      const conMetodo = lista.filter((v) => v.pagos.some((p) => p.metodo === m));
      let importe = lista.reduce((s, v) => s + v.pagos.filter((p) => p.metodo === m).reduce((a, p) => a + p.importe, 0), 0);
      if (m === "EFECTIVO") importe -= lista.reduce((s, v) => s + v.vuelto, 0);
      return { metodo: NOMBRE_METODO[m]!, ventas: conMetodo.length, importe: Math.round(importe * 100) / 100 };
    }).filter((f) => f.ventas > 0);
    const total = filas.reduce((s, f) => s + f.importe, 0);

    encabezadoTabla(hoja, 4, ["Método", "Ventas", "Importe neto", "% del total"]);
    filas.forEach((f, i) => {
      const row = hoja.getRow(5 + i);
      row.values = [f.metodo, f.ventas, f.importe, total ? f.importe / total : 0];
      filaDeDatos(row, 4, i % 2 === 1);
      row.getCell(1).font = { bold: true };
      row.getCell(2).alignment = { horizontal: "center", vertical: "middle" };
      row.getCell(3).numFmt = SOLES;
      row.getCell(4).numFmt = PORCENTAJE;
    });
    const ultima = 4 + Math.max(filas.length, 1);
    const tot = hoja.getRow(ultima + 1);
    tot.getCell(1).value = "Total";
    tot.getCell(3).value = { formula: `SUM(C5:C${ultima})` };
    tot.getCell(3).numFmt = SOLES;
    filaTotal(tot, 4);
    if (filas.length > 0) {
      hoja.addConditionalFormatting({
        ref: `D5:D${ultima}`,
        rules: [
          {
            type: "dataBar",
            priority: 1,
            minLength: 0,
            maxLength: 100,
            gradient: true,
            showValue: true,
            cfvo: [{ type: "num", value: 0 }, { type: "num", value: 1 }],
            color: { argb: "FF9AA3E6" },
          } as ExcelJS.DataBarRuleType,
        ],
      });
    }
    configurarImpresion(hoja);
  }

  private hojaPersonal(libro: ExcelJS.Workbook, ventas: VentaDetalle[], subtitulo: string) {
    const hoja = libro.addWorksheet("Personal", { properties: { tabColor: { argb: C.caramelo } } });
    [26, 12, 16, 16, 12].forEach((ancho, i) => (hoja.getColumn(i + 1).width = ancho));
    portada(hoja, 5, "Ventas por personal", subtitulo);

    const porCajero = new Map<string, { ventas: number; total: number; anuladas: number }>();
    for (const v of ventas) {
      const actual = porCajero.get(v.cajero) ?? { ventas: 0, total: 0, anuladas: 0 };
      if (v.estado === "ANULADA") actual.anuladas++;
      else {
        actual.ventas++;
        actual.total += v.total;
      }
      porCajero.set(v.cajero, actual);
    }
    const filas = [...porCajero.entries()].sort((a, b) => b[1].total - a[1].total);

    encabezadoTabla(hoja, 4, ["Atendió", "Ventas", "Total cobrado", "Ticket promedio", "Anuladas"]);
    filas.forEach(([nombre, d], i) => {
      const row = hoja.getRow(5 + i);
      row.values = [nombre, d.ventas, d.total, d.ventas ? d.total / d.ventas : 0, d.anuladas];
      filaDeDatos(row, 5, i % 2 === 1);
      row.getCell(1).font = { bold: true };
      row.getCell(2).alignment = { horizontal: "center", vertical: "middle" };
      row.getCell(3).numFmt = SOLES;
      row.getCell(4).numFmt = SOLES;
      row.getCell(5).alignment = { horizontal: "center", vertical: "middle" };
      if (d.anuladas > 0) row.getCell(5).font = { bold: true, color: { argb: C.rojo } };
    });
    const ultima = 4 + Math.max(filas.length, 1);
    const tot = hoja.getRow(ultima + 1);
    tot.getCell(1).value = "Total";
    tot.getCell(2).value = { formula: `SUM(B5:B${ultima})` };
    tot.getCell(3).value = { formula: `SUM(C5:C${ultima})` };
    tot.getCell(3).numFmt = SOLES;
    tot.getCell(5).value = { formula: `SUM(E5:E${ultima})` };
    filaTotal(tot, 5);
    tot.getCell(2).alignment = { horizontal: "center" };
    tot.getCell(5).alignment = { horizontal: "center" };
    configurarImpresion(hoja);
  }
}
