# Modelo de datos · Caja

```text
Sucursal 1 ──── * Caja 1 ──── * SesionCaja 1 ──── * MovimientoCaja
                                   │
                                   └── 1 Usuario (responsable)
```

## Caja

| Campo | Tipo | Regla |
|---|---|---|
| id | uuid | Clave primaria. |
| negocioId | uuid | Tenant. |
| sucursalId | uuid | Sucursal del mismo negocio. |
| nombre | texto | 2–40 caracteres; único por sucursal. |
| activa | booleano | Por defecto verdadero. |
| creadoEn | fecha y hora | Automático. |

## SesionCaja

| Campo | Tipo | Regla |
|---|---|---|
| id | uuid | Clave primaria. |
| negocioId | uuid | Tenant. |
| cajaId | uuid | Caja atendida. |
| usuarioId | uuid | Responsable. |
| fondoInicial | decimal(10,2) | ≥ 0. |
| abiertaEn | fecha y hora | Automático. |
| cerradaEn | fecha y hora o nulo | Nulo mientras está abierta. |
| cerradaPorId | uuid o nulo | Quien la cerró (el responsable o el administrador). |
| efectivoEsperado | decimal(10,2) o nulo | Calculado al cerrar. |
| efectivoContado | decimal(10,2) o nulo | Ingresado al cerrar. |
| diferencia | decimal(10,2) o nulo | Contado − esperado. |

**Índices únicos parciales:** `(cajaId) WHERE cerradaEn IS NULL` y `(usuarioId) WHERE cerradaEn IS NULL`.

## MovimientoCaja

| Campo | Tipo | Regla |
|---|---|---|
| id | uuid | Clave primaria. |
| negocioId | uuid | Tenant. |
| sesionId | uuid | Sesión abierta. |
| tipo | `COBRO` · `VUELTO` · `RETIRO` · `ENTREGA` · `DEVOLUCION` | — |
| metodo | `EFECTIVO` · `TARJETA` · `YAPE` · `PLIN` · `TRANSFERENCIA` · `OTRO` | — |
| importe | decimal(10,2) | Con signo: positivo entra, negativo sale. |
| ventaId | uuid o nulo | Venta relacionada (cobro, vuelto, devolución). |
| receptor | texto o nulo | Obligatorio en retiro y entrega. |
| motivo | texto o nulo | Obligatorio en retiro, entrega y devolución. |
| usuarioId | uuid | Quien lo registró. |
| creadoEn | fecha y hora | Automático. |

**Índices:** `(sesionId)` en MovimientoCaja; `(negocioId, abiertaEn)` en SesionCaja.
