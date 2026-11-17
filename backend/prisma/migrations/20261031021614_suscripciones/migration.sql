-- CreateEnum
CREATE TYPE "MetodoPago" AS ENUM ('EFECTIVO', 'TRANSFERENCIA', 'YAPE', 'PLIN', 'TARJETA', 'OTRO');

-- AlterTable
ALTER TABLE "Negocio" ADD COLUMN     "planId" UUID,
ADD COLUMN     "suscripcionInicio" DATE,
ADD COLUMN     "suscripcionVence" DATE;

-- CreateTable
CREATE TABLE "Plan" (
    "id" UUID NOT NULL,
    "nombre" TEXT NOT NULL,
    "descripcion" TEXT,
    "precioMensual" DECIMAL(10,2) NOT NULL,
    "limiteSucursales" INTEGER NOT NULL,
    "limiteUsuarios" INTEGER NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Plan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Pago" (
    "id" UUID NOT NULL,
    "negocioId" UUID NOT NULL,
    "planId" UUID NOT NULL,
    "monto" DECIMAL(10,2) NOT NULL,
    "meses" INTEGER NOT NULL,
    "fechaPago" DATE NOT NULL,
    "periodoDesde" DATE NOT NULL,
    "periodoHasta" DATE NOT NULL,
    "metodo" "MetodoPago" NOT NULL,
    "referencia" TEXT,
    "nota" TEXT,
    "registradoPorId" UUID NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Pago_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Plan_nombre_key" ON "Plan"("nombre");

-- CreateIndex
CREATE INDEX "Pago_fechaPago_idx" ON "Pago"("fechaPago");

-- CreateIndex
CREATE INDEX "Pago_negocioId_fechaPago_idx" ON "Pago"("negocioId", "fechaPago");

-- AddForeignKey
ALTER TABLE "Negocio" ADD CONSTRAINT "Negocio_planId_fkey" FOREIGN KEY ("planId") REFERENCES "Plan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pago" ADD CONSTRAINT "Pago_negocioId_fkey" FOREIGN KEY ("negocioId") REFERENCES "Negocio"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pago" ADD CONSTRAINT "Pago_planId_fkey" FOREIGN KEY ("planId") REFERENCES "Plan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pago" ADD CONSTRAINT "Pago_registradoPorId_fkey" FOREIGN KEY ("registradoPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Reglas de la suscripción que la base protege por sí misma.
ALTER TABLE "Plan" ADD CONSTRAINT "plan_precio_no_negativo" CHECK ("precioMensual" >= 0);
ALTER TABLE "Pago" ADD CONSTRAINT "pago_monto_no_negativo" CHECK ("monto" >= 0);
ALTER TABLE "Pago" ADD CONSTRAINT "pago_meses_validos" CHECK ("meses" BETWEEN 1 AND 24);
ALTER TABLE "Pago" ADD CONSTRAINT "pago_periodo_valido" CHECK ("periodoHasta" >= "periodoDesde");
