# Modelo de datos · Catálogo

```text
Negocio 1 ──── * Categoria 1 ──── * Producto
```

## Categoria

| Campo | Tipo | Regla |
|---|---|---|
| id | uuid | Clave primaria. |
| negocioId | uuid | Tenant. |
| nombre | texto (2–40) | Único por negocio. |

## Producto

| Campo | Tipo | Regla |
|---|---|---|
| id | uuid | Clave primaria. |
| negocioId | uuid | Tenant. |
| categoriaId | uuid | Categoría del mismo negocio. |
| nombre | texto (2–80) | Obligatorio. |
| descripcion | texto (hasta 240) | Opcional. |
| precio | decimal (10,2) | Mayor a 0. |
| unidad | `UNIDAD` · `PORCION` · `KG` | Por defecto `UNIDAD`. |
| codigoBarras | texto (8–14 dígitos) o nulo | Único por negocio cuando existe. |
| perecible | booleano | Controla lotes con vencimiento. |
| stockMinimo | entero ≥ 0 | Por defecto 0. |
| nombreBusqueda | texto | Nombre en minúsculas y sin tildes; lo calcula el dominio. |
| fotoKey | texto o nulo | Clave del archivo en el almacenamiento (`negocioId/productoId.webp`). |
| activo | booleano | Por defecto verdadero. |

**Índices:** `(negocioId, codigoBarras)` único; `(negocioId, nombreBusqueda)` para búsqueda.
