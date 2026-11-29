# Plan 007 · Reportes

## Resumen técnico

Módulo en `backend/src/modules/reportes/`. Es un módulo de **solo lectura**: consulta con SQL agregado las tablas de Ventas, Caja e Inventario y nunca escribe en ellas (R4). Así los reportes no cargan los casos de uso transaccionales ni obligan a cada módulo a exponer consultas analíticas.

## Capas y archivos

```text
reportes/
├── dominio/
│   └── periodo.ts                 Validación del periodo y días del rango (R1, R2)
├── aplicacion/
│   ├── puertos.ts                 ConsultasReportes
│   ├── consultar-reporte.ts       Arma el resumen (ticket promedio, días sin ventas)
│   └── exportar-excel.ts          Puerto GeneradorExcel
├── infraestructura/
│   ├── reportes-prisma.ts         SQL agregado por día, método, producto y mermas
│   └── excel-exceljs.ts           Libro .xlsx con ExcelJS
├── presentacion/
│   ├── reportes.routes.ts
│   └── reportes.schemas.ts
└── index.ts
```

## Endpoints

| Método | Ruta | Permiso | RF |
|---|---|---|---|
| GET | `/api/v1/reportes/resumen` | administrador | RF13 |
| GET | `/api/v1/reportes/excel` | administrador | RF13 |

Contrato completo: [contracts/openapi.yaml](contracts/openapi.yaml).

## Decisiones

| Decisión | Motivo |
|---|---|
| Módulo de solo lectura con SQL agregado. | Una consulta con `GROUP BY` resume miles de ventas en milisegundos; recorrerlas en código sería lento (AC01). |
| Excel detrás de un puerto (`GeneradorExcel`). | El caso de uso no depende de ExcelJS; se podría cambiar a CSV o PDF sin tocarlo (DIP). |
| Días sin ventas completados en el dominio. | El gráfico muestra el periodo completo sin huecos. |
| Solo administrador. | HU08 es del administrador de cadena; los reportes muestran dinero de todas las sucursales. |

## Pruebas

| Tipo | Qué verifica |
|---|---|
| Unitaria | Validación del periodo y días del rango. |
| API | CA-08.1 a CA-08.8 con ventas, anulaciones y mermas reales, y aislamiento entre negocios. |
