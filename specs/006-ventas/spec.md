# Spec 006 · Ventas

**Módulo:** Ventas · **Sprint:** 02 · **Estado:** implementado y probado

## Trazabilidad

| Historia | Requisito | Qué cubre esta spec |
|---|---|---|
| HU06 | RF09 | Buscar productos disponibles en la sucursal y armar el carrito de venta. |
| HU06 | RF10 | Confirmar la venta, registrar el cobro y descontar las existencias en una operación atómica. |
| HU10 | RF15 | Anular una venta completa con motivo, devolviendo el cobro y decidiendo el destino de los productos. |
| HU13 | RF18 | Impedir la venta de unidades vencidas. |

La sesión de caja en la que se cobra cada venta se especifica en [005-caja](../005-caja/spec.md).

## Conceptos

- **Carrito:** productos y cantidades que el cajero prepara antes de confirmar. Vive en la interfaz; el servidor solo recibe la venta confirmada.
- **Venta:** registro confirmado con sus líneas, su total y sus pagos. Tiene un número correlativo visible.
- **Línea:** producto, cantidad y precio unitario **tomado del catálogo al confirmar**, nunca enviado por la interfaz.
- **Pago:** importe recibido por un método (efectivo, tarjeta, Yape, Plin, transferencia). Una venta puede combinar métodos.
- **Vuelto:** efectivo devuelto al cliente cuando paga en efectivo más que lo que falta cubrir.
- **Clave de idempotencia:** identificador único que la interfaz genera por cada intento de confirmación; si la misma confirmación llega dos veces, se registra una sola venta.

## Permisos

| Permiso | Permite |
|---|---|
| `ventas.registrar` | Confirmar ventas en su sesión de caja y consultar las ventas de sus sucursales. |
| `ventas.anular` | Anular ventas de sus sucursales. |

El administrador tiene todos los permisos.

## Historias y criterios de aceptación

### HU06 · Vender

**CA-06.10 Productos para vender**
- **Dado** un cajero con sesión abierta en la sucursal Centro
- **Cuando** busca "torta" por nombre, categoría o código de barras
- **Entonces** ve los productos activos con foto, precio y unidades disponibles en la tienda de Centro (sin contar vencidas).

**CA-06.11 Confirmar venta**
- **Dado** 5 tortas disponibles a S/ 45.00 y una sesión abierta
- **Cuando** el cajero confirma 2 tortas pagadas con S/ 100.00 en efectivo
- **Entonces** se registra la venta N.º correlativo con total S/ 90.00, pago en efectivo S/ 100.00 y vuelto S/ 10.00; quedan 3 tortas y un movimiento `VENTA` por lote afectado.

**CA-06.12 Descuento por FEFO sin vencidos**
- **Dado** un lote vencido de 4 unidades y dos lotes vigentes (vencen 01/12 y 03/12)
- **Cuando** se vende 3
- **Entonces** el lote vencido no se toca y se descuenta primero del lote que vence el 01/12.

**CA-06.13 Stock insuficiente**
- **Dado** 2 unidades disponibles
- **Cuando** se intenta vender 3
- **Entonces** se rechaza con `422 STOCK_INSUFICIENTE` indicando el producto, y no se guarda nada: ni venta, ni pagos, ni movimientos.

**CA-06.14 Pago incompleto**
- **Dado** una venta de S/ 90.00
- **Cuando** los pagos suman S/ 80.00
- **Entonces** se rechaza con `422 PAGO_INSUFICIENTE`.

**CA-06.15 Pago mixto**
- **Dado** una venta de S/ 90.00
- **Cuando** se paga S/ 50.00 con Yape y S/ 50.00 en efectivo
- **Entonces** se registra con vuelto S/ 10.00. Solo el efectivo puede exceder el total; si un pago no efectivo lo excede, se rechaza con `422 PAGO_EXCEDIDO`.

