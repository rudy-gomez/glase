# Spec 003 · Catálogo

**Módulo:** Catálogo · **Sprint:** 01 · **Estado:** implementado y probado

## Trazabilidad

| Historia | Requisito | Qué cubre esta spec |
|---|---|---|
| HU03 | RF04 | Productos con categoría, precio, fotografía y código de barras opcional. |
| HU06 | RF09 (búsqueda) | Buscar productos por nombre, categoría o código de barras. El carrito pertenece al módulo Ventas. |

## Historias y criterios de aceptación

### HU03 · Gestionar catálogo

**CA-03.1 Registrar producto**
- **Dado** un usuario con permiso `catalogo.gestionar`
- **Cuando** registra un producto con nombre, categoría, precio y unidad
- **Entonces** el producto queda activo y disponible para todas las sucursales del negocio.

**CA-03.2 Producto con código de barras**
- **Dado** un producto envasado (gaseosa, galletas, velas)
- **Cuando** se registra con su código de barras
- **Entonces** se puede encontrar escaneándolo; si el código ya existe en el negocio responde `409 CODIGO_EN_USO`.

**CA-03.3 Producto sin código de barras**
- **Dado** un producto artesanal (torta, porción, bocadito)
- **Cuando** se registra sin código
- **Entonces** se guarda normalmente y se encuentra por nombre, categoría o foto.

**CA-03.4 Fotografía**
- **Dado** un producto existente
- **Cuando** se sube una imagen JPEG, PNG o WebP de hasta 5 MB
- **Entonces** queda asociada al producto; otro formato o un tamaño mayor se rechaza con `422 IMAGEN_INVALIDA`.

**CA-03.5 Desactivar producto**
- **Dado** un producto que ya no se vende
- **Cuando** se desactiva
- **Entonces** deja de aparecer en la búsqueda de venta, pero conserva su historial.

### HU06 · Buscar productos

**CA-06.1 Búsqueda**
- **Dado** el catálogo del negocio
- **Cuando** se escribe parte del nombre (sin importar mayúsculas ni tildes)
- **Entonces** se muestran los productos coincidentes, paginados.

**CA-06.2 Escaneo**
- **Dado** un código de barras leído por la cámara o por un lector USB
- **Cuando** se consulta
- **Entonces** se obtiene el producto exacto o `404 PRODUCTO_NO_ENCONTRADO`.

## Reglas del negocio

| ID | Regla |
|---|---|
| R1 | Precio mayor a 0 y con máximo 2 decimales (soles). |
| R2 | Unidad: `UNIDAD`, `PORCION` o `KG`. |
| R3 | Código de barras opcional: de 8 a 14 dígitos (EAN-8, UPC-A, EAN-13, GTIN-14); único por negocio. |
| R4 | `perecible` indica que su stock se controla por lotes con fecha de vencimiento. |
| R5 | `stockMinimo` (0 o más) sirve para alertar en Inventario. |
| R6 | La categoría es única por nombre dentro del negocio. |

## Casos borde

- Código con espacios o guiones → se normaliza a solo dígitos antes de validar.
- Dos negocios pueden usar el mismo código de barras (aislamiento).
- Si la foto no carga, la interfaz muestra un ícono de reemplazo; la operación no se bloquea.

## Fuera de alcance

- Presentaciones con precios distintos (sprint de Ventas).
- Precios diferentes por sucursal.
