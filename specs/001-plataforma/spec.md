# Spec 001 · Plataforma

**Módulo:** Plataforma · **Sprint:** 01 · **Estado:** implementado y probado

## Trazabilidad

| Historia | Requisito | Qué cubre esta spec |
|---|---|---|
| HU01 | RF01 | Registrar negocios, asignar su administrador y gestionar estado, plan, suscripción y límites. |
| HU02 | RF02 | Registrar sucursales y ubicaciones de abastecimiento del negocio. |

## Historias y criterios de aceptación

### HU01 · Registrar negocios (superadministrador)

**CA-01.1 Alta de negocio**
- **Dado** un superadministrador con sesión activa
- **Cuando** registra un negocio con nombre, límites y los datos de su administrador
- **Entonces** el negocio queda **activo**, se crea su administrador con una credencial temporal y se muestra una sola vez.

**CA-01.2 Correo repetido**
- **Dado** un correo que ya pertenece a otro usuario
- **Cuando** se intenta registrar un negocio con ese correo de administrador
- **Entonces** se rechaza con `409 CORREO_EN_USO` y no se crea nada.

**CA-01.3 Suspender negocio**
- **Dado** un negocio activo
- **Cuando** el superadministrador lo suspende
- **Entonces** sus usuarios ya no pueden iniciar sesión y sus sesiones abiertas se cierran.

**CA-01.4 Solo el superadministrador**
- **Dado** un administrador o empleado
- **Cuando** intenta listar o crear negocios
- **Entonces** se rechaza con `403 SIN_PERMISO`.

### HU02 · Gestionar sucursales y ubicaciones (administrador)

**CA-02.1 Alta de sucursal**
- **Dado** un administrador cuyo negocio no alcanzó su límite de sucursales
- **Cuando** registra una sucursal con nombre y dirección
- **Entonces** se crea la sucursal **y su ubicación de tienda**, donde se guardará su stock.

**CA-02.2 Límite de sucursales**
- **Dado** un negocio que alcanzó su límite
- **Cuando** se registra otra sucursal
- **Entonces** se rechaza con `422 LIMITE_SUCURSALES`.

**CA-02.3 Ubicación de abastecimiento**
- **Dado** un administrador
- **Cuando** registra un almacén o taller central
- **Entonces** queda como ubicación del negocio sin sucursal, disponible para recibir stock.

**CA-02.4 Aislamiento**
- **Dado** un administrador del negocio A
- **Cuando** consulta o modifica una sucursal del negocio B
- **Entonces** responde `404 SUCURSAL_NO_ENCONTRADA`.

### HU01 · Suscripción del servicio (superadministrador)

**CA-01.5 Registrar un pago**
- **Dado** un negocio con plan
- **Cuando** el superadministrador registra un pago recibido (meses, método y referencia)
- **Entonces** queda en el historial con su periodo y la vigencia del negocio se extiende; si aún estaba vigente, el nuevo periodo empieza al día siguiente del vencimiento.

**CA-01.6 Panel de la plataforma**
- **Dado** varios negocios
- **Cuando** el superadministrador abre el panel
- **Entonces** ve cuántos están activos, por vencer (7 días o menos), vencidos y suspendidos, los ingresos del mes frente al anterior y la lista de negocios que requieren atención.

**CA-01.7 Cambiar de plan**
- **Dado** un negocio con 2 sucursales
- **Cuando** se le asigna un plan de 1 sucursal
- **Entonces** se rechaza con `422 LIMITE_INVALIDO`; un plan mayor aplica sus límites.

## Reglas del negocio

| ID | Regla |
|---|---|
| R1 | Un negocio tiene un estado: `ACTIVO` o `SUSPENDIDO`. |
| R2 | Límites por negocio: sucursales (1–50) y usuarios (1–500). |
| R3 | Cada sucursal tiene exactamente una ubicación de tipo `TIENDA`. |
| R4 | Las ubicaciones de tipo `ALMACEN` pertenecen al negocio, no a una sucursal. |
| R5 | El nombre de sucursal y de ubicación no se repite dentro del mismo negocio. |
| R6 | Una sucursal desactivada conserva su historial; no se elimina. |
| R7 | Estado de la suscripción: `SUSPENDIDA` (manual), `VENCIDA`, `POR_VENCER` (≤ 7 días), `ACTIVA` o `SIN_PLAN`. Vencer no bloquea el acceso: el superadministrador decide si suspende. |
| R8 | Un pago cubre de 1 a 24 meses; no se registran pagos con fecha futura. No hay cobro automático ni pasarela de pagos. |
| R9 | Montos en soles con 2 decimales; por defecto, precio mensual del plan × meses. |

## Casos borde

- Nombre con espacios al inicio o al final → se recortan antes de guardar.
- Bajar el límite por debajo de las sucursales existentes → `422 LIMITE_INVALIDO`.
- Desactivar la última sucursal activa → permitido; el negocio queda sin atención.

## Fuera de alcance

- Cobro automático, facturación electrónica e integración con pasarelas de pago.
- Eliminación física de negocios.
