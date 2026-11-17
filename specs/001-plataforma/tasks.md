# Tareas 001 · Plataforma

Leyenda: **[x]** terminada · **[ ]** pendiente · cada tarea indica su RF y su criterio.

## Fase 1 · Base

- [x] **T001** Crear modelos `Negocio`, `Sucursal` y `Ubicacion` en Prisma. *(RF01, RF02)*
- [x] **T002** Definir errores del módulo (`NEGOCIO_NO_ENCONTRADO`, `LIMITE_SUCURSALES`, …).

## Fase 2 · Dominio

- [x] **T003** Regla de límite de sucursales y de límites válidos. *(R2 · CA-02.2)*
- [x] **T004** Prueba unitaria de las reglas del negocio.

## Fase 3 · Casos de uso

- [x] **T005** `RegistrarNegocio` con administrador y credencial temporal. *(CA-01.1, CA-01.2)*
- [x] **T006** `CambiarEstadoNegocio` que revoca sesiones al suspender. *(CA-01.3)*
- [x] **T007** `RegistrarSucursal` con su ubicación de tienda en una transacción. *(CA-02.1, R3)*
- [x] **T008** `RegistrarUbicacion` para almacenes del negocio. *(CA-02.3)*

## Fase 4 · API

- [x] **T009** Contrato OpenAPI del módulo.
- [x] **T010** Rutas, esquemas Zod y control de rol. *(CA-01.4)*
- [x] **T011** Pruebas de API, incluido el aislamiento entre negocios. *(CA-02.4)*

## Fase 5 · Interfaz

- [x] **T012** Pantalla de negocios para el superadministrador (escritorio y celular).
- [x] **T013** Pantalla de sucursales y ubicaciones para el administrador.

## Fase 6 · Suscripción del servicio

- [x] **T014** Modelos `Plan` y `Pago`; plan y vigencia en `Negocio`. *(RF01)*
- [x] **T015** Reglas de estado de suscripción, periodo del pago y monto. *(R7–R9)*
- [x] **T016** `RegistrarPago`, `GestionarPlanes` y `ConsultarPlataforma` (resumen, negocios, detalle, pagos). *(CA-01.5 a CA-01.7)*
- [x] **T017** Pruebas unitarias y de API de la suscripción.
- [x] **T018** Panel del superadministrador: indicadores, negocios, pagos y planes.
