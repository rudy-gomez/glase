# Spec 004 · Inventario

**Módulo:** Inventario · **Sprint:** 01 · **Estado:** implementado y probado

## Trazabilidad

| Historia | Requisito | Qué cubre esta spec |
|---|---|---|
| HU03, HU04 | RF05 | Consultar existencias por ubicación e identificar productos bajo el mínimo. |
| HU04 | RF06 | Registrar ingresos, mermas y ajustes con cantidad, responsable y motivo. |
| HU13 | RF18 | Lotes con vencimiento, próximos a vencer y baja de vencidos. |

Traslados (RF07) y fraccionamiento de tortas (RF14) quedan para el sprint 02.

## Conceptos

- **Ubicación:** tienda de una sucursal o almacén del negocio (spec 001).
- **Lote:** cantidad de un producto que ingresó junta, con fecha de vencimiento si es perecible.
- **Existencia:** suma de los lotes de un producto en una ubicación.
- **Disponible para venta:** existencia sin contar lotes vencidos.
- **Movimiento:** registro inmutable de cada cambio de stock.

## Historias y criterios de aceptación

### HU04 · Controlar inventario

**CA-04.1 Consultar existencias**
- **Dado** un usuario con permiso `inventario.consultar` en la sucursal
- **Cuando** consulta una ubicación
- **Entonces** ve cada producto con su existencia, disponible, vencido y estado (normal, bajo mínimo o agotado).

**CA-04.2 Bajo el mínimo**
- **Dado** un producto con `stockMinimo = 5` y 3 unidades disponibles
- **Cuando** se filtra por “bajo mínimo”
- **Entonces** aparece en la lista.

**CA-04.3 Registrar ingreso**
- **Dado** un usuario con permiso `inventario.ingresar`
- **Cuando** registra 10 tortas con vencimiento el 02/11
- **Entonces** se crea un lote de 10 unidades y un movimiento `INGRESO` con su nombre, fecha y motivo.

**CA-04.4 Perecible sin vencimiento**
- **Dado** un producto perecible
- **Cuando** se registra un ingreso sin fecha de vencimiento
- **Entonces** se rechaza con `422 VENCIMIENTO_REQUERIDO`.

**CA-04.5 Registrar merma**
- **Dado** 8 unidades en dos lotes (vence 01/11 y 03/11)
- **Cuando** se registra una merma de 5 con motivo “Caída en vitrina”
- **Entonces** se descuenta primero del lote que vence antes (FEFO) y queda un movimiento `MERMA` por lote afectado.

**CA-04.6 Stock insuficiente**
- **Dado** 3 unidades disponibles
- **Cuando** se intenta una merma de 5
- **Entonces** se rechaza con `422 STOCK_INSUFICIENTE` y no cambia nada.

**CA-04.7 Ajuste por conteo**
- **Dado** un usuario con permiso `inventario.ajustar`
- **Cuando** cuenta 12 unidades y el sistema indica 10
- **Entonces** registra un ajuste de +2 con motivo obligatorio; un ajuste negativo descuenta por FEFO.

### HU13 · Controlar vencimientos

**CA-13.1 Próximos a vencer**
- **Dado** lotes que vencen hoy, mañana y en 10 días
- **Cuando** se consultan los próximos 3 días
- **Entonces** se muestran los dos primeros, ordenados por fecha.

**CA-13.2 Vencidos fuera de venta**
- **Dado** un lote con fecha anterior a hoy
- **Cuando** se consulta la existencia
- **Entonces** su cantidad aparece como **vencida** y no cuenta como disponible.

**CA-13.3 Baja de vencidos**
- **Dado** un lote vencido
- **Cuando** se registra su baja con permiso `inventario.merma`
- **Entonces** el lote queda en 0 y se registra un movimiento `BAJA_VENCIMIENTO`.

### HU12 (parcial) · Historial de movimientos

**CA-12.1 Historial**
- **Dado** movimientos registrados
- **Cuando** se consulta por ubicación, tipo o producto
- **Entonces** se listan paginados, del más reciente al más antiguo, con responsable y motivo.

## Reglas del negocio

| ID | Regla |
|---|---|
| R1 | Cantidades enteras mayores a 0 (el ajuste puede ser negativo, nunca 0). |
| R2 | Ninguna operación deja un lote con cantidad negativa. |
| R3 | Salidas por FEFO: primero el lote que vence antes; los lotes sin fecha, al final. |
| R4 | Merma, ajuste y baja exigen motivo (3–120 caracteres). |
| R5 | Cada cambio de stock y su movimiento se guardan en una sola transacción. |
| R6 | Los movimientos no se editan ni se eliminan. |
| R7 | Un lote vence al terminar el día de su fecha de vencimiento (hora de Lima). |

## Casos borde

- Dos mermas simultáneas sobre el mismo lote → los lotes se bloquean (`FOR UPDATE`) y la segunda ve el saldo actualizado.
- Producto inactivo → no admite ingresos (`422 PRODUCTO_INACTIVO`).
- Ubicación de una sucursal no asignada al empleado → `404 UBICACION_NO_ENCONTRADA`.
