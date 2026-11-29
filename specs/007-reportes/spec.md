# Spec 007 · Reportes

**Módulo:** Reportes · **Sprint:** 02 · **Estado:** implementado y probado

## Trazabilidad

| Historia | Requisito | Qué cubre esta spec |
|---|---|---|
| HU08 | RF13 | Reportes de ventas, cobros, mermas y existencias por periodo y sucursal, y exportación a Excel. |

Los traslados (RF07) aún no existen; el reporte los incluirá cuando se implementen.

## Conceptos

- **Periodo:** rango de fechas de Lima, ambas inclusive. Máximo 366 días.
- **Ventas netas:** ventas confirmadas; las anuladas se informan aparte y no suman.
- **Ticket promedio:** ventas netas ÷ cantidad de ventas confirmadas.
- **Cobrado neto por método:** cobros − devoluciones de cada método de pago, menos el vuelto en efectivo.

## Permisos

Solo el **administrador** del negocio consulta y exporta reportes (HU08). El empleado no tiene acceso.

## Historias y criterios de aceptación

### HU08 · Consultar reportes

**CA-08.1 Resumen de ventas**
- **Dado** tres ventas confirmadas por S/ 90, S/ 45 y S/ 15 y una anulada por S/ 20 en el periodo
- **Cuando** el administrador consulta el reporte
- **Entonces** ve ventas netas S/ 150.00, 3 ventas, ticket promedio S/ 50.00 y 1 anulada por S/ 20.00.

**CA-08.2 Por día**
- **Dado** ventas en dos días distintos del periodo
- **Cuando** consulta el reporte
- **Entonces** ve el total y la cantidad de ventas de cada día, en hora de Lima, incluidos los días sin ventas en 0.

**CA-08.3 Por método de pago**
- **Dado** una venta pagada con S/ 100 en efectivo (vuelto S/ 10) y otra con S/ 45 por Yape
- **Cuando** consulta el reporte
- **Entonces** ve efectivo S/ 90.00 y Yape S/ 45.00.

**CA-08.4 Productos más vendidos**
- **Dado** ventas de varios productos
- **Cuando** consulta el reporte
- **Entonces** ve los 10 productos con más unidades vendidas, con unidades e importe.

**CA-08.5 Mermas**
- **Dado** mermas y bajas por vencimiento en el periodo
- **Cuando** consulta el reporte
- **Entonces** ve las unidades perdidas por producto y el total.

**CA-08.6 Por sucursal**
- **Dado** ventas en Centro y en Norte
- **Cuando** filtra por Centro
- **Entonces** solo se consideran las ventas, cobros y mermas de Centro.

**CA-08.7 Exportar a Excel**
- **Dado** un periodo con ventas
- **Cuando** el administrador exporta el reporte
- **Entonces** descarga un archivo `.xlsx` con las hojas Resumen, Ventas, Productos y Mermas.

**CA-08.8 Sin permiso**
- **Dado** un empleado
- **Cuando** intenta consultar o exportar un reporte
- **Entonces** se rechaza con `403 SIN_PERMISO`.

## Reglas del negocio

| ID | Regla |
|---|---|
| R1 | `desde` ≤ `hasta` y el periodo no supera 366 días (`422 PERIODO_INVALIDO`). |
| R2 | Las fechas se interpretan en hora de Lima. |
| R3 | Solo se leen datos del negocio de la sesión (AC04). |
| R4 | Reportes solo lee: no modifica datos de ningún módulo. |
