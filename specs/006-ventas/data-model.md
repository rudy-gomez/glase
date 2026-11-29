# Modelo de datos · Ventas

```text
SesionCaja 1 ──── * Venta 1 ──── * LineaVenta * ──── 1 Producto
                      │
                      └──── * PagoVenta
```

## Venta

| Campo | Tipo | Regla |
|---|---|---|
| id | uuid | Clave primaria. |
| negocioId | uuid | Tenant. |
| numero | entero | Correlativo por negocio; único `(negocioId, numero)`. |
| sucursalId | uuid | Sucursal de la caja. |
| ubicacionId | uuid | Tienda de la sucursal; de ahí sale el stock. |
| sesionCajaId | uuid | Sesión en la que se cobró. |
| usuarioId | uuid | Cajero. |
| total | decimal(10,2) | Suma de las líneas. |
| vuelto | decimal(10,2) | ≥ 0. |
| estado | `CONFIRMADA` · `ANULADA` | — |
| claveIdempotencia | texto | Único `(negocioId, claveIdempotencia)`. |
| creadaEn | fecha y hora | Automático. |
| anuladaEn | fecha y hora o nulo | — |
| anuladaPorId | uuid o nulo | — |
| motivoAnulacion | texto o nulo | 3–120 caracteres. |
| destinoAnulacion | `REINGRESO` · `MERMA` o nulo | — |

## LineaVenta

| Campo | Tipo | Regla |
|---|---|---|
| id | uuid | Clave primaria. |
| ventaId | uuid | — |
| productoId | uuid | — |
| nombre | texto | Nombre del producto al vender. |
| cantidad | entero > 0 | — |
| precioUnitario | decimal(10,2) | Precio del catálogo al vender. |
| subtotal | decimal(10,2) | cantidad × precio. |

## PagoVenta

| Campo | Tipo | Regla |
|---|---|---|
| id | uuid | Clave primaria. |
| ventaId | uuid | — |
| metodo | `EFECTIVO` · `TARJETA` · `YAPE` · `PLIN` · `TRANSFERENCIA` · `OTRO` | — |
| importe | decimal(10,2) | > 0. |

## ContadorVenta

| Campo | Tipo | Regla |
|---|---|---|
| negocioId | uuid | Clave primaria. |
| ultimo | entero | Último número entregado. |

**Inventario:** se agregan los tipos de movimiento `VENTA` y `ANULACION_VENTA`.

**Índices:** `(negocioId, creadaEn)` y `(negocioId, sucursalId, creadaEn)` en Venta.
