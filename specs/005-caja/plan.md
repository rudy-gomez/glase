# Plan 005 · Caja

## Resumen técnico

Módulo en `backend/src/modules/caja/`. Caja es dueña de sus cajas, sesiones y **movimientos de caja**. El efectivo esperado se calcula solo con sus propias tablas: cada cobro de una venta entra como un movimiento `COBRO`, por lo que Caja no lee las tablas de Ventas.

Ventas usa Caja por su contrato público (`index.ts`) **dentro de la misma transacción** de la venta: bloquea la sesión abierta del cajero y registra cobros, vuelto y devoluciones.

## Capas y archivos

```text
caja/
├── dominio/
│   ├── sesion-caja.ts             Efectivo esperado, diferencia y reglas de apertura/cierre
│   ├── importe.ts                 Importes en céntimos (sin errores de redondeo)
│   └── errores.ts
├── aplicacion/
│   ├── puertos.ts                 CajaRepository, ContextoCaja, SucursalesConsulta
│   ├── registrar-caja.ts
│   ├── abrir-sesion.ts
│   ├── cerrar-sesion.ts
│   ├── registrar-retiro.ts
│   └── consultar-caja.ts          Cajas, sesión actual, historial y detalle
├── infraestructura/
│   └── caja-prisma.ts             Sesión con FOR UPDATE y sumas por método de pago
├── presentacion/
│   ├── caja.routes.ts
│   └── caja.schemas.ts
└── index.ts                       Contrato público: rutas + contexto transaccional para Ventas
```

## Endpoints

| Método | Ruta | Permiso | RF |
|---|---|---|---|
| GET | `/api/v1/cajas` | `caja.operar` | RF08 |
| POST | `/api/v1/cajas` | administrador | RF08 |
| GET | `/api/v1/caja/sesion-actual` | `caja.operar` | RF08, RF11 |
| POST | `/api/v1/caja/sesiones` | `caja.operar` | RF08 |
| POST | `/api/v1/caja/sesiones/{id}/cierre` | `caja.operar` | RF11 |
| POST | `/api/v1/caja/sesiones/{id}/retiros` | `caja.retirar` | RF12 |
| GET | `/api/v1/caja/sesiones` | `caja.operar` | RF11 |
| GET | `/api/v1/caja/sesiones/{id}` | `caja.operar` | RF11, RF12 |

Contrato completo: [contracts/openapi.yaml](contracts/openapi.yaml).

## Flujo del cierre

```text
Ruta ─▶ Zod ─▶ CerrarSesion
                 └─ uow.ejecutar(tx)
                      ├─ tx.bloquearSesion(id)                 SELECT … FOR UPDATE
                      ├─ tx.totales(id)                         suma de movimientos por método
                      ├─ efectivoEsperado(fondo, totales)       dominio puro
                      └─ tx.cerrar(id, esperado, contado, diferencia)
```

## Decisiones

| Decisión | Motivo |
|---|---|
| Importes como `DECIMAL(10,2)` en la base y céntimos enteros en el dominio. | Sin errores de punto flotante (0.1 + 0.2). |
| Movimientos de caja con signo: entra positivo, sale negativo. | El efectivo esperado es una suma; no hay casos especiales. |
| Índices únicos parciales: una sesión abierta por caja y una por usuario. | La base de datos impide dos aperturas simultáneas aunque falle el código (R2). |
| El turno es la sesión de caja; no se consulta a Acceso. | Menos pasos para el empleado y sin acoplar Caja a Acceso (constitución, principio I). |
| La diferencia se guarda al cerrar. | Queda como evidencia aunque luego cambie una regla (R7, AC07). |

## Pruebas

| Tipo | Qué verifica |
|---|---|
| Unitaria | Efectivo esperado, diferencia, importes y reglas de apertura. |
| API | CA-06.1 a CA-07.3 y aislamiento entre negocios. |
| Concurrencia | Dos aperturas simultáneas de la misma caja: una se acepta y la otra recibe `CAJA_OCUPADA`. |
