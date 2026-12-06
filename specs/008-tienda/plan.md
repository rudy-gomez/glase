# Plan 008 · Tienda virtual y pedidos en mesa

## Estructura

Módulo `backend/src/modules/tienda/` con las mismas capas que el resto:

| Capa | Contenido |
|---|---|
| `dominio/` | Reglas del enlace, códigos de mesa, huella del pase, tiempos y topes del pedido, errores. |
| `aplicacion/` | `ConfigurarTienda`, `GestionarMesas`, `CartaPublica`, `PedidosMesa` y sus puertos. |
| `infraestructura/` | Repositorios Prisma. El stock disponible se calcula con SQL sobre los lotes no vencidos de la sucursal. |
| `presentacion/` | Rutas privadas (`/tienda`, `/mesas`, `/pedidos`) y públicas (`/publico/...`). |

Depende de otros módulos solo por puertos: Caja (`cajaAbiertaEn`), Plataforma (sucursales activas) y el almacén de archivos.

En la interfaz, `frontend/src/modules/tienda/` contiene la carta pública, Mi tienda, Mesas y QR, el aviso de pedidos en Vender y el visor 3D.

## Decisiones

**1. Un solo sitio para todas las tiendas.** Cada tienda vive en `glase.app/<enlace>/`, no en un dominio propio. Así no hay que crear otro sitio ni configurar DNS por negocio. El enlace es único y excluye las rutas del sistema.

**2. Ruta pública sin servidor.** La interfaz es un sitio estático. Una dirección como `/dulce-ayacucho/` no existe como página, así que cae en `not-found.tsx`. Esa página reconoce el enlace y muestra la tienda. La sesión no se carga en esas rutas.

**3. El QR apunta a la API.** El QR codifica `/api/v1/publico/q/<código>`. La API entrega el pase en una cookie y redirige a la carta. nginx ya enviaba `/api` a la API, así que no hubo que tocar el despliegue.

**4. Pase corto en lugar de ubicación.** No se usa geolocalización. El QR fijo da 15 minutos para pedir, y solo con una caja abierta en esa sucursal. Quien guarda el enlace o lo comparte solo puede mirar. Las bromas se frenan con un pedido pendiente por pase y tres por mesa. Además, el cajero siempre ve la mesa antes de cobrar.

**5. El pedido no es una venta.** No se creó otro proceso de cobro. El pedido solo llena el carrito de Vender, y la venta se registra como siempre, con su stock, su caja y su comprobante.

**6. Módulo de pago.** `Plan.incluyeTienda` define el valor por defecto y `Negocio.tiendaHabilitada` decide en cada negocio. Cambiar de plan aplica el valor del plan nuevo, salvo que el superadministrador indique otro.

**7. Fotos livianas y 3D opcional.** Logo y portada se reducen en el navegador (WebP) antes de subir. three.js y los decodificadores Draco y Meshopt se cargan solo al abrir la vista 3D. La realidad aumentada usa el visor del propio teléfono: no instala nada.

## Despliegue

- La migración `20261206045930_tienda_mesas_pedidos` se aplica con `prisma migrate deploy` en el CI.
- En producción `WEB_URL` queda vacío: la redirección del QR es relativa, porque la API y la interfaz comparten dominio.