**CA-06.16 Sin sesión de caja**
- **Dado** un cajero sin sesión abierta
- **Cuando** intenta confirmar una venta
- **Entonces** se rechaza con `409 SESION_NO_ABIERTA`.

**CA-06.17 Reintento de la misma venta**
- **Dado** una venta confirmada con la clave de idempotencia `K1`
- **Cuando** la misma confirmación llega otra vez con `K1` (por ejemplo, tras un corte de red)
- **Entonces** responde la venta original y no se registra otra venta, otro cobro ni otro descuento.

**CA-06.18 Consultar ventas**
- **Dado** ventas en varias sucursales
- **Cuando** se consultan por fecha, sucursal, cajero o estado
- **Entonces** se listan paginadas, de la más reciente a la más antigua, con número, hora, cajero, total, métodos de pago y estado.

**CA-06.19 Detalle de venta**
- **Dado** una venta registrada
- **Cuando** se consulta su detalle
- **Entonces** se ven sus líneas, pagos, vuelto, cajero, caja y, si fue anulada, quién, cuándo y por qué.

### HU10 · Anular ventas

**CA-10.1 Anular con reingreso**
- **Dado** una venta de 2 tortas pagada en efectivo y un usuario con `ventas.anular` y sesión abierta
- **Cuando** la anula con motivo "Cliente desistió" y destino **reingreso**
- **Entonces** la venta queda `ANULADA`, las 2 tortas vuelven a sus lotes originales con un movimiento `ANULACION_VENTA`, y se registra una devolución de efectivo por el total en la sesión de quien anula.

**CA-10.2 Anular con merma**
- **Dado** una venta de una torta que se dañó
- **Cuando** se anula con destino **merma**
- **Entonces** la venta queda `ANULADA`, se devuelve el cobro y el stock no aumenta (el producto se da por perdido y queda trazado).

**CA-10.3 Anular dos veces**
- **Dado** una venta ya anulada
- **Cuando** se intenta anular otra vez
- **Entonces** se rechaza con `409 VENTA_YA_ANULADA`.

**CA-10.4 Sin permiso**
- **Dado** un empleado sin `ventas.anular`
- **Cuando** intenta anular
- **Entonces** se rechaza con `403 SIN_PERMISO`.

## Reglas del negocio

| ID | Regla |
|---|---|
| R1 | Cantidades enteras mayores a 0; un producto aparece una sola vez por venta. |
| R2 | El precio unitario se toma del catálogo al confirmar; la interfaz no lo envía. |
| R3 | Solo se venden productos activos y unidades no vencidas de la tienda de la sucursal de la caja. |
| R4 | Salida por FEFO: primero el lote vigente que vence antes; los lotes sin fecha, al final. |
| R5 | Venta, líneas, pagos, descuento de lotes y movimientos se guardan en **una sola transacción**: o todo o nada. |
| R6 | Los lotes afectados se bloquean (`FOR UPDATE`) antes de descontar; ninguna venta deja stock negativo. |
| R7 | La clave de idempotencia es única por negocio; repetirla devuelve la venta original. |
| R8 | Suma de pagos ≥ total; el exceso solo puede venir del efectivo y se registra como vuelto. |
| R9 | La anulación es completa (no hay anulación parcial), exige motivo (3–120) y no borra la venta. |
| R10 | La devolución del cobro se registra en la sesión abierta de quien anula, por el método original; si fue en efectivo, reduce el efectivo esperado. |

## Casos borde

- Dos cajeros de sucursales distintas venden el último producto de **su** tienda a la vez → cada venta afecta solo a su sucursal; ambas se confirman (EQ-06).
- Dos cajeros de la **misma** tienda venden la última unidad a la vez → una se confirma y la otra recibe `STOCK_INSUFICIENTE`.
- Producto de otro negocio en el carrito → `404 PRODUCTO_NO_ENCONTRADO`.
- Producto desactivado entre el carrito y la confirmación → `422 PRODUCTO_INACTIVO`.
- La anulación de una venta pagada con Yape registra la devolución por Yape; no afecta el efectivo esperado.
