# Plan 002 · Acceso

## Resumen técnico

Módulo en `backend/src/modules/acceso/`. Gestiona identidad, sesiones y personal. Publica en `index.ts` el middleware de autenticación y la función que verifica permisos, usados por los demás módulos.

## Capas y archivos

```text
acceso/
├── dominio/
│   ├── permisos.ts               Catálogo de permisos y regla de autorización
│   ├── password.ts               Política de contraseña (R1)
│   ├── turno.ts                  Validación de duración y cruce de turnos
│   └── errores.ts
├── aplicacion/
│   ├── puertos.ts                UsuarioRepository, SesionRepository, Hasher, TurnoRepository
│   ├── iniciar-sesion.ts         Valida credenciales, intentos y estado del negocio
│   ├── cerrar-sesion.ts
│   ├── cambiar-password.ts       Revoca las demás sesiones
│   ├── registrar-empleado.ts     Credencial temporal y límite de usuarios
│   ├── restablecer-acceso.ts
│   └── programar-turno.ts
├── infraestructura/
│   ├── acceso-prisma.ts          Adaptadores Prisma
│   └── hasher-argon2.ts          Adaptador del puerto Hasher
├── presentacion/
│   ├── autenticacion.middleware.ts
│   ├── acceso.routes.ts
│   └── acceso.schemas.ts
└── index.ts
```

## Endpoints

| Método | Ruta | Quién | RF |
|---|---|---|---|
| POST | `/api/v1/auth/login` | Público | RF16 |
| POST | `/api/v1/auth/logout` | Con sesión | RF16 |
| GET | `/api/v1/auth/me` | Con sesión | RF16 |
| POST | `/api/v1/auth/cambiar-password` | Con sesión | RF16 |
| GET | `/api/v1/personal` | Administrador | RF03 |
| POST | `/api/v1/personal` | Administrador | RF03 |
| PATCH | `/api/v1/personal/{id}` | Administrador | RF03 |
| POST | `/api/v1/personal/{id}/restablecer` | Administrador | RF16 |
| GET | `/api/v1/turnos` | Administrador / empleado (los suyos) | RF03 |
| POST | `/api/v1/turnos` | Administrador | RF03 |
| DELETE | `/api/v1/turnos/{id}` | Administrador | RF03 |

Contrato completo: [contracts/openapi.yaml](contracts/openapi.yaml).

## Decisiones

| Decisión | Motivo |
|---|---|
| Sesión opaca en base de datos, no JWT. | Se puede revocar al instante (cambio de contraseña, suspensión). |
| Cookie `HttpOnly`, `SameSite=Lax` y `Secure` en producción. | JavaScript del navegador no puede leer el token. |
| Las solicitudes que modifican datos verifican el encabezado `Origin`. | Protección CSRF junto con `SameSite`. |
| El hash de contraseña está detrás del puerto `Hasher`. | Las pruebas del dominio no dependen de Argon2. |

## Pruebas

| Tipo | Qué verifica |
|---|---|
| Unitaria | Política de contraseña, permisos y cruce de turnos. |
| API | CA-11.1 a CA-02.8, incluido que un administrador no ve personal de otro negocio. |
