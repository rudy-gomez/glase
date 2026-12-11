# Comportamiento de la base de datos y estrategia de caché

Actividad 5 del Sprint 2. Este documento resume cómo se usa PostgreSQL, qué se protege con la base de datos, qué se guarda en caché y qué se midió.

## 1. Base de datos

**Motor:** PostgreSQL 17 (Azure Database for PostgreSQL, servidor flexible). **Acceso:** Prisma ORM desde la capa de infraestructura; el dominio no conoce la base ([regla de dependencias](evidencias/README.md#ac05--mantenibilidad)).

### 1.1 Multiempresa (multi-tenant)

Todas las tablas del negocio tienen `negocioId` y **toda consulta filtra por él**. Si se pide un recurso de otro negocio, la respuesta es `404`, sin revelar que existe (AC04). Por eso los índices empiezan por `negocioId`.

### 1.2 Índices según las consultas reales

| Consulta frecuente | Índice |
|---|---|
| Buscar productos por nombre | `Producto (negocioId, nombreBusqueda)` |
| Producto por código de barras (único por negocio) | `UNIQUE Producto (negocioId, codigoBarras)` |
| Existencias de un producto en una tienda | `Lote (negocioId, ubicacionId, productoId)` |
| Historial de movimientos | `MovimientoInventario (negocioId, creadoEn)` |
| Ventas del día / reportes por fecha | `Venta (negocioId, creadaEn)` y `(negocioId, sucursalId, creadaEn)` |
| Número correlativo de venta | `UNIQUE Venta (negocioId, numero)` |
| Reintento de una venta | `UNIQUE Venta (negocioId, claveIdempotencia)` |
| Sesiones de caja | `SesionCaja (negocioId, abiertaEn)` |

### 1.3 Reglas que garantiza la propia base

La aplicación valida, pero la base es la **última defensa** ante errores o concurrencia:

- **Índices únicos parciales:** una sola sesión abierta por caja y una por usuario (`WHERE "cerradaEn" IS NULL`).
- **Restricciones `CHECK`:** fondo de caja ≥ 0, cantidades > 0, precios y totales > 0, vuelto ≥ 0, importes de caja ≠ 0.
- **Dinero en céntimos (enteros):** sin errores de redondeo de decimales.

### 1.4 Transacciones y concurrencia

Una venta toca tres módulos (Ventas, Inventario y Caja). Todo ocurre en **una sola transacción** (patrón Unidad de Trabajo): o se guarda todo o nada.

| Riesgo | Táctica |
|---|---|
| Dos cajeros venden la última unidad a la vez | `SELECT … FOR UPDATE` sobre los lotes: el segundo espera y luego ve el stock real |
| Se cierra la caja mientras se cobra | `FOR UPDATE` sobre la sesión de caja |
| El cajero pulsa dos veces o se corta la red | Cabecera `Idempotency-Key` con índice único: el reintento devuelve la venta original |
| Dos ventas toman el mismo número | `INSERT … ON CONFLICT … RETURNING` en un contador por negocio |
| Falta stock en una línea de la venta | Se revierte la transacción completa: ni venta, ni descuento, ni cobro |

Pruebas sobre PostgreSQL real: [AC06](evidencias/README.md#ac06--integridad-y-concurrencia-eq-06).

### 1.5 Reportes

Los reportes se calculan **en la base** con `SUM` y `GROUP BY` (no se traen todas las filas a Node). Las fechas se agrupan en hora de Lima (`AT TIME ZONE 'America/Lima'`) y el periodo máximo es de 366 días para limitar el costo de la consulta.

### 1.6 Seguridad y respaldo

- La API usa el usuario `glase_app` sin permisos para cambiar tablas; las migraciones usan otro usuario, solo desde GitHub Actions.
- Copias automáticas con recuperación a un punto en el tiempo, de 7 días ([procedimiento](despliegue.md#recuperación-ante-desastres-pitr)).

## 2. Estrategia de caché

### 2.1 Qué se guarda y qué no

| Dato | ¿Caché? | Motivo |
|---|---|---|
| Búsqueda de productos | Sí, 30 s en Redis | Es lo más consultado y cambia poco |
| Lista de categorías | Sí, 30 s en Redis | Cambia muy poco |
| Producto por id (precio) | **No** | Ventas toma el precio vigente al confirmar |
| Existencias, ventas, caja | **No** | Deben estar siempre al día; un dato viejo causaría ventas sin stock |
| Interfaz (HTML, JS, íconos) | Sí, en el navegador | *Service worker*; nunca guarda `/api` |

### 2.2 Cómo funciona

- **Dos niveles:** la API busca primero en la memoria de la réplica (5 s), después en **Redis** (Upstash, 30 s) y al final en PostgreSQL ([cache-dos-niveles.ts](../backend/src/shared/cache/cache-dos-niveles.ts)).
- **Redis es compartido por todas las réplicas** ([cache-redis.ts](../backend/src/shared/cache/cache-redis.ts)). Cada negocio tiene su propia clave, `glase:catalogo:<negocioId>`.
- **Si Redis falla**, la API consulta la base de datos y sigue funcionando. Sin `REDIS_URL` usa solo su memoria (30 s). `/health` indica cuál está activa.
- **Clave por negocio:** `negocioId:productos:filtro:página`. Un negocio nunca ve la caché de otro (prueba AC04).
- **Invalidación:** cada escritura del catálogo (crear o editar producto, foto, categoría) borra la caché de ese negocio. En la réplica que recibió el cambio se ve al instante; en las demás, normalmente en 5 s como máximo (30 s si Redis no está disponible).
- **Patrón Decorator:** `ProductoRepositoryConCache` implementa el mismo puerto que el repositorio real. Los casos de uso no cambian y la caché se activa o desactiva con `CACHE_CATALOGO_MS` ([catalogo-con-cache.ts](../backend/src/modules/catalogo/infraestructura/catalogo-con-cache.ts)).

**¿Por qué Redis y además memoria?** La API puede tener hasta 5 réplicas: con Redis comparten una sola caché y no repiten la misma consulta a la base. La memoria evita el viaje por red hasta Redis (unos 110 ms medidos desde la PC de desarrollo) en cada búsqueda.

### 2.3 Resultado medido (k6, 2 000 usuarios)

Medido con la caché en memoria, antes de agregar Redis.

| | Sin caché | Con caché |
|---|---|---|
| Solicitudes por segundo | 370 | 416 |
| Mediana | 65 ms | 61 ms |
| **p95** | **2 766 ms** | **120 ms** |
| Errores | 0.19 % | 0.32 %* |

\* Fallas al abrir conexiones en el equipo que generaba la carga, no errores del servidor. Detalle en [evidencias](evidencias/README.md#ac01-y-ac03--rendimiento-y-escalabilidad-k6).
