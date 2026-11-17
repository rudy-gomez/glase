# Modelo de datos · Inventario

```text
Ubicacion 1 ──── * Lote * ──── 1 Producto
                    │
                    └──── * Movimiento ──── 1 Usuario (responsable)
```

## Lote

| Campo | Tipo | Regla |
|---|---|---|
| id | uuid | Clave primaria. |
| negocioId | uuid | Tenant. |
| productoId | uuid | Producto del mismo negocio. |
| ubicacionId | uuid | Ubicación del mismo negocio. |
| codigo | texto o nulo | Código interno del lote (opcional). |
| vencimiento | fecha o nulo | Obligatoria si el producto es perecible. |
| cantidadInicial | entero > 0 | Cantidad con la que ingresó. |
| cantidad | entero ≥ 0 | Saldo actual. Restricción `CHECK (cantidad >= 0)`. |
| creadoEn | fecha y hora | Automático. |

## Movimiento

| Campo | Tipo | Regla |
|---|---|---|
| id | uuid | Clave primaria. |
| negocioId | uuid | Tenant. |
| tipo | `INGRESO` · `MERMA` · `AJUSTE` · `BAJA_VENCIMIENTO` | — |
| productoId | uuid | — |
| ubicacionId | uuid | — |
| loteId | uuid | Lote afectado. |
| cantidad | entero ≠ 0 | Positiva si entra, negativa si sale. |
| motivo | texto o nulo | Obligatorio en merma, ajuste y baja. |
| usuarioId | uuid | Responsable. |
| operacionId | uuid | Agrupa los movimientos de una misma operación (varios lotes). |
| creadoEn | fecha y hora | Automático. |

**Índices:** `(negocioId, ubicacionId, productoId)` en Lote; `(negocioId, vencimiento)` parcial donde `cantidad > 0`; `(negocioId, creadoEn)` en Movimiento.
