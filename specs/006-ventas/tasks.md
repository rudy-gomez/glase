# Tareas 006 · Ventas

Leyenda: **[x]** terminada · **[ ]** pendiente · cada tarea indica su RF y su criterio.

## Fase 1 · Base

- [x] **T601** Modelos `Venta`, `LineaVenta`, `PagoVenta` y `ContadorVenta`; tipos de movimiento `VENTA` y `ANULACION_VENTA`. *(RF10)*
- [x] **T602** Permisos `ventas.registrar` y `ventas.anular` en Acceso. *(RF10, RF15)*

## Fase 2 · Dominio

- [x] **T603** Validación de líneas (cantidades, productos repetidos). *(R1)*
- [x] **T604** Total, pagos suficientes, pagos excedidos y vuelto. *(R8 · CA-06.14, CA-06.15)*
- [x] **T605** Pruebas unitarias del dominio.

## Fase 3 · Casos de uso

- [x] **T606** Inventario expone la salida y el reingreso por venta en el contexto transaccional. *(R4, R6)*
- [x] **T607** `ConfirmarVenta` atómica con idempotencia. *(CA-06.11 a CA-06.17)*
- [x] **T608** `AnularVenta` con reingreso o merma y devolución del cobro. *(CA-10.1 a CA-10.4)*
- [x] **T609** Consultas: productos para vender, listado y detalle. *(CA-06.10, CA-06.18, CA-06.19)*

## Fase 4 · API

- [x] **T610** Contrato OpenAPI del módulo.
- [x] **T611** Rutas, esquemas Zod, cabecera `Idempotency-Key` y permisos.
- [x] **T612** Pruebas de API, aislamiento, concurrencia, idempotencia y atomicidad (EQ-06).

## Fase 5 · Interfaz

- [x] **T613** Pantalla Vender: búsqueda y escaneo, carrito, cobro con pago mixto y vuelto.
- [x] **T614** Historial de ventas con detalle y anulación.
