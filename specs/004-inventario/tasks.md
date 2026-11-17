# Tareas 004 · Inventario

Leyenda: **[x]** terminada · **[ ]** pendiente · cada tarea indica su RF y su criterio.

## Fase 1 · Base

- [x] **T301** Modelos `Lote` y `Movimiento`, con `CHECK (cantidad >= 0)`. *(RF06, R2)*
- [x] **T302** Unidad de Trabajo con Prisma en `shared/transacciones`. *(R5)*

## Fase 2 · Dominio

- [x] **T303** Reparto FEFO entre lotes. *(R3 · CA-04.5, CA-04.6)*
- [x] **T304** Estado del lote: vigente, por vencer o vencido. *(R7 · CA-13.1, CA-13.2)*
- [x] **T305** Estado de existencia: normal, bajo mínimo o agotado. *(CA-04.2)*
- [x] **T306** Pruebas unitarias del dominio.

## Fase 3 · Casos de uso

- [x] **T307** `RegistrarIngreso` con vencimiento obligatorio para perecibles. *(CA-04.3, CA-04.4)*
- [x] **T308** `RegistrarSalida` (merma) con bloqueo y FEFO. *(CA-04.5, CA-04.6)*
- [x] **T309** `RegistrarAjuste` positivo o negativo. *(CA-04.7)*
- [x] **T310** `DarBajaLote` para vencidos. *(CA-13.3)*
- [x] **T311** Consultas: resumen, existencias, lotes y movimientos. *(CA-04.1, CA-13.1, CA-12.1)*

## Fase 4 · API

- [x] **T312** Contrato OpenAPI del módulo.
- [x] **T313** Rutas, esquemas Zod y permisos por sucursal.
- [x] **T314** Pruebas de API, aislamiento y concurrencia.

## Fase 5 · Interfaz

- [x] **T315** Panel de inicio con alertas (bajo mínimo, por vencer, vencidos).
- [x] **T316** Existencias en escritorio (tabla) y celular (tarjetas con estado).
- [x] **T317** Registro de ingreso, merma y ajuste en hoja inferior o panel, con escaneo.
- [x] **T318** Historial de movimientos paginado.

## Fase 6 · Panel de control

- [x] **T319** Tendencia diaria de ingresos, mermas, ajustes y bajas. *(RF06)*
- [x] **T320** Historial con filtros por tipo, fechas, responsable y producto. *(CA-12.1)*
- [x] **T321** Orden de existencias por nombre, disponible o vencimiento.
