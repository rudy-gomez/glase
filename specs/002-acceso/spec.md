# Spec 002 · Acceso

**Módulo:** Acceso · **Sprint:** 01 · **Estado:** implementado y probado

## Trazabilidad

| Historia | Requisito | Qué cubre esta spec |
|---|---|---|
| HU02 | RF03 | Registrar personal, asignar sucursales y permisos, y programar turnos. |
| HU11 | RF16 | Iniciar y cerrar sesión, cambiar contraseña y restablecer acceso con credencial temporal. |

## Roles y permisos

| Rol | Alcance |
|---|---|
| `SUPERADMIN` | Solo el módulo Plataforma (negocios). No ve datos operativos. |
| `ADMIN` | Todo su negocio y todas sus sucursales; tiene todos los permisos. |
| `EMPLEADO` | Solo sus sucursales asignadas y los permisos que se le otorgan. |

| Permiso | Permite |
|---|---|
| `catalogo.gestionar` | Crear y editar productos y categorías. |
| `inventario.consultar` | Ver existencias, lotes y movimientos. |
| `inventario.ingresar` | Registrar ingresos de productos. |
| `inventario.merma` | Registrar mermas y bajas por vencimiento. |
| `inventario.ajustar` | Registrar ajustes de conteo. |
| `caja.operar` | Abrir y cerrar su sesión de caja (spec 005). |
| `caja.retirar` | Registrar retiros y entregas de efectivo (spec 005). |
| `ventas.registrar` | Confirmar y consultar ventas (spec 006). |
| `ventas.anular` | Anular ventas (spec 006). |

## Historias y criterios de aceptación

### HU11 · Acceder de forma segura

**CA-11.1 Inicio de sesión**
- **Dado** un usuario activo de un negocio activo
- **Cuando** ingresa correo y contraseña correctos
- **Entonces** se crea una sesión revocable y se guarda en una cookie `HttpOnly`.

**CA-11.2 Credenciales incorrectas**
- **Dado** un correo inexistente o una contraseña errónea
- **Cuando** intenta ingresar
- **Entonces** responde `401 CREDENCIALES_INVALIDAS` con el mismo mensaje en ambos casos.

**CA-11.3 Demasiados intentos**
- **Dado** 5 intentos fallidos en 15 minutos para el mismo correo
- **Cuando** intenta otra vez
- **Entonces** responde `429 DEMASIADOS_INTENTOS`.

**CA-11.4 Credencial temporal**
- **Dado** un usuario que ingresó con una credencial temporal
- **Cuando** intenta usar cualquier función
- **Entonces** el sistema le exige cambiar su contraseña primero (`403 CAMBIO_PASSWORD_REQUERIDO`).

**CA-11.5 Cambio de contraseña**
- **Dado** un usuario con sesión
- **Cuando** cambia su contraseña indicando la actual
- **Entonces** se revocan sus demás sesiones y la actual sigue activa.

**CA-11.6 Cierre de sesión**
- **Dado** un usuario con sesión
- **Cuando** cierra sesión
- **Entonces** la sesión queda revocada y la cookie se elimina.

**CA-11.7 Ingreso con Google**
- **Dado** un usuario ya registrado con su correo de Gmail
- **Cuando** elige «Continuar con Google» y Google confirma su cuenta
- **Entonces** ingresa sin escribir contraseña y sin que se le exija cambiar la temporal.
- **Y** si el correo no está registrado, no se crea ninguna cuenta (`401 CUENTA_NO_REGISTRADA`).

### HU02 · Gestionar personal y turnos

**CA-02.5 Registrar empleado**
- **Dado** un administrador que no alcanzó el límite de usuarios
- **Cuando** registra un empleado con sucursales y permisos
- **Entonces** el empleado se crea con una credencial temporal mostrada una sola vez.

**CA-02.6 Restablecer acceso**
- **Dado** un empleado que olvidó su contraseña
- **Cuando** el administrador restablece su acceso
- **Entonces** se emite una nueva credencial temporal y se cierran todas sus sesiones.

**CA-02.7 Programar turno**
- **Dado** un empleado asignado a una sucursal
- **Cuando** el administrador programa un turno con inicio y fin
- **Entonces** el turno queda registrado; si se cruza con otro turno del mismo empleado, se rechaza con `409 TURNO_CRUZADO`.

**CA-02.8 Turno inválido**
- **Dado** un fin anterior o igual al inicio, o una duración mayor a 16 horas
- **Cuando** se programa el turno
- **Entonces** se rechaza con `422 TURNO_INVALIDO`.

## Reglas del negocio

| ID | Regla |
|---|---|
| R1 | Contraseña de 8 a 72 caracteres, con al menos una letra y un número. |
| R2 | Las contraseñas se guardan con Argon2id; nunca en texto plano. |
| R3 | La sesión dura un año (solo termina al cerrar sesión, cambiar la contraseña o ser desactivado) y se guarda como hash SHA-256 del token. |
| R4 | Un usuario desactivado o de un negocio suspendido no puede iniciar sesión. |
| R5 | Un empleado debe tener al menos una sucursal asignada. |
| R6 | El turno solo puede programarse en una sucursal asignada al empleado. |

## Fuera de alcance

- Recuperación por correo electrónico (se usa credencial temporal emitida por el administrador).
- Autenticación de dos factores.
