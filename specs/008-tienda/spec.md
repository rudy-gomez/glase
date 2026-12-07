# Spec 008 · Tienda virtual y pedidos en mesa

**Módulo:** Tienda · **Estado:** implementado y probado · **Rama:** `feature/tienda-mesas`

Módulo adicional (de pago): el superadministrador lo incluye en un plan o lo activa a un negocio.

## Qué resuelve

- Cada negocio tiene su **tienda virtual**: un sitio propio con su portada, favoritos, carta, modelos 3D y datos de visita, en `glase.app/<enlace>/`. La carta para pedir vive en `glase.app/<enlace>/carta/`.
- Cada mesa tiene un **QR fijo**. Quien lo escanea recibe **15 minutos** para pedir desde su celular.
- El pedido **no es una venta**: llega a la pantalla **Pedidos**, donde se acepta, se prepara y se marca listo. Cada mesa junta su cuenta, que se cobra con **una sola venta**. Vender queda para las ventas rápidas del mostrador.

## Conceptos

- **Tienda:** datos públicos del negocio: enlace, descripción, color, logo, portada, horario, dirección, WhatsApp e Instagram.
- **Sitio:** lo que cada tienda personaliza: estilo (clásico, moderno o artesanal), frase de la portada, producto estrella, favoritos (hasta 8) y qué secciones muestra.
- **Enlace:** parte de la dirección (`dulce-ayacucho`). Es único entre todos los negocios. No puede usar palabras reservadas del sistema (`api`, `vender`, `caja`, …).
- **Mesa:** pertenece a una sucursal y tiene un código fijo que va impreso en su QR.
- **Pase:** permiso de 15 minutos para pedir. Se entrega al escanear el QR y se guarda en una cookie `httpOnly`. La base de datos solo guarda su huella SHA-256.
- **Pedido:** productos que pide una mesa. Estados: `PENDIENTE` → `EN_PREPARACION` → `LISTO` → `COBRADO`, o `DESCARTADO`. Si nadie lo acepta, se ve como `VENCIDO` a los 15 minutos; uno aceptado ya no vence.
- **Cuenta de la mesa:** pedidos `EN_PREPARACION` y `LISTO` de una mesa, aún sin cobrar.

## Reglas

| Regla | Detalle |
|---|---|
| Módulo habilitado | Sin el módulo, la carta no se ve, el QR no da pase y la configuración responde `403 MODULO_NO_HABILITADO`. |
| Carta visible | Solo con el módulo habilitado, la tienda publicada y el negocio activo. |
| Solo mirar sin QR | Quien abre la carta desde el historial o un enlace compartido no tiene pase y no puede pedir. |
| Caja abierta | Se aceptan pedidos solo si hay una sesión de caja abierta en la sucursal de la mesa (`422 ATENCION_CERRADA`). |
| Stock | Solo se piden productos con stock no vencido en la sucursal. El pedido no descuenta stock: lo descuenta la venta. |
| Un pedido por pase | Mientras haya uno pendiente, el mismo pase no envía otro (`409 PEDIDO_EN_CURSO`). |
| Tope por mesa | Máximo 3 pedidos pendientes por mesa (`409 MESA_CON_PEDIDOS`). |
| Cambiar una vez | Aceptar, marcar listo o descartar es condicional: si dos personas lo hacen a la vez, solo una lo logra (`409 PEDIDO_CERRADO`). Un pedido vencido no se acepta. |
| Cobrar la cuenta | Quien cobra necesita su caja abierta (`409 SESION_NO_ABIERTA`) en la sucursal de la mesa (`409 CAJA_DE_OTRA_SUCURSAL`). Toda la cuenta se cobra en una venta; si la venta falla, los pedidos vuelven a la cuenta. La clave `Idempotency-Key` evita cobrar dos veces. |
| Aislamiento | Cada negocio solo ve sus mesas y pedidos; un empleado, solo los de sus sucursales. |
| Modelo 3D | Archivo `.glb` (glTF 2.0) de hasta 15 MB; se valida su cabecera. |

## Criterios de aceptación

**CA-T1 Configurar la tienda**
- **Dado** un administrador con el módulo habilitado
- **Cuando** guarda su enlace, color y datos, y la publica
- **Entonces** la carta se ve en `/<enlace>/`. Un enlace en uso responde `409 ENLACE_EN_USO`; uno reservado o mal formado, `422 ENLACE_INVALIDO`.

**CA-T7 Personalizar el sitio**
- **Dado** un administrador en Mi tienda
- **Cuando** elige el estilo, la frase, el producto estrella, sus favoritos y las secciones, y guarda
- **Entonces** su sitio usa esas letras, colores y productos. Lo que no elija toma un valor por defecto. Guardar sin enviar `sitio` conserva lo guardado; un estilo desconocido responde `400`.

**CA-T2 Mesas y QR**
- **Dado** un administrador
- **Cuando** crea "Mesa 1" en la sucursal Centro
- **Entonces** la mesa recibe un código fijo y puede imprimir su QR. "Nuevo código" invalida el QR anterior. Una mesa inactiva muestra la carta sin pase.

**CA-T3 Escanear y pedir**
- **Dado** un cliente que escanea el QR de la Mesa 1 con la caja abierta
- **Cuando** elige productos y envía el pedido
- **Entonces** ve una cuenta regresiva de 15 minutos y el estado de su pedido. No se crea ninguna venta ni se mueve el stock.

**CA-T4 Preparar y cobrar por mesa**
- **Dado** un usuario con permiso `ventas.registrar` y su caja abierta en la sucursal de la mesa
- **Cuando** llega un pedido
- **Entonces** suena un aviso y el pedido aparece en Nuevos (Vender muestra un enlace a Pedidos). Al aceptarlo pasa a En preparación y luego a Listos. La cuenta de la mesa suma sus pedidos y se cobra con una sola venta, que descuenta el stock; los pedidos quedan `COBRADO` con el número de venta. El cliente ve cada paso en su carta.

**CA-T5 Habilitar el módulo**
- **Dado** el superadministrador
- **Cuando** marca "Incluye tienda virtual" en un plan, o activa el módulo en un negocio
- **Entonces** los negocios nuevos de ese plan lo traen, y al cambiar de plan se aplica el valor del plan nuevo.

**CA-T6 Modelo 3D**
- **Dado** un producto con modelo `.glb`
- **Cuando** el cliente lo abre en la carta
- **Entonces** lo gira en 3D. En el celular puede verlo sobre su mesa con realidad aumentada (Scene Viewer en Android, Quick Look en iPhone).

## Pruebas

- `backend/tests/api/tienda.test.ts`: 25 pruebas de API que cubren todas las reglas de esta tabla, incluido el cobro por mesa (venta única, vuelta de los pedidos si la venta falla, caja de otra sucursal).
- `backend/tests/unit/tienda.test.ts`: 8 pruebas de dominio (enlace, pedido, código, modelo 3D, personalización del sitio).
