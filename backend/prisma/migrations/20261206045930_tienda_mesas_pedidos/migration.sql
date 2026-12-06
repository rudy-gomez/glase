-- Tienda virtual, mesas con QR, pases de 15 minutos y pedidos en mesa; modelo 3D por producto.
-- CreateEnum
CREATE TYPE "EstadoPedido" AS ENUM ('PENDIENTE', 'ATENDIDO', 'DESCARTADO');

-- AlterTable
ALTER TABLE "Negocio" ADD COLUMN     "tiendaHabilitada" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Plan" ADD COLUMN     "incluyeTienda" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Producto" ADD COLUMN     "modeloKey" TEXT;

-- CreateTable
CREATE TABLE "Tienda" (
    "negocioId" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "descripcion" TEXT,
    "colorMarca" TEXT NOT NULL DEFAULT '#1b4636',
    "whatsapp" TEXT,
    "direccion" TEXT,
    "horario" TEXT,
    "instagram" TEXT,
    "logoKey" TEXT,
    "portadaKey" TEXT,
    "publicada" BOOLEAN NOT NULL DEFAULT false,
    "actualizadaEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Tienda_pkey" PRIMARY KEY ("negocioId")
);

-- CreateTable
CREATE TABLE "Mesa" (
    "id" UUID NOT NULL,
    "negocioId" UUID NOT NULL,
    "sucursalId" UUID NOT NULL,
    "nombre" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "activa" BOOLEAN NOT NULL DEFAULT true,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Mesa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PaseMesa" (
    "id" UUID NOT NULL,
    "mesaId" UUID NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiraEn" TIMESTAMP(3) NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaseMesa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Pedido" (
    "id" UUID NOT NULL,
    "negocioId" UUID NOT NULL,
    "sucursalId" UUID NOT NULL,
    "mesaId" UUID NOT NULL,
    "paseId" UUID,
    "estado" "EstadoPedido" NOT NULL DEFAULT 'PENDIENTE',
    "nota" TEXT,
    "total" DECIMAL(10,2) NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "venceEn" TIMESTAMP(3) NOT NULL,
    "atendidoEn" TIMESTAMP(3),
    "atendidoPorId" UUID,

    CONSTRAINT "Pedido_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LineaPedido" (
    "id" UUID NOT NULL,
    "pedidoId" UUID NOT NULL,
    "productoId" UUID NOT NULL,
    "nombre" TEXT NOT NULL,
    "precio" DECIMAL(10,2) NOT NULL,
    "cantidad" INTEGER NOT NULL,

    CONSTRAINT "LineaPedido_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Tienda_slug_key" ON "Tienda"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Mesa_codigo_key" ON "Mesa"("codigo");

-- CreateIndex
CREATE INDEX "Mesa_negocioId_idx" ON "Mesa"("negocioId");

-- CreateIndex
CREATE UNIQUE INDEX "Mesa_sucursalId_nombre_key" ON "Mesa"("sucursalId", "nombre");

-- CreateIndex
CREATE UNIQUE INDEX "PaseMesa_tokenHash_key" ON "PaseMesa"("tokenHash");

-- CreateIndex
CREATE INDEX "PaseMesa_expiraEn_idx" ON "PaseMesa"("expiraEn");

-- CreateIndex
CREATE INDEX "Pedido_negocioId_sucursalId_estado_venceEn_idx" ON "Pedido"("negocioId", "sucursalId", "estado", "venceEn");

-- AddForeignKey
ALTER TABLE "Tienda" ADD CONSTRAINT "Tienda_negocioId_fkey" FOREIGN KEY ("negocioId") REFERENCES "Negocio"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Mesa" ADD CONSTRAINT "Mesa_negocioId_fkey" FOREIGN KEY ("negocioId") REFERENCES "Negocio"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Mesa" ADD CONSTRAINT "Mesa_sucursalId_fkey" FOREIGN KEY ("sucursalId") REFERENCES "Sucursal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaseMesa" ADD CONSTRAINT "PaseMesa_mesaId_fkey" FOREIGN KEY ("mesaId") REFERENCES "Mesa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pedido" ADD CONSTRAINT "Pedido_negocioId_fkey" FOREIGN KEY ("negocioId") REFERENCES "Negocio"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pedido" ADD CONSTRAINT "Pedido_sucursalId_fkey" FOREIGN KEY ("sucursalId") REFERENCES "Sucursal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pedido" ADD CONSTRAINT "Pedido_mesaId_fkey" FOREIGN KEY ("mesaId") REFERENCES "Mesa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pedido" ADD CONSTRAINT "Pedido_paseId_fkey" FOREIGN KEY ("paseId") REFERENCES "PaseMesa"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LineaPedido" ADD CONSTRAINT "LineaPedido_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "Pedido"("id") ON DELETE CASCADE ON UPDATE CASCADE;
