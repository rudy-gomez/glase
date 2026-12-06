# Modelo de datos · Tienda

```text
Negocio 1 ──── 0..1 Tienda
   │
   └── * Sucursal 1 ──── * Mesa 1 ──── * PaseMesa
                 │          │
                 └──── * Pedido * ──┘ 1 ──── * LineaPedido
```

## Cambios en tablas existentes

| Tabla | Campo | Regla |
|---|---|---|
| Plan | incluyeTienda | Booleano, por defecto falso. Valor que reciben los negocios del plan. |
| Negocio | tiendaHabilitada | Booleano, por defecto falso. Habilita el módulo en el negocio. |
| Producto | modeloKey | Texto o nulo. Clave del modelo `.glb` en el almacén. |

## Tienda

| Campo | Tipo | Regla |
|---|---|---|
| negocioId | uuid | Clave primaria: una tienda por negocio. |
| slug | texto | 3–40 caracteres, minúsculas, números y guiones; único global; no reservado. |
| descripcion | texto o nulo | Hasta 300 caracteres. |
| colorMarca | texto | `#RRGGBB`; por defecto `#1b4636`. |
| whatsapp, direccion, horario, instagram | texto o nulo | Opcionales. |
| logoKey, portadaKey | texto o nulo | Claves de las imágenes en el almacén. |
| publicada | booleano | Por defecto falso. |
| actualizadaEn | fecha y hora | Automático. |

## Mesa

| Campo | Tipo | Regla |
|---|---|---|
| id | uuid | Clave primaria. |
| negocioId, sucursalId | uuid | Tenant y sucursal. |
| nombre | texto | 1–30 caracteres; único por sucursal. |
| codigo | texto | 10 caracteres sin letras confundibles; único global. Va en el QR. |
| activa | booleano | Por defecto verdadero. |

## PaseMesa

| Campo | Tipo | Regla |
|---|---|---|
| id | uuid | Clave primaria. |
| mesaId | uuid | Se borra con la mesa. |
| tokenHash | texto | SHA-256 del token de la cookie; único. |
| expiraEn | fecha y hora | Creación + 15 minutos. |

## Pedido

| Campo | Tipo | Regla |
|---|---|---|
| id | uuid | Clave primaria. |
| negocioId, sucursalId, mesaId | uuid | Tenant, sucursal y mesa. |
| paseId | uuid o nulo | Pase con el que se envió. |
| estado | enum | `PENDIENTE`, `ATENDIDO`, `DESCARTADO`. `VENCIDO` se deduce de `venceEn`. |
| nota | texto o nulo | Hasta 140 caracteres. |
| total | decimal(10,2) | Suma de las líneas con los precios del momento. |
| creadoEn, venceEn | fecha y hora | `venceEn` = creación + 15 minutos. |
| atendidoEn, atendidoPorId | fecha y hora, uuid | Quién lo cerró en caja y cuándo. |

Índice: `(negocioId, sucursalId, estado, venceEn)` para la lista de pendientes de la caja.

## LineaPedido

| Campo | Tipo | Regla |
|---|---|---|
| pedidoId | uuid | Se borra con el pedido. |
| productoId | uuid | Producto pedido. |
| nombre, precio | texto, decimal | Copia del momento del pedido. |
| cantidad | entero | 1–50. |
