-- Cada tienda o almacén tiene su propio catálogo: el producto pertenece a la ubicación
-- donde se registró. Los productos existentes se asignan a la ubicación donde tienen
-- stock o movimientos; si los tienen en varias, se crea una copia por ubicación para
-- que ningún lote, movimiento ni venta quede apuntando al catálogo de otra ubicación.

ALTER TABLE "Producto" ADD COLUMN "ubicacionId" UUID;

-- 1. Ubicación principal: donde tiene más lotes; si no tiene lotes, la primera tienda del negocio.
UPDATE "Producto" p
SET "ubicacionId" = (
  SELECT l."ubicacionId" FROM "Lote" l
  WHERE l."productoId" = p.id
  GROUP BY l."ubicacionId"
  ORDER BY COUNT(*) DESC, MIN(l."creadoEn") ASC
  LIMIT 1
);

UPDATE "Producto" p
SET "ubicacionId" = (
  SELECT u.id FROM "Ubicacion" u
  WHERE u."negocioId" = p."negocioId"
  ORDER BY (u.tipo = 'TIENDA') DESC, u."creadoEn" ASC
  LIMIT 1
)
WHERE p."ubicacionId" IS NULL;

-- El código de barras deja de ser único por negocio: las copias lo repiten en otra ubicación.
DROP INDEX "Producto_negocioId_codigoBarras_key";

-- 2. Una copia del producto por cada otra ubicación donde tiene lotes o movimientos.
CREATE TEMP TABLE copia_producto AS
SELECT DISTINCT x."productoId" AS original, x."ubicacionId", gen_random_uuid() AS copia
FROM (
  SELECT "productoId", "ubicacionId" FROM "Lote"
  UNION
  SELECT "productoId", "ubicacionId" FROM "Movimiento"
) x
JOIN "Producto" p ON p.id = x."productoId"
WHERE x."ubicacionId" <> p."ubicacionId";

INSERT INTO "Producto" (id, "negocioId", "ubicacionId", "categoriaId", nombre, "nombreBusqueda", descripcion,
  precio, unidad, "unidadNombre", "codigoBarras", perecible, "stockMinimo", "fotoKey", activo, "creadoEn")
SELECT c.copia, p."negocioId", c."ubicacionId", p."categoriaId", p.nombre, p."nombreBusqueda", p.descripcion,
  p.precio, p.unidad, p."unidadNombre", p."codigoBarras", p.perecible, p."stockMinimo", p."fotoKey", p.activo, p."creadoEn"
FROM copia_producto c
JOIN "Producto" p ON p.id = c.original;

UPDATE "Lote" l SET "productoId" = c.copia
FROM copia_producto c
WHERE l."productoId" = c.original AND l."ubicacionId" = c."ubicacionId";

UPDATE "Movimiento" m SET "productoId" = c.copia
FROM copia_producto c
WHERE m."productoId" = c.original AND m."ubicacionId" = c."ubicacionId";

-- Las ventas se hacen en la tienda de su sucursal.
UPDATE "LineaVenta" lv SET "productoId" = c.copia
FROM copia_producto c, "Venta" v, "Ubicacion" u
WHERE lv."productoId" = c.original
  AND v.id = lv."ventaId"
  AND u."sucursalId" = v."sucursalId"
  AND u.id = c."ubicacionId";

DROP TABLE copia_producto;

-- 3. Restricciones: el código de barras es único dentro de cada ubicación.
ALTER TABLE "Producto" ALTER COLUMN "ubicacionId" SET NOT NULL;

ALTER TABLE "Producto" ADD CONSTRAINT "Producto_ubicacionId_fkey"
  FOREIGN KEY ("ubicacionId") REFERENCES "Ubicacion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE UNIQUE INDEX "Producto_ubicacionId_codigoBarras_key" ON "Producto"("ubicacionId", "codigoBarras");

DROP INDEX "Producto_negocioId_nombreBusqueda_idx";
CREATE INDEX "Producto_negocioId_ubicacionId_nombreBusqueda_idx" ON "Producto"("negocioId", "ubicacionId", "nombreBusqueda");
