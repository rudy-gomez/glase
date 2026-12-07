-- Galería: fotos extra del producto para la carta.
ALTER TABLE "Producto" ADD COLUMN "galeria" TEXT[] DEFAULT ARRAY[]::TEXT[];
