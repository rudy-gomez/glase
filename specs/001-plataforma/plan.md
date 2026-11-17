# Plan 001 · Plataforma

## Resumen técnico

Módulo del backend en `backend/src/modules/plataforma/`. Expone negocios (solo superadministrador) y sucursales y ubicaciones (administrador del negocio).

## Capas y archivos

```text
plataforma/
├── dominio/
│   ├── negocio.ts                 Estado y límites; regla de límite de sucursales
│   └── errores.ts                 Errores propios del módulo
├── aplicacion/
│   ├── puertos.ts                 NegocioRepository, SucursalRepository
│   ├── registrar-negocio.ts       Crea negocio + administrador (usa Acceso por contrato)
│   ├── cambiar-estado-negocio.ts  Suspende o reactiva y revoca sesiones
│   ├── registrar-sucursal.ts      Valida límite y crea la ubicación de tienda
│   └── registrar-ubicacion.ts     Almacenes del negocio
├── infraestructura/
│   └── plataforma-prisma.ts       Adaptadores Prisma de los puertos
├── presentacion/
│   ├── plataforma.routes.ts       Rutas Express
│   └── plataforma.schemas.ts      Esquemas Zod
└── index.ts                       Contrato público para otros módulos
```

## Endpoints

| Método | Ruta | Quién | RF |
|---|---|---|---|
| GET | `/api/v1/plataforma/resumen` | Superadministrador | RF01 |
| GET | `/api/v1/plataforma/negocios` | Superadministrador | RF01 |
| GET | `/api/v1/plataforma/negocios/{id}` | Superadministrador | RF01 |
| POST | `/api/v1/plataforma/negocios` | Superadministrador | RF01 |
| PATCH | `/api/v1/plataforma/negocios/{id}` | Superadministrador | RF01 |
| POST | `/api/v1/plataforma/negocios/{id}/pagos` | Superadministrador | RF01 |
| GET | `/api/v1/plataforma/pagos` | Superadministrador | RF01 |
| GET · POST · PATCH | `/api/v1/plataforma/planes` | Superadministrador | RF01 |
| GET | `/api/v1/sucursales` | Administrador / empleado (solo las suyas) | RF02 |
| POST | `/api/v1/sucursales` | Administrador | RF02 |
| PATCH | `/api/v1/sucursales/{id}` | Administrador | RF02 |
| GET | `/api/v1/ubicaciones` | Administrador / empleado (solo las suyas) | RF02 |
| POST | `/api/v1/ubicaciones` | Administrador | RF02 |

Contrato completo: [contracts/openapi.yaml](contracts/openapi.yaml).

## Decisiones

| Decisión | Motivo |
|---|---|
| La ubicación de tienda se crea en la misma transacción que la sucursal. | Nunca existe una sucursal sin lugar donde guardar su stock (R3). |
| Registrar negocio crea al administrador mediante el contrato de Acceso. | Plataforma no conoce cómo se guardan contraseñas (principio I). |
| La credencial temporal se devuelve una sola vez. | No se almacena en texto plano; solo su hash Argon2id. |
| El estado de la suscripción se calcula al consultar, no se guarda. | Depende de la fecha de hoy; guardarlo obligaría a un proceso diario. |
| Pago y nueva fecha de vencimiento se guardan en una transacción. | El historial y la vigencia nunca se contradicen. |
| El superadministrador ve conteos y el contacto del administrador, no datos operativos. | Respeta el aislamiento de cada negocio (AC04). |

## Pruebas

| Tipo | Qué verifica |
|---|---|
| Unitaria | Límite de sucursales y validación de límites del negocio. |
| API | CA-01.1 a CA-02.4, incluido el aislamiento entre negocios. |
