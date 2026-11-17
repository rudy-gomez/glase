# Plan 004 · Inventario

## Resumen técnico

Módulo en `backend/src/modules/inventario/`. Toda operación que cambia stock usa la **Unidad de Trabajo** (`shared/transacciones`): bloquea los lotes, aplica la regla FEFO del dominio y guarda lotes y movimientos juntos.

## Capas y archivos

```text
inventario/
├── dominio/
│   ├── lote.ts                    Estado del lote (vigente, por vencer, vencido)
│   ├── fefo.ts                    Reparte una salida entre lotes (R3)
│   ├── existencia.ts              Estado normal, bajo mínimo o agotado
│   └── errores.ts
├── aplicacion/
│   ├── puertos.ts                 InventarioRepository, ContextoInventario
│   ├── registrar-ingreso.ts
│   ├── registrar-salida.ts        Merma y ajuste negativo (FEFO)
│   ├── registrar-ajuste.ts
│   ├── dar-baja-lote.ts
│   └── consultar-existencias.ts
├── infraestructura/
│   └── inventario-prisma.ts       Lotes con FOR UPDATE y consultas agregadas
├── presentacion/
│   ├── inventario.routes.ts
│   └── inventario.schemas.ts
└── index.ts
```

## Endpoints

| Método | Ruta | Permiso | RF |
|---|---|---|---|
| GET | `/api/v1/inventario/resumen` | `inventario.consultar` | RF05, RF18 |
| GET | `/api/v1/inventario/existencias` | `inventario.consultar` | RF05 |
| GET | `/api/v1/inventario/lotes` | `inventario.consultar` | RF18 |
| GET | `/api/v1/inventario/movimientos` | `inventario.consultar` | RF06 |
| GET | `/api/v1/inventario/movimientos/responsables` | `inventario.consultar` | RF17 |
| GET | `/api/v1/inventario/tendencia` | `inventario.consultar` | RF06 |
| POST | `/api/v1/inventario/ingresos` | `inventario.ingresar` | RF06, RF18 |
| POST | `/api/v1/inventario/mermas` | `inventario.merma` | RF06 |
| POST | `/api/v1/inventario/ajustes` | `inventario.ajustar` | RF06 |
| POST | `/api/v1/inventario/lotes/{id}/baja` | `inventario.merma` | RF18 |

Contrato completo: [contracts/openapi.yaml](contracts/openapi.yaml).

## Flujo de una merma

```text
Ruta ─▶ Zod ─▶ RegistrarSalida
                 └─ uow.ejecutar(tx)
                      ├─ tx.inventario.bloquearLotes(producto, ubicación)   SELECT … FOR UPDATE
                      ├─ repartirFefo(lotes, cantidad)                      dominio puro
                      ├─ tx.inventario.actualizarLotes(reparto)
                      └─ tx.inventario.registrarMovimientos(reparto)
```

## Decisiones

| Decisión | Motivo |
|---|---|
| Stock = suma de lotes; no hay una columna de stock separada. | Una sola fuente de verdad; no se desincroniza. |
| Lotes también para productos no perecibles (sin fecha). | Un único flujo FEFO para todo el inventario. |
| `FOR UPDATE` sobre los lotes del producto en la ubicación. | Dos operaciones simultáneas no dejan saldo negativo (AC06). |
| `CHECK (cantidad >= 0)` en la base. | Última barrera aunque falle el código. |
| Movimientos agrupados por `operacionId`. | Una merma que toca dos lotes se reconstruye como una sola operación (AC07). |

## Pruebas

| Tipo | Qué verifica |
|---|---|
| Unitaria | FEFO, estado de vencimiento y estado de existencia. |
| API | CA-04.1 a CA-13.3 y aislamiento. |
| Concurrencia | Dos mermas simultáneas sobre el último stock: una se acepta y la otra recibe `STOCK_INSUFICIENTE`. |
