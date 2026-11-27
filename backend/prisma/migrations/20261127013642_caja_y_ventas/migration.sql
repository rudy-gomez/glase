-- CreateEnum
CREATE TYPE "TipoMovimientoCaja" AS ENUM ('COBRO', 'VUELTO', 'RETIRO', 'ENTREGA', 'DEVOLUCION');

-- CreateEnum
CREATE TYPE "EstadoVenta" AS ENUM ('CONFIRMADA', 'ANULADA');

-- CreateEnum
CREATE TYPE "DestinoAnulacion" AS ENUM ('REINGRESO', 'MERMA');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "TipoMovimiento" ADD VALUE 'VENTA';
ALTER TYPE "TipoMovimiento" ADD VALUE 'ANULACION_VENTA';

-- CreateTable
CREATE TABLE "Caja" (
    "id" UUID NOT NULL,
    "negocioId" UUID NOT NULL,
    "sucursalId" UUID NOT NULL,
    "nombre" TEXT NOT NULL,
    "activa" BOOLEAN NOT NULL DEFAULT true,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Caja_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SesionCaja" (
    "id" UUID NOT NULL,
    "negocioId" UUID NOT NULL,
    "cajaId" UUID NOT NULL,
    "usuarioId" UUID NOT NULL,
    "fondoInicial" DECIMAL(10,2) NOT NULL,
    "abiertaEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cerradaEn" TIMESTAMP(3),
    "cerradaPorId" UUID,
    "efectivoEsperado" DECIMAL(10,2),
    "efectivoContado" DECIMAL(10,2),
    "diferencia" DECIMAL(10,2),

    CONSTRAINT "SesionCaja_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MovimientoCaja" (
    "id" UUID NOT NULL,
    "negocioId" UUID NOT NULL,
    "sesionId" UUID NOT NULL,
    "tipo" "TipoMovimientoCaja" NOT NULL,
    "metodo" "MetodoPago" NOT NULL,
    "importe" DECIMAL(10,2) NOT NULL,
    "ventaId" UUID,
    "receptor" TEXT,
    "motivo" TEXT,
    "usuarioId" UUID NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MovimientoCaja_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Venta" (
    "id" UUID NOT NULL,
    "negocioId" UUID NOT NULL,
    "numero" INTEGER NOT NULL,
    "sucursalId" UUID NOT NULL,
    "ubicacionId" UUID NOT NULL,
    "sesionCajaId" UUID NOT NULL,
    "usuarioId" UUID NOT NULL,
    "total" DECIMAL(10,2) NOT NULL,
    "vuelto" DECIMAL(10,2) NOT NULL,
    "estado" "EstadoVenta" NOT NULL DEFAULT 'CONFIRMADA',
    "claveIdempotencia" TEXT NOT NULL,
    "creadaEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "anuladaEn" TIMESTAMP(3),
    "anuladaPorId" UUID,
    "motivoAnulacion" TEXT,
    "destinoAnulacion" "DestinoAnulacion",

    CONSTRAINT "Venta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LineaVenta" (
    "id" UUID NOT NULL,
    "ventaId" UUID NOT NULL,
    "productoId" UUID NOT NULL,
    "nombre" TEXT NOT NULL,
    "cantidad" INTEGER NOT NULL,
    "precioUnitario" DECIMAL(10,2) NOT NULL,
    "subtotal" DECIMAL(10,2) NOT NULL,

    CONSTRAINT "LineaVenta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PagoVenta" (
    "id" UUID NOT NULL,
    "ventaId" UUID NOT NULL,
    "metodo" "MetodoPago" NOT NULL,
    "importe" DECIMAL(10,2) NOT NULL,

    CONSTRAINT "PagoVenta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContadorVenta" (
    "negocioId" UUID NOT NULL,
    "ultimo" INTEGER NOT NULL,

    CONSTRAINT "ContadorVenta_pkey" PRIMARY KEY ("negocioId")
);

-- CreateIndex
CREATE UNIQUE INDEX "Caja_negocioId_sucursalId_nombre_key" ON "Caja"("negocioId", "sucursalId", "nombre");

-- CreateIndex
CREATE INDEX "SesionCaja_negocioId_abiertaEn_idx" ON "SesionCaja"("negocioId", "abiertaEn");

-- CreateIndex
CREATE INDEX "MovimientoCaja_sesionId_idx" ON "MovimientoCaja"("sesionId");

-- CreateIndex
CREATE INDEX "Venta_negocioId_creadaEn_idx" ON "Venta"("negocioId", "creadaEn");

-- CreateIndex
CREATE INDEX "Venta_negocioId_sucursalId_creadaEn_idx" ON "Venta"("negocioId", "sucursalId", "creadaEn");

-- CreateIndex
CREATE UNIQUE INDEX "Venta_negocioId_numero_key" ON "Venta"("negocioId", "numero");

-- CreateIndex
CREATE UNIQUE INDEX "Venta_negocioId_claveIdempotencia_key" ON "Venta"("negocioId", "claveIdempotencia");

-- CreateIndex
CREATE INDEX "LineaVenta_ventaId_idx" ON "LineaVenta"("ventaId");

-- CreateIndex
CREATE INDEX "PagoVenta_ventaId_idx" ON "PagoVenta"("ventaId");

-- AddForeignKey
ALTER TABLE "Caja" ADD CONSTRAINT "Caja_sucursalId_fkey" FOREIGN KEY ("sucursalId") REFERENCES "Sucursal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SesionCaja" ADD CONSTRAINT "SesionCaja_cajaId_fkey" FOREIGN KEY ("cajaId") REFERENCES "Caja"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SesionCaja" ADD CONSTRAINT "SesionCaja_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SesionCaja" ADD CONSTRAINT "SesionCaja_cerradaPorId_fkey" FOREIGN KEY ("cerradaPorId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MovimientoCaja" ADD CONSTRAINT "MovimientoCaja_sesionId_fkey" FOREIGN KEY ("sesionId") REFERENCES "SesionCaja"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MovimientoCaja" ADD CONSTRAINT "MovimientoCaja_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Venta" ADD CONSTRAINT "Venta_sucursalId_fkey" FOREIGN KEY ("sucursalId") REFERENCES "Sucursal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Venta" ADD CONSTRAINT "Venta_sesionCajaId_fkey" FOREIGN KEY ("sesionCajaId") REFERENCES "SesionCaja"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Venta" ADD CONSTRAINT "Venta_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Venta" ADD CONSTRAINT "Venta_anuladaPorId_fkey" FOREIGN KEY ("anuladaPorId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LineaVenta" ADD CONSTRAINT "LineaVenta_ventaId_fkey" FOREIGN KEY ("ventaId") REFERENCES "Venta"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LineaVenta" ADD CONSTRAINT "LineaVenta_productoId_fkey" FOREIGN KEY ("productoId") REFERENCES "Producto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PagoVenta" ADD CONSTRAINT "PagoVenta_ventaId_fkey" FOREIGN KEY ("ventaId") REFERENCES "Venta"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Reglas que la base de datos garantiza aunque falle el código (specs 005 y 006).

-- R2 (Caja): una sola sesión abierta por caja y por usuario.
CREATE UNIQUE INDEX "SesionCaja_una_abierta_por_caja" ON "SesionCaja" ("cajaId") WHERE "cerradaEn" IS NULL;
CREATE UNIQUE INDEX "SesionCaja_una_abierta_por_usuario" ON "SesionCaja" ("usuarioId") WHERE "cerradaEn" IS NULL;

ALTER TABLE "SesionCaja" ADD CONSTRAINT "sesion_fondo_no_negativo" CHECK ("fondoInicial" >= 0);
ALTER TABLE "SesionCaja" ADD CONSTRAINT "sesion_contado_no_negativo" CHECK ("efectivoContado" IS NULL OR "efectivoContado" >= 0);
ALTER TABLE "MovimientoCaja" ADD CONSTRAINT "movimiento_caja_importe_distinto_de_cero" CHECK ("importe" <> 0);

-- R1 y R8 (Ventas): cantidades e importes válidos.
ALTER TABLE "Venta" ADD CONSTRAINT "venta_total_positivo" CHECK ("total" > 0);
ALTER TABLE "Venta" ADD CONSTRAINT "venta_vuelto_no_negativo" CHECK ("vuelto" >= 0);
ALTER TABLE "LineaVenta" ADD CONSTRAINT "linea_cantidad_positiva" CHECK ("cantidad" > 0);
ALTER TABLE "LineaVenta" ADD CONSTRAINT "linea_precio_positivo" CHECK ("precioUnitario" > 0);
ALTER TABLE "PagoVenta" ADD CONSTRAINT "pago_venta_importe_positivo" CHECK ("importe" > 0);
