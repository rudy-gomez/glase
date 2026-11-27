# Tareas 005 · Caja

Leyenda: **[x]** terminada · **[ ]** pendiente · cada tarea indica su RF y su criterio.

## Fase 1 · Base

- [ ] **T501** Modelos `Caja`, `SesionCaja` y `MovimientoCaja`, con índices únicos parciales. *(RF08, R2)*
- [ ] **T502** Permisos `caja.operar` y `caja.retirar` en Acceso. *(RF08, RF12)*

## Fase 2 · Dominio

- [ ] **T503** Importes en céntimos y validación (R1).
- [ ] **T504** Efectivo esperado y diferencia. *(R7 · CA-06.7)*
- [ ] **T505** Pruebas unitarias del dominio.

## Fase 3 · Casos de uso

- [ ] **T506** `RegistrarCaja` con nombre único por sucursal. *(CA-06.1)*
- [ ] **T507** `AbrirSesion` con turno vigente, caja libre y una sesión por persona. *(CA-06.2 a CA-06.5)*
- [ ] **T508** `CerrarSesion` con bloqueo, esperado y diferencia. *(CA-06.7, CA-06.8)*
- [ ] **T509** `RegistrarRetiro` (retiro o entrega) sin superar el efectivo. *(CA-07.1 a CA-07.3)*
- [ ] **T510** Consultas: cajas, sesión actual, historial y detalle. *(CA-06.6, CA-06.9)*
- [ ] **T511** Contexto transaccional público para Ventas: bloquear sesión y registrar cobros, vuelto y devoluciones.

## Fase 4 · API

- [ ] **T512** Contrato OpenAPI del módulo.
- [ ] **T513** Rutas, esquemas Zod y permisos.
- [ ] **T514** Pruebas de API, aislamiento y apertura concurrente.

## Fase 5 · Interfaz

- [ ] **T515** Pantalla Caja: abrir con fondo, resumen de la sesión, retiros y cierre con conteo.
- [ ] **T516** Historial de sesiones con diferencias (administrador).
