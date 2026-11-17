# Tareas 002 · Acceso

Leyenda: **[x]** terminada · **[ ]** pendiente · cada tarea indica su RF y su criterio.

## Fase 1 · Base

- [x] **T101** Modelos `Usuario`, `UsuarioSucursal`, `Sesion`, `Turno` e `IntentoAcceso`. *(RF03, RF16)*
- [x] **T102** Adaptador `Hasher` con Argon2id. *(R2)*

## Fase 2 · Dominio

- [x] **T103** Catálogo de permisos y regla de autorización por rol.
- [x] **T104** Política de contraseña. *(R1)*
- [x] **T105** Validación de turnos: duración y cruce. *(CA-02.7, CA-02.8)*
- [x] **T106** Pruebas unitarias del dominio.

## Fase 3 · Casos de uso

- [x] **T107** `IniciarSesion` con límite de intentos y estado del negocio. *(CA-11.1 a CA-11.3)*
- [x] **T108** `CerrarSesion` y `CambiarPassword`. *(CA-11.5, CA-11.6)*
- [x] **T109** `RegistrarEmpleado` y `RestablecerAcceso`. *(CA-02.5, CA-02.6)*
- [x] **T110** `ProgramarTurno`. *(CA-02.7)*

## Fase 4 · API

- [x] **T111** Contrato OpenAPI del módulo.
- [x] **T112** Middleware de autenticación, permisos y cambio obligatorio de contraseña. *(CA-11.4)*
- [x] **T113** Rutas y esquemas Zod.
- [x] **T114** Pruebas de API y de aislamiento.

## Fase 5 · Interfaz

- [x] **T115** Pantalla de inicio de sesión y cambio de contraseña.
- [x] **T116** Pantalla de personal con permisos y turnos (escritorio y celular).
