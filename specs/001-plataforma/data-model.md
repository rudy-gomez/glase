# Modelo de datos · Plataforma

```text
Plan 1 ──── * Negocio 1 ──── * Sucursal 1 ──── 1 Ubicacion (TIENDA)
               │   │
               │   └──── * Ubicacion (ALMACEN, sin sucursal)
               └──────── * Pago
```

## Negocio

| Campo | Tipo | Regla |
|---|---|---|
| id | uuid | Clave primaria. |
| nombre | texto (2–80) | Obligatorio. |
| estado | `ACTIVO` · `SUSPENDIDO` | Por defecto `ACTIVO`. |
| limiteSucursales | entero (1–50) | Por defecto 3. |
| limiteUsuarios | entero (1–500) | Por defecto 20. |
| planId | uuid o nulo | Plan contratado. |
| suscripcionInicio / suscripcionVence | fecha | Vigencia; los pagos extienden el vencimiento. |
| creadoEn | fecha y hora | Automático. |

## Plan

| Campo | Tipo | Regla |
|---|---|---|
| id | uuid | Clave primaria. |
| nombre | texto (2–40) | Único. |
| precioMensual | decimal (10,2) | 0 o más. |
| limiteSucursales / limiteUsuarios | entero | Se aplican al negocio al asignar el plan. |
| activo | booleano | Un plan inactivo no se ofrece a negocios nuevos. |

## Pago

| Campo | Tipo | Regla |
|---|---|---|
| id | uuid | Clave primaria. |
| negocioId / planId | uuid | Negocio y plan pagado. |
| monto | decimal (10,2) | 0 o más. |
| meses | entero (1–24) | Meses cubiertos. |
| fechaPago | fecha | No futura. |
| periodoDesde / periodoHasta | fecha | Calculados (R8). |
| metodo | `EFECTIVO` · `TRANSFERENCIA` · `YAPE` · `PLIN` · `TARJETA` · `OTRO` | — |
| referencia, nota | texto o nulo | Número de operación u observación. |
| registradoPorId | uuid | Superadministrador que lo registró. |

## Sucursal

| Campo | Tipo | Regla |
|---|---|---|
| id | uuid | Clave primaria. |
| negocioId | uuid | Negocio dueño (tenant). |
| nombre | texto (2–60) | Único por negocio. |
| direccion | texto (hasta 120) | Opcional. |
| activa | booleano | Por defecto verdadero. |

## Ubicacion

| Campo | Tipo | Regla |
|---|---|---|
| id | uuid | Clave primaria. |
| negocioId | uuid | Negocio dueño. |
| sucursalId | uuid o nulo | Con valor para `TIENDA`; nulo para `ALMACEN`. |
| nombre | texto (2–60) | Único por negocio. |
| tipo | `TIENDA` · `ALMACEN` | Determina si atiende ventas. |

**Índices:** `(negocioId, nombre)` único en Sucursal y en Ubicacion; `sucursalId` único en Ubicacion.
