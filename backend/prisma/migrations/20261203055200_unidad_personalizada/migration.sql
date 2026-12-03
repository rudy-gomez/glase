-- AlterEnum
ALTER TYPE "Unidad" ADD VALUE 'OTRO';

-- AlterTable
ALTER TABLE "Producto" ADD COLUMN     "unidadNombre" TEXT;
