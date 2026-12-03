# Spec 005 · Caja

**Módulo:** Caja · **Sprint:** 02 · **Estado:** implementado y probado

## Trazabilidad

| Historia | Requisito | Qué cubre esta spec |
|---|---|---|
| HU06 | RF08 | Abrir una sesión de caja vinculada al empleado y la sucursal, con fondo inicial; la sesión es su turno de atención. |
| HU06 | RF11 | Cerrar la sesión con efectivo contado y diferencia frente a lo esperado. |
| HU07 | RF12 | Registrar retiros y entregas de efectivo con importe, responsable y receptor. |

Las ventas que se cobran en la sesión se especifican en [006-ventas](../006-ventas/spec.md).

## Conceptos

- **Caja:** punto de cobro de una sucursal (por ejemplo, "Caja 1"). La registra el administrador.
- **Sesión de caja:** periodo en que un responsable atiende una caja, desde la apertura hasta el cierre.
- **Fondo inicial:** efectivo con el que se abre la sesión para dar vuelto.
- **Movimiento de efectivo:** entrada o salida de efectivo que no es una venta: retiro, entrega o devolución.
- **Efectivo esperado:** fondo inicial + cobros en efectivo − vuelto entregado − retiros − devoluciones en efectivo.
- **Diferencia:** efectivo contado − efectivo esperado. Positiva es sobrante; negativa, faltante.

## Permisos

| Permiso | Permite |
|---|---|
| `caja.operar` | Abrir y cerrar su propia sesión de caja y consultar su resumen. |
| `caja.retirar` | Registrar retiros y entregas de efectivo en una sesión abierta. |

El administrador tiene todos los permisos.

## Historias y criterios de aceptación

### HU06 · Operar caja

**CA-06.1 Registrar caja**
- **Dado** un administrador
- **Cuando** registra la "Caja 1" en la sucursal Centro
- **Entonces** la caja queda disponible para abrir sesiones; un nombre repetido en la misma sucursal se rechaza con `409 CAJA_DUPLICADA`.

**CA-06.2 Abrir sesión**
- **Dado** un empleado con permiso `caja.operar`, asignado a la sucursal Centro
- **Cuando** abre la "Caja 1" con un fondo inicial de S/ 100.00
- **Entonces** se crea una sesión abierta con su nombre, la hora de apertura y el fondo inicial.

**CA-06.3 Caja ocupada**
- **Dado** la "Caja 1" con una sesión abierta
- **Cuando** otro usuario intenta abrirla
- **Entonces** se rechaza con `409 CAJA_OCUPADA`.

**CA-06.4 Una sesión por persona**
- **Dado** un usuario con una sesión abierta
- **Cuando** intenta abrir otra caja
- **Entonces** se rechaza con `409 SESION_YA_ABIERTA`.

**CA-06.5 Quién está atendiendo**
- **Dado** la "Caja 1" abierta por Luis a las 07:00
- **Cuando** otra persona de la sucursal consulta las cajas
- **Entonces** ve que la caja está ocupada por Luis desde las 07:00 y no puede abrirla. No hace falta programar turnos: la sesión de caja registra quién atendió y de qué hora a qué hora.

**CA-06.6 Sesión actual**
- **Dado** un usuario con una sesión abierta
- **Cuando** consulta su caja
- **Entonces** ve el fondo inicial, los cobros por método de pago, los retiros, las devoluciones y el efectivo esperado.

**CA-06.7 Cerrar sesión**
- **Dado** una sesión con fondo de S/ 100.00, cobros en efectivo por S/ 250.00 y un retiro de S/ 200.00
- **Cuando** el responsable la cierra contando S/ 148.00
- **Entonces** la sesión queda cerrada con hora de cierre, efectivo esperado S/ 150.00 y diferencia −S/ 2.00.

**CA-06.8 Cierre por otra persona**
- **Dado** una sesión abierta de un empleado
- **Cuando** otro empleado intenta cerrarla
- **Entonces** se rechaza con `403 SIN_PERMISO`. El administrador sí puede cerrarla (cambio de responsable).

**CA-06.9 Historial de sesiones**
- **Dado** sesiones cerradas en varias sucursales
- **Cuando** el administrador consulta por sucursal y fechas
- **Entonces** se listan paginadas con responsable, apertura, cierre, esperado, contado y diferencia.

### HU07 · Controlar el efectivo

**CA-07.1 Registrar retiro**
- **Dado** una sesión abierta y un usuario con permiso `caja.retirar`
- **Cuando** registra un retiro de S/ 200.00 entregado a "María Quispe" con motivo "Depósito al banco"
- **Entonces** se guarda el movimiento con importe, responsable, receptor, motivo y hora, y el efectivo esperado baja en S/ 200.00.

**CA-07.2 Retiro mayor al efectivo**
- **Dado** un efectivo esperado de S/ 120.00
- **Cuando** se intenta retirar S/ 150.00
- **Entonces** se rechaza con `422 EFECTIVO_INSUFICIENTE`.

**CA-07.3 Sin sesión abierta**
- **Dado** una caja sin sesión abierta
- **Cuando** se intenta registrar un retiro
- **Entonces** se rechaza con `409 SESION_NO_ABIERTA`.

## Reglas del negocio

| ID | Regla |
|---|---|
| R1 | Importes con dos decimales, mayores a 0; el fondo inicial puede ser 0. |
| R2 | Una caja tiene como máximo una sesión abierta; un usuario, como máximo una. |
| R3 | Un empleado solo abre cajas de sus sucursales; su sesión de caja es su turno (quién atiende y de qué hora a qué hora). |
| R4 | Retiros y entregas exigen receptor (3–80 caracteres) y motivo (3–120). |
| R5 | Una sesión cerrada no admite ventas, retiros ni devoluciones. |
| R6 | Los movimientos de efectivo y las sesiones cerradas no se editan ni se eliminan. |
| R7 | La diferencia se calcula al cerrar y queda guardada; no se recalcula después. |

## Casos borde

- Dos aperturas simultáneas de la misma caja → la base de datos permite una sola sesión abierta por caja; la segunda recibe `CAJA_OCUPADA`.
- Caja de otro negocio o de una sucursal no asignada → `404 CAJA_NO_ENCONTRADA`.
- Sucursal inactiva → no admite nuevas sesiones (`422 SUCURSAL_INACTIVA`).
