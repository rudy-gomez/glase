# Plan 006 · Ventas

## Resumen técnico

Módulo en `backend/src/modules/ventas/`. Confirmar una venta toca tres módulos **en una sola transacción**: Ventas (venta, líneas y pagos), Inventario (lotes y movimientos) y Caja (cobros y vuelto). Cada módulo aporta su **contexto transaccional** por su contrato público; la Unidad de Trabajo de Ventas los une sobre la misma conexión. Si cualquier paso falla, PostgreSQL deshace todo (R5, AC06).

## Capas y archivos

```text
ventas/
├── dominio/
│   ├── venta.ts                   Líneas, total, reparto de pagos y vuelto (R1, R8)
│   └── errores.ts
├── aplicacion/
│   ├── puertos.ts                 VentaRepository, ContextoVenta, CatalogoVenta
│   ├── confirmar-venta.ts         Venta atómica con idempotencia
│   ├── anular-venta.ts            Reingreso o merma y devolución del cobro
│   └── consultar-ventas.ts        Productos para vender, listado y detalle
├── infraestructura/
│   └── ventas-prisma.ts           Correlativo por negocio y consultas
├── presentacion/
│   ├── ventas.routes.ts
│   └── ventas.schemas.ts
└── index.ts
```

## Endpoints

| Método | Ruta | Permiso | RF |
|---|---|---|---|
| GET | `/api/v1/ventas/productos` | `ventas.registrar` | RF09 |
| POST | `/api/v1/ventas` (cabecera `Idempotency-Key`) | `ventas.registrar` | RF10 |
| GET | `/api/v1/ventas` | `ventas.registrar` | RF10 |
| GET | `/api/v1/ventas/{id}` | `ventas.registrar` | RF10, RF15 |
| POST | `/api/v1/ventas/{id}/anulacion` | `ventas.anular` | RF15 |

Contrato completo: [contracts/openapi.yaml](contracts/openapi.yaml).

## Flujo de una venta

```text
Ruta ─▶ Zod ─▶ ConfirmarVenta
                 ├─ ¿ya existe la clave de idempotencia? → devuelve la venta original (200)
                 ├─ precios desde Catálogo; total, pagos y vuelto (dominio puro)
                 └─ uow.ejecutar(tx)
                      ├─ tx.caja.bloquearSesionAbierta(usuario)        SELECT … FOR UPDATE
                      ├─ por cada línea: tx.stock.salidaPorVenta(…)    lotes FOR UPDATE + FEFO
                      ├─ tx.ventas.siguienteNumero(negocio)            correlativo atómico
                      ├─ tx.ventas.crear(venta, líneas, pagos)
                      └─ tx.caja.registrar(cobros y vuelto)
```

El correlativo se pide **al final** de la transacción para retener el menor tiempo posible el bloqueo de su fila.

## Decisiones

| Decisión | Motivo |
|---|---|
| El precio se lee del catálogo en el servidor. | La interfaz no puede alterar el total (R2, seguridad). |
| Clave de idempotencia única `(negocioId, claveIdempotencia)`. | Un reintento por corte de red no duplica la venta (R7, AC06); si dos reintentos llegan juntos, la base rechaza el segundo y se devuelve el primero. |
| Los movimientos de stock de la venta usan `operacionId = venta.id`. | La anulación encuentra exactamente qué lotes se descontaron para devolverlos (CA-10.1, AC07). |
| Correlativo por negocio con `INSERT … ON CONFLICT … RETURNING`. | Números consecutivos por negocio sin carreras. |
| Las líneas guardan nombre y precio del momento. | Si el producto cambia de precio, la venta histórica no cambia. |
| Ventas no escribe en tablas de Inventario ni de Caja. | Descuenta stock y registra cobros por sus contratos públicos (constitución, principio I). Las consultas de solo lectura unen nombres para mostrar (sucursal, cajero, caja), igual que el historial de Inventario. |

## Pruebas

| Tipo | Qué verifica |
|---|---|
| Unitaria | Total, validación de líneas, reparto de pagos, vuelto y pagos excedidos. |
| API | CA-06.10 a CA-10.4 y aislamiento entre negocios. |
| Concurrencia (EQ-06) | Dos ventas simultáneas de la última unidad en la misma tienda: una se confirma y la otra recibe `STOCK_INSUFICIENTE`; en tiendas distintas, ambas se confirman. |
| Idempotencia (EQ-06) | El mismo `Idempotency-Key` enviado dos veces, incluso a la vez, produce una sola venta, un descuento y un cobro. |
| Atomicidad | Si una línea no tiene stock, no queda ninguna venta, pago, movimiento ni cobro. |
