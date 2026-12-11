# Evaluación de los atributos de calidad (Sprint 2)

Cada atributo de calidad definido en el Sprint 1 ([atributos](https://github.com/rudy-gomez/Pasteleria-arquitSoft-02-Rudy/blob/main/docs/01-analisis-de-sistema/04-atributos-de-calidad.md) y [escenarios](https://github.com/rudy-gomez/Pasteleria-arquitSoft-02-Rudy/blob/main/docs/01-analisis-de-sistema/08-escenarios-atributos-calidad.md)) se comprobó con una prueba reproducible. Este documento resume la meta, cómo se midió, el resultado y dónde está la evidencia.

## Resumen

| ID | Atributo | Meta | Resultado | Estado |
|---|---|---|---|---|
| AC01 | Rendimiento | p95 ≤ 2 s y < 1 % de errores | p95 **0.12 s** y 0.32 % de errores con **2 000** usuarios simultáneos | ✅ Cumple |
| AC02 | Disponibilidad | 99 % mensual; RPO ≤ 15 min; RTO ≤ 4 h | Monitor externo activo cada 5 min; copias de 7 días con recuperación a un punto en el tiempo y procedimiento documentado | ✅ Implementado |
| AC03 | Escalabilidad | Mantener la meta al aumentar la carga | De 100 a 2 000 usuarios: 416 solicitudes/s; la API escala de 1 a 5 réplicas | ✅ Cumple |
| AC04 | Seguridad | 100 % de accesos indebidos rechazados | Todas las pruebas de aislamiento aprobadas en los 7 módulos | ✅ Cumple |
| AC05 | Mantenibilidad | Dominio sin Express ni Prisma; regresión aprobada | 0 de 20 archivos de dominio importan tecnología; 226 pruebas aprobadas | ✅ Cumple |
| AC06 | Integridad y concurrencia | Sin duplicados, stock negativo ni registros parciales | Ventas simultáneas, reintentos e idempotencia probados sobre PostgreSQL real | ✅ Cumple |
| AC07 | Trazabilidad | 100 % de operaciones reconstruidas | Mermas, anulaciones y retiros guardan responsable, fecha, motivo y referencia | ✅ Cumple |

## AC01 y AC03 · Rendimiento y escalabilidad (k6)

**Escenario:** usuarios virtuales que buscan productos (50 %), revisan existencias (30 %) y consultan categorías (20 %), con 1 a 3 s entre acciones, como el personal en hora punta. La carga sube por etapas: 100 → 500 → 1 000 → 2 000 usuarios simultáneos en 9 minutos, contra el sistema publicado en Azure.

- Script: [pruebas/carga/eq01-rendimiento.js](../../pruebas/carga/eq01-rendimiento.js)
- Ejecución: [pruebas/carga/correr-eq01.ps1](../../pruebas/carga/correr-eq01.ps1) (guarda el reporte HTML)

La meta del Sprint 1 era 30 usuarios; el Sprint 2 pidió llegar hasta 2 000. Se midió tres veces, aplicando una táctica entre cada medición:

| Medición | Cambio aplicado | Solicitudes/s | Errores | Mediana | p95 | Reporte |
|---|---|---|---|---|---|---|
| 1 · Antes | — | 80 | 95.5 % | 1 356 ms | 60 000 ms | [k6-eq01-antes.html](k6-eq01-antes.html) |
| 2 · Táctica 1 | Conexiones reutilizables en el proxy y más capacidad | 370 | 0.19 % | 65 ms | 2 766 ms | [k6-eq01-despues.html](k6-eq01-despues.html) |
| 3 · Táctica 2 | Caché del catálogo | **416** | **0.32 %** | **61 ms** | **120 ms** | [k6-eq01-despues-cache.html](k6-eq01-despues-cache.html) |

Datos de las tres mediciones: [k6-eq01-comparacion.json](k6-eq01-comparacion.json).

### Qué se encontró y qué se hizo

1. **Medición 1.** La API respondía en unos 17 ms según sus propios registros, pero el 95 % de las solicitudes no llegaba a ella. El cuello de botella era el **proxy nginx** de la interfaz: aceptaba como máximo 1 024 conexiones por proceso (cada solicitud reenviada ocupa dos) y abría una **conexión HTTPS nueva** hacia la API por cada solicitud, con solo 0.25 vCPU.
2. **Táctica 1 · Gestión de recursos.** Conexiones *keepalive* reutilizables entre nginx y la API, 8 192 conexiones por proceso, la interfaz con 0.5 vCPU y hasta 3 réplicas, y la API hasta 5 réplicas ([frontend/nginx](../../frontend/nginx)). Los errores bajaron a 0.19 %, pero el p95 seguía sobre 2 s en el pico.
3. **Táctica 2 · Caché.** La búsqueda de productos y la lista de categorías (70 % de las consultas) se guardan 30 s en memoria. Cada escritura del negocio borra su caché. Existencias, ventas y caja nunca se guardan en caché porque deben estar siempre al día. Implementación con el patrón Decorator: [catalogo-con-cache.ts](../../backend/src/modules/catalogo/infraestructura/catalogo-con-cache.ts). El p95 bajó de 2.8 s a **0.12 s**.

**Sobre el 0.32 % restante:** son fallas al **abrir conexiones desde el equipo que generaba la carga** (`connectex` en Windows con 2 000 conexiones a la vez), no respuestas de error del servidor. No hubo errores 5xx de la API.

## AC02 · Disponibilidad (UptimeRobot y PITR)

- **Disponibilidad:** UptimeRobot consulta `https://<glase-web>/health` cada 5 minutos desde fuera de Azure. `/health` verifica la API **y** la base de datos: si PostgreSQL no responde, devuelve `503` y el monitor lo registra como caída y envía un correo. El porcentaje mensual se toma del panel de UptimeRobot.
- **Recuperación:** Azure Database for PostgreSQL guarda copias automáticas con **recuperación a un punto en el tiempo** (PITR), con 7 días de retención (RPO ≤ 15 min). El procedimiento está en [despliegue.md · Recuperación ante desastres](../despliegue.md#recuperación-ante-desastres-pitr).
- **Autorreparación:** si un contenedor falla su comprobación de salud, Container Apps lo reinicia; la API mantiene al menos 1 réplica siempre activa.

## AC04 · Seguridad y aislamiento (Vitest + Supertest)

Cada módulo tiene pruebas de API en las que un usuario de **otro negocio** pide recursos ajenos con identificadores reales. El resultado esperado es `404`, sin revelar que el recurso existe. Además se prueban los permisos por rol y por sucursal.

| Módulo | Prueba |
|---|---|
| Plataforma, Acceso, Catálogo, Inventario | `tests/api/*.test.ts` · casos "aislamiento" |
| Caja | "otro negocio no ve ni opera la caja (AC04)" |
| Ventas | "otro negocio no ve ni anula la venta (AC04)" y "el empleado no ve ventas de sucursales que no tiene asignadas" |
| Reportes | "otro negocio no ve las ventas (AC04)" |
| Caché | "la caché de un negocio no se mezcla con la de otro (AC04)" |

## AC05 · Mantenibilidad

- **Regla de dependencias de Clean Architecture:** ninguno de los 20 archivos de `src/modules/*/dominio` ni de `src/shared/dominio` importa Express, Prisma, Zod, Multer ni ExcelJS. Se comprueba con:

  ```bash
  grep -rlE "from ['\"](express|@prisma/client|exceljs|multer|zod)['\"]" backend/src/modules/*/dominio backend/src/shared/dominio
  ```

- **Regresión:** 226 pruebas automáticas (105 unitarias y 121 de API) y 4 End to End se ejecutan en GitHub Actions en cada cambio. Un cambio no llega a `main` si alguna falla.
- **Ejemplos de cambio aislado:** la caché se agregó decorando repositorios sin tocar los casos de uso; Excel está detrás de un puerto (`GeneradorExcel`), y cambiarlo por CSV no afecta al caso de uso.

## AC06 · Integridad y concurrencia (EQ-06)

Pruebas sobre PostgreSQL real en [tests/api/ventas.test.ts](../../backend/tests/api/ventas.test.ts):

| Caso | Resultado esperado y obtenido |
|---|---|
| Falta stock en una línea de una venta de dos productos | No se guarda nada: ni venta, ni descuento, ni movimientos, ni cobro |
| La misma `Idempotency-Key` enviada dos veces | Una sola venta; el reintento responde 200 con la venta original |
| Dos reintentos **simultáneos** con la misma clave | Una venta, un descuento y un cobro |
| Dos cajeros venden la última unidad de la misma tienda a la vez | Uno obtiene 201 y el otro `STOCK_INSUFICIENTE`; stock final 0 |
| Ventas simultáneas en sucursales distintas | Ambas se confirman; cada una descuenta solo su tienda |
| Dos aperturas simultáneas de la misma caja | Una se acepta; la base impide la segunda (índice único parcial) |

**Tácticas:** una sola transacción con Unidad de Trabajo, bloqueo `FOR UPDATE` de lotes y de la sesión de caja, clave de idempotencia única y restricciones `CHECK` en la base.

## AC07 · Trazabilidad

- **Inventario:** cada merma, ajuste, venta y anulación crea movimientos con responsable, fecha, motivo y `operacionId`. La venta usa su propio id como operación, así la anulación sabe exactamente qué lotes devolver.
- **Caja:** cobros, vueltos, retiros, entregas y devoluciones son movimientos con signo, responsable, receptor y motivo. La diferencia de cada cierre queda guardada.
- **Ventas:** la anulación guarda quién, cuándo, por qué y el destino de los productos (reingreso o merma), y no borra la venta.
- Pruebas: CA-07.1 a CA-07.3 (caja), CA-10.1 a CA-10.4 (anulación) y CA-04.5 (merma por lote).

## Cobertura de código

| Métrica | Cobertura |
|---|---|
| Líneas / sentencias | **95.36 %** (4 835 de 5 070) |
| Funciones | 92.19 % |
| Ramas | 86.98 % |

No se cuentan los archivos que solo declaran tipos (`puertos.ts` e interfaces, sin código que ejecutar) ni el arranque del proceso (`server.ts`, `prisma.ts`), que se comprueba en cada despliegue con `/health`. El mínimo exigido en CI es 90 % de líneas: si baja, la ejecución falla.

GitHub Actions ejecuta `npm run test:cobertura` y guarda el reporte HTML como artefacto **cobertura-backend** en cada ejecución de [CI/CD](https://github.com/rudy-gomez/sweetly/actions). Para generarlo localmente:

```bash
cd backend
npm run test:cobertura      # reporte en backend/coverage/index.html
```

## Pruebas End to End

Un navegador real usa Glasé como una persona: ingresa, abre la caja, vende, cobra y comprueba que el stock bajó.

- Pruebas: [frontend/e2e](../../frontend/e2e)
- Reporte: [e2e/index.html](e2e/index.html) (4 de 4 aprobadas)
- Ejecutar, con Docker abierto y desde `frontend`: `npm run test:e2e`. Abrir el reporte: `npm run test:e2e:reporte`

Usan una base local propia (`glase_e2e`), nunca la de producción.
