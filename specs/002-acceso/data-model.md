# Modelo de datos · Acceso

```text
Negocio 1 ──── * Usuario * ──── * Sucursal      (UsuarioSucursal)
                   │
                   ├──── * Sesion
                   └──── * Turno * ──── 1 Sucursal
```

## Usuario

| Campo | Tipo | Regla |
|---|---|---|
| id | uuid | Clave primaria. |
| negocioId | uuid o nulo | Nulo solo para `SUPERADMIN`. |
| nombre | texto (2–80) | Obligatorio. |
| email | texto | Único en toda la plataforma; se guarda en minúsculas. |
| passwordHash | texto | Hash Argon2id. |
| rol | `SUPERADMIN` · `ADMIN` · `EMPLEADO` | — |
| permisos | lista de texto | Solo para `EMPLEADO`. |
| activo | booleano | Por defecto verdadero. |
| debeCambiarPassword | booleano | Verdadero tras una credencial temporal. |

## Sesion

| Campo | Tipo | Regla |
|---|---|---|
| id | uuid | Clave primaria. |
| usuarioId | uuid | Dueño de la sesión. |
| tokenHash | texto | SHA-256 del token de la cookie; único. |
| expiraEn | fecha y hora | Un año después del inicio. |
| conGoogle | sí/no | Iniciada con Google: no exige cambiar la contraseña temporal. |
| revocadaEn | fecha y hora o nulo | Se completa al cerrar o revocar. |

## Turno

| Campo | Tipo | Regla |
|---|---|---|
| id | uuid | Clave primaria. |
| negocioId | uuid | Tenant. |
| usuarioId | uuid | Empleado. |
| sucursalId | uuid | Sucursal asignada al empleado. |
| inicio / fin | fecha y hora | `fin > inicio`; máximo 16 horas. |

## IntentoAcceso

| Campo | Tipo | Regla |
|---|---|---|
| email | texto | Correo intentado. |
| exitoso | booleano | — |
| creadoEn | fecha y hora | Se cuentan los fallidos de los últimos 15 minutos. |
