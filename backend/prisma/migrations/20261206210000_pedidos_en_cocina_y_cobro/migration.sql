-- Pedidos: se aceptan, se preparan y se cobran por mesa.
ALTER TYPE "EstadoPedido" RENAME VALUE 'ATENDIDO' TO 'EN_PREPARACION';
ALTER TYPE "EstadoPedido" ADD VALUE 'LISTO';
ALTER TYPE "EstadoPedido" ADD VALUE 'COBRADO';

-- AlterTable
ALTER TABLE "Pedido" ADD COLUMN "cobradoEn" TIMESTAMP(3),
ADD COLUMN "ventaId" UUID;

-- CreateIndex
CREATE INDEX "Pedido_mesaId_estado_idx" ON "Pedido"("mesaId", "estado");
