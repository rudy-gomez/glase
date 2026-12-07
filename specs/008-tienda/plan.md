# Plan 008 · Tienda virtual y pedidos en mesa

## Estructura

Módulo `backend/src/modules/tienda/` con las mismas capas que el resto:

| Capa | Contenido |
|---|---|
| `dominio/` | Reglas del enlace, códigos de mesa, huella del pase, tiempos y topes del pedido, errores. |
| `aplicacion/` | `ConfigurarTienda`, `GestionarMesas`, `CartaPublica`, `PedidosMesa` y sus puertos. |
| `infraestructura/` | Repositorios Prisma. El stock disponible se calcula con SQL sobre los lotes no vencidos de la sucursal. |
| `presentacion/` | Rutas privadas (`/tienda`, `/mesas`, `/pedidos`) y públicas (`/publico/...`). |

Depende de otros módulos solo por puertos: Caja (`cajaAbiertaEn`, sesión abierta de quien cobra), Ventas (registrar la venta de la cuenta), Plataforma (sucursales activas) y el almacén de archivos.

En la interfaz, `frontend/src/modules/tienda/` contiene el sitio público y la carta de mesa (`publico/`), la pantalla Pedidos, Mi tienda, Mesas y QR, el aviso de pedidos en Vender y el visor 3D.

## Decisiones

**1. Un solo sitio para todas las tiendas.** Cada tienda vive en `glase.app/<enlace>/`, no en un dominio propio. Así no hay que crear otro sitio ni configurar DNS por negocio. El enlace es único y excluye las rutas del sistema.

**2. Ruta pública sin servidor.** La interfaz es un sitio estático. Una dirección como `/dulce-ayacucho/` no existe como página, así que cae en `not-found.tsx`. Esa página reconoce el enlace y muestra el sitio de la tienda (`/<enlace>/`) o la carta para pedir (`/<enlace>/carta/`). La sesión no se carga en esas rutas.

**3. El QR apunta a la API.** El QR codifica `/api/v1/publico/q/<código>`. La API entrega el pase en una cookie y redirige a `/<enlace>/carta/`. nginx ya enviaba `/api` a la API, así que no hubo que tocar el despliegue.

**4. Pase corto en lugar de ubicación.** No se usa geolocalización. El QR fijo da 15 minutos para pedir, y solo con una caja abierta en esa sucursal. Quien guarda el enlace o lo comparte solo puede mirar. Las bromas se frenan con un pedido pendiente por pase y tres por mesa. Además, el cajero siempre ve la mesa antes de cobrar.

**5. Se cobra la cuenta de la mesa, no cada pedido.** Una mesa pide varias veces y paga una. La pantalla Pedidos sigue a cada pedido (Nuevos → En preparación → Listos) y la cuenta se cobra con una sola venta. Esa venta usa el mismo caso de uso de Ventas, con su stock, su caja y su comprobante: no hay otro proceso de cobro. Primero se marcan los pedidos `COBRADO` de forma condicional, para que dos personas no cobren lo mismo. Si la venta falla, vuelven a la cuenta. Vender queda para el mostrador.

**6. Módulo de pago.** `Plan.incluyeTienda` define el valor por defecto y `Negocio.tiendaHabilitada` decide en cada negocio. Cambiar de plan aplica el valor del plan nuevo, salvo que el superadministrador indique otro.

**7. Fotos livianas y 3D opcional.** Logo y portada se reducen en el navegador (WebP) antes de subir. three.js y los decodificadores Draco y Meshopt se cargan solo al abrir la vista 3D. La realidad aumentada usa el visor del propio teléfono: no instala nada.

**8. Sitio personalizable sin editor libre.** Cada tienda elige entre tres estilos cerrados y decide su frase, su producto estrella, sus favoritos y sus secciones. Así cada sitio se ve propio sin que nadie tenga que diseñar, y todos se mantienen legibles en el celular. Se guarda en una columna JSON (`Tienda.sitio`) que el dominio valida y completa con valores por defecto.

## Despliegue

- Las migraciones `20261206045930_tienda_mesas_pedidos` y `20261206210000_pedidos_en_cocina_y_cobro` se aplican con `prisma migrate deploy` en el CI. La segunda renombra `ATENDIDO` a `EN_PREPARACION`, así que los pedidos atendidos antes quedan en la cuenta de su mesa. `20261207120000_tienda_sitio_personalizado` agrega `Tienda.sitio`: las tiendas existentes quedan con el estilo clásico.
- En producción `WEB_URL` queda vacío: la redirección del QR es relativa, porque la API y la interfaz comparten dominio.
